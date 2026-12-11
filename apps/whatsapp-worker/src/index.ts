import { constants } from "node:fs";
import { access, chmod, mkdir, stat, unlink } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { isAbsolute, resolve } from "node:path";
import QRCode from "qrcode";
import { Pool, type PoolClient } from "pg";
import { PgBoss } from "pg-boss";
import { z } from "zod";
import type { Client as OpenWaClientType } from "@open-wa/client";
import {
  closeDatabase,
  getWorkspaceWhatsAppConnection,
  heartbeatWorkspaceWhatsAppWorker,
  updateWorkspaceWhatsAppConnection,
} from "@luna/database";
import { OpenWaProvider } from "./provider.ts";
import { persistInboundMessage } from "./persist-inbound.ts";
import { applyOpenWaSessionStorageCompatibility, type OpenWaFsPromises } from "./openwa-session-storage-compat.ts";

const require = createRequire(import.meta.url);
applyOpenWaSessionStorageCompatibility(
  process.platform,
  require("node:fs/promises") as OpenWaFsPromises,
);
const { Client } = require("@open-wa/client") as typeof import("@open-wa/client");
const { createClient } = require("@open-wa/core") as typeof import("@open-wa/core");
const { PuppeteerDriver, PuppeteerPage } = require("@open-wa/driver-puppeteer") as typeof import("@open-wa/driver-puppeteer");

const originalEvaluateScript = PuppeteerPage.prototype.evaluateScript;
PuppeteerPage.prototype.evaluateScript = async function evaluateScriptWithActivationDiagnostics<T>(script: string): Promise<T> {
  const activationCall = "await runtime.activate();";
  if (!script.includes(activationCall)) return originalEvaluateScript.call(this, script) as Promise<T>;

  const diagnosticScript = script.replace(activationCall, `try {
          await runtime.activate();
        } catch (error) {
          const safeCode = (value) => typeof value === "string" && /^[A-Z][A-Z0-9_.-]{0,63}$/.test(value) ? value : null;
          let startupFailure = null;
          let status = null;
          try { startupFailure = safeCode(runtime.startupFailure?.()); } catch {}
          try {
            const statusPromise = Promise.resolve(runtime.status?.()).catch(() => null);
            const result = await Promise.race([
              statusPromise,
              new Promise((resolve) => setTimeout(() => resolve(null), 500)),
            ]);
            if (result) status = {
              ready: Boolean(result.ready),
              pending: Number(result.pending) || 0,
              missing: Number(result.missing) || 0,
              undecrypted: Number(result.undecrypted) || 0,
              unidentified: Number(result.unidentified) || 0,
              paused: Boolean(result.paused),
              phase: typeof result.phase === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(result.phase) ? result.phase : "unknown",
              inFlightNativeWrites: Number(result.inFlightNativeWrites) || 0,
            };
          } catch {}
          const name = typeof error?.name === "string" && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(error.name) ? error.name : "Error";
          const code = safeCode(error?.code) ?? safeCode(error?.message);
          return { __lunaOpenWaActivationDiagnostic: { name, code, startupFailure, status } };
        }`);
  const startTime = Date.now();
  process.stdout.write("LUNA_OPENWA_ACTIVATION_CALL_STARTED\n");
  const progressTimer = setInterval(() => {
    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    process.stdout.write(`LUNA_OPENWA_ACTIVATION_IN_PROGRESS elapsed=${elapsedSec}s\n`);
  }, 10_000);

  let result: unknown;
  try {
    result = await (originalEvaluateScript.call(this, diagnosticScript) as Promise<unknown>);
  } finally {
    clearInterval(progressTimer);
  }
  const totalDurationMs = Date.now() - startTime;
  if (
    result &&
    typeof result === "object" &&
    "__lunaOpenWaActivationDiagnostic" in result
  ) {
    const diagnostic = (result as { __lunaOpenWaActivationDiagnostic: unknown }).__lunaOpenWaActivationDiagnostic;
    process.stderr.write(`LUNA_OPENWA_ACTIVATION_DIAGNOSTIC durationMs=${totalDurationMs} ${JSON.stringify(diagnostic)}\n`);
    throw new Error("OpenWA portable session activation failed.");
  }
  process.stdout.write(`LUNA_OPENWA_ACTIVATION_CALL_SUCCEEDED durationMs=${totalDurationMs}\n`);
  return result as T;
};

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_DIRECT_URL: z.string().url(),
  OPENWA_SESSION_ID: z.string().min(1),
  OPENWA_WORKSPACE_ID: z.string().uuid(),
  OPENWA_HEADLESS: z.enum(["true", "false"]).default("true"),
  OPENWA_SESSION_DATA_PATH: z.string().min(1).default("./.data/openwa"),
  OPENWA_SESSION_DATA_ENCRYPTION_KEY_FILE: z.string().optional().transform((value) => value?.trim() || undefined),
  OPENWA_LINK_CODE: z.string().optional().transform((value) => {
    if (!value) return undefined;
    const digits = value.replace(/\D/g, "");
    return digits.length > 0 ? digits : undefined;
  }),
});

const workerRoot = fileURLToPath(new URL("..", import.meta.url));

function resolveWorkerPath(path: string): string {
  return isAbsolute(path) ? path : resolve(workerRoot, path);
}

async function prepareSessionStorage(env: z.infer<typeof envSchema>): Promise<{
  sessionDataPath: string;
  sessionDataEncryptionKeyFile?: string;
}> {
  if (env.NODE_ENV === "production" && !isAbsolute(env.OPENWA_SESSION_DATA_PATH)) {
    throw new Error("Production requires an absolute mounted OpenWA session path");
  }

  const sessionDataPath = resolveWorkerPath(env.OPENWA_SESSION_DATA_PATH);
  await mkdir(sessionDataPath, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") await chmod(sessionDataPath, 0o700);

  const keyFile = env.OPENWA_SESSION_DATA_ENCRYPTION_KEY_FILE;
  if (env.NODE_ENV === "production" && !keyFile) {
    throw new Error("Production requires OPENWA_SESSION_DATA_ENCRYPTION_KEY_FILE");
  }
  if (!keyFile) return { sessionDataPath };
  if (env.NODE_ENV === "production" && !isAbsolute(keyFile)) {
    throw new Error("Production requires an absolute mounted OpenWA encryption-key path");
  }

  const sessionDataEncryptionKeyFile = resolveWorkerPath(keyFile);
  await access(sessionDataEncryptionKeyFile, constants.R_OK);
  const keyStats = await stat(sessionDataEncryptionKeyFile);
  if (!keyStats.isFile()) throw new Error("OpenWA encryption key path must be a file");
  if (process.platform !== "win32" && (keyStats.mode & 0o077) !== 0) {
    throw new Error("OpenWA encryption key file must not be accessible by group or other users");
  }

  return { sessionDataPath, sessionDataEncryptionKeyFile };
}

async function acquireWorkspaceSessionLease(connectionString: string, workspaceId: string): Promise<() => Promise<void>> {
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
  let connection: PoolClient | undefined;
  const lockKey = `luna:openwa-session:${workspaceId}`;

  try {
    connection = await pool.connect();
    const leaseConnection = connection;
    const { rows } = await leaseConnection.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS acquired",
      [lockKey],
    );
    if (rows[0]?.acquired !== true) {
      throw new Error(`Another worker already owns the WhatsApp session for workspace ${workspaceId}`);
    }

    let released = false;
    return async () => {
      if (released) return;
      released = true;
      try {
        await leaseConnection.query("SELECT pg_advisory_unlock(hashtextextended($1, 0))", [lockKey]);
      } finally {
        leaseConnection.release();
        await pool.end();
      }
    };
  } catch (error) {
    connection?.release();
    await pool.end();
    throw error;
  }
}

async function runWorker(): Promise<void> {
  const env = envSchema.parse(process.env);
  const sessionStorage = await prepareSessionStorage(env);
  const workspaceSessionDataPath = resolve(sessionStorage.sessionDataPath, env.OPENWA_WORKSPACE_ID);
  await mkdir(workspaceSessionDataPath, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") await chmod(workspaceSessionDataPath, 0o700);
  const queueName = `whatsapp.inbound.${env.OPENWA_WORKSPACE_ID}`;
  const boss = new PgBoss({ connectionString: env.DATABASE_DIRECT_URL });

  let provider: OpenWaProvider | undefined;
  let client: OpenWaClientType | undefined;
  let sessionStartInFlight: Promise<void> | undefined;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let connectionPollTimer: ReturnType<typeof setInterval> | undefined;
  let connectionPollInFlight = false;
  let releaseSessionLease: (() => Promise<void>) | undefined;
  let bossStarted = false;
  let bossStopped = false;
  let providerStopped = false;
  let shutdownRequested = false;
  let cleanupInFlight: Promise<void> | undefined;
  let resolveStopped!: () => void;
  const stopped = new Promise<void>((resolveStoppedWorker) => {
    resolveStopped = resolveStoppedWorker;
  });

  boss.on("error", (error) => process.stderr.write(`pg-boss error: ${String(error)}\n`));

  const writeConnectionState = async (
    status: "disconnected" | "connecting" | "pairing" | "connected" | "error",
    values: {
      phoneNumber?: string | null;
      pairingQrCodeDataUrl?: string | null;
      pairingQrExpiresAt?: Date | null;
      lastError?: string | null;
      connectedAt?: Date | null;
    } = {},
  ) => updateWorkspaceWhatsAppConnection(env.OPENWA_WORKSPACE_ID, {
    status,
    phoneNumber: values.phoneNumber ?? null,
    pairingQrCodeDataUrl: values.pairingQrCodeDataUrl ?? null,
    pairingQrExpiresAt: values.pairingQrExpiresAt ?? null,
    lastError: values.lastError ?? null,
    connectedAt: values.connectedAt ?? null,
  }, "direct");

  const startWorkspaceSession = async (): Promise<void> => {
    if (sessionStartInFlight) return sessionStartInFlight;
    if (provider || shutdownRequested) return;

    const startOperation = (async () => {
      let candidateProvider: OpenWaProvider | undefined;
      let candidateClient: OpenWaClientType | undefined;
      let candidateRuntime: Awaited<ReturnType<typeof createClient>> | undefined;
      let qrGeneration = 0;
      let pairingActive = true;

      try {
        await writeConnectionState("connecting");
        const staleLockPath = resolve(workspaceSessionDataPath, `${env.OPENWA_SESSION_ID}.data.json.lock`);
        await unlink(staleLockPath).catch(() => {});
        candidateRuntime = await createClient({
          sessionId: env.OPENWA_SESSION_ID,
          sessionDataPath: workspaceSessionDataPath,
          sessionDataEncryptionKeyFile: sessionStorage.sessionDataEncryptionKeyFile,
          headless: env.OPENWA_HEADLESS === "true",
          qrTimeoutMs: 0,
          ignoreNuke: true,
          linkCode: env.OPENWA_LINK_CODE,
          driver: new PuppeteerDriver(),
        });
        const runtime = candidateRuntime;
        candidateClient = new Client({ client: runtime, transport: runtime.getTransport() });
        candidateProvider = new OpenWaProvider({
          onMessage(handler) {
            candidateClient?.onMessage((message) => handler(message));
          },
          sendText: (chatId, body) => candidateClient!.sendText(chatId, body),
          stop: (reason) => candidateClient!.stop(reason),
        });
        client = candidateClient;
        provider = candidateProvider;

        runtime.events.on("launch.auth.linkCode.requested", () => {
          process.stdout.write("LUNA_OPENWA_LINK_CODE_REQUESTED\n");
        });

        runtime.events.on("launch.auth.linkCode.generated", async (event) => {
          const code = (event as { details?: { linkCode?: string } })?.details?.linkCode;
          if (!code || shutdownRequested) return;
          process.stdout.write(`\n==================================================\n`);
          process.stdout.write(`LUNA_OPENWA_LINK_CODE ${code}\n`);
          process.stdout.write(`Enter this code on your WhatsApp phone: ${code}\n`);
          process.stdout.write(`==================================================\n\n`);
          await writeConnectionState("pairing", {
            pairingQrExpiresAt: new Date(Date.now() + 120_000),
          }).catch((error) => {
            process.stderr.write(`Could not save the WhatsApp link-code pairing state: ${String(error)}\n`);
          });
        });

        runtime.events.on("launch.auth.qr.generated", async (event) => {
          const qr = event.details?.qr;
          if (!qr || shutdownRequested) return;
          const generation = ++qrGeneration;
          pairingActive = true;
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, {
              errorCorrectionLevel: "M",
              margin: 2,
              width: 320,
            });
            if (shutdownRequested || !pairingActive || generation !== qrGeneration) return;
            await writeConnectionState("pairing", {
              pairingQrCodeDataUrl: qrDataUrl,
              pairingQrExpiresAt: new Date(Date.now() + 30_000),
            });
          } catch (error) {
            process.stderr.write(`OpenWA pairing QR could not be rendered: ${String(error)}\n`);
            await writeConnectionState("error", { lastError: "Could not prepare the WhatsApp pairing code." });
          }
        });

        runtime.events.on("launch.auth.qr.scanned", async () => {
          pairingActive = false;
          if (shutdownRequested) return;
          await writeConnectionState("connecting").catch((error) => {
            process.stderr.write(`Could not save the WhatsApp pairing state: ${String(error)}\n`);
          });
        });

        candidateClient.onStateChanged(async (state) => {
          if (shutdownRequested) return;
          if (state === "READY") {
            const phoneNumber = await candidateClient?.getHostNumber().catch(() => null);
            await writeConnectionState("connected", {
              phoneNumber: phoneNumber || null,
              connectedAt: new Date(),
            }).catch((error) => {
              process.stderr.write(`Could not save the WhatsApp ready state: ${String(error)}\n`);
            });
          } else if (state === "DISCONNECTED") {
            await writeConnectionState("connecting").catch((error) => {
              process.stderr.write(`Could not save the WhatsApp disconnected state: ${String(error)}\n`);
            });
          }
        });

        candidateProvider.onMessage(async (message) => {
          await boss.send(
            queueName,
            { ...message, workspaceId: env.OPENWA_WORKSPACE_ID },
            {
              singletonKey: `${env.OPENWA_WORKSPACE_ID}:${message.providerMessageId}`,
              retryLimit: 5,
              retryDelay: 30,
              retryBackoff: true,
            },
          );
        });

        await candidateClient.start();
        if (shutdownRequested) return;
        const readiness = runtime.getReadiness();
        if (!readiness.ready) throw new Error(`OpenWA session is not ready: ${readiness.status}`);

        const phoneNumber = await candidateClient.getHostNumber().catch(() => null);
        await writeConnectionState("connected", {
          phoneNumber: phoneNumber || null,
          connectedAt: new Date(),
        });
        process.stdout.write(`OpenWA session connected for workspace ${env.OPENWA_WORKSPACE_ID}.\n`);
      } catch (error) {
        if (shutdownRequested) return;
        process.stderr.write(`OpenWA session failed: ${String(error)}\n`);
        const portableDiagnostics = await candidateRuntime?.evaluateScript<{
          runtimePresent: boolean;
          activateAvailable: boolean;
          startupFailure: string | null;
          status: {
            ready: boolean;
            pending: number;
            missing: number;
            undecrypted: number;
            unidentified: number;
            paused: boolean;
            phase: string;
            inFlightNativeWrites: number;
          } | null;
        }>(`(async () => {
          const runtime = globalThis.OpenWA_PortableSession;
          let startupFailure = null;
          let status = null;
          try {
            startupFailure = runtime?.startupFailure?.() ?? null;
          } catch {
            startupFailure = "STATUS_UNAVAILABLE";
          }
          try {
            const result = await runtime?.status?.();
            if (result) status = {
              ready: Boolean(result.ready),
              pending: Number(result.pending) || 0,
              missing: Number(result.missing) || 0,
              undecrypted: Number(result.undecrypted) || 0,
              unidentified: Number(result.unidentified) || 0,
              paused: Boolean(result.paused),
              phase: typeof result.phase === "string" ? result.phase.slice(0, 64) : "unknown",
              inFlightNativeWrites: Number(result.inFlightNativeWrites) || 0,
            };
          } catch {}
          return {
            runtimePresent: Boolean(runtime),
            activateAvailable: typeof runtime?.activate === "function",
            startupFailure: typeof startupFailure === "string" && /^[A-Z_]+$/.test(startupFailure)
              ? startupFailure
              : null,
            status,
          };
        })()`).catch(() => null);
        if (portableDiagnostics) {
          process.stderr.write(`OpenWA portable session diagnostics: ${JSON.stringify(portableDiagnostics)}\n`);
        }
        await writeConnectionState("error", {
          lastError: "The WhatsApp connection could not be started. Check the connection service logs.",
        }).catch((stateError) => {
          process.stderr.write(`Could not save the WhatsApp connection error: ${String(stateError)}\n`);
        });
        if (candidateProvider) {
          await candidateProvider.close("SESSION_START_FAILED").catch((closeError) => {
            process.stderr.write(`OpenWA session cleanup error: ${String(closeError)}\n`);
          });
        }
        if (provider === candidateProvider) provider = undefined;
        if (client === candidateClient) client = undefined;
      }
    })();

    sessionStartInFlight = startOperation;
    try {
      await startOperation;
    } finally {
      if (sessionStartInFlight === startOperation) sessionStartInFlight = undefined;
    }
  };

  const pollConnectionRequest = async (): Promise<void> => {
    if (connectionPollInFlight || shutdownRequested) return;
    connectionPollInFlight = true;
    try {
      await heartbeatWorkspaceWhatsAppWorker(env.OPENWA_WORKSPACE_ID, "direct");
      const connection = await getWorkspaceWhatsAppConnection(env.OPENWA_WORKSPACE_ID, "direct");
      if (
        connection &&
        (connection.status === "connecting" || connection.status === "pairing" || connection.status === "connected") &&
        !provider &&
        !sessionStartInFlight
      ) {
        void startWorkspaceSession();
      }
    } catch (error) {
      process.stderr.write(`WhatsApp connection check failed: ${String(error)}\n`);
    } finally {
      connectionPollInFlight = false;
    }
  };

  const cleanup = async (): Promise<void> => {
    while (cleanupInFlight) await cleanupInFlight;
    cleanupInFlight = (async () => {
      const failures: unknown[] = [];
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (connectionPollTimer) clearInterval(connectionPollTimer);
      if (provider) {
        try {
          await writeConnectionState("connecting");
        } catch (error) {
          failures.push(error);
        }
      }
      if (provider && !providerStopped) {
        providerStopped = true;
        try {
          await provider.close("WORKER_SHUTDOWN");
        } catch (error) {
          failures.push(error);
        }
        provider = undefined;
        client = undefined;
      }
      if (sessionStartInFlight) await sessionStartInFlight;
      if (bossStarted && !bossStopped) {
        bossStopped = true;
        try {
          await boss.stop();
        } catch (error) {
          failures.push(error);
        }
      }
      if (releaseSessionLease) {
        const release = releaseSessionLease;
        releaseSessionLease = undefined;
        try {
          await release();
        } catch (error) {
          failures.push(error);
        }
      }
      try {
        await closeDatabase();
      } catch (error) {
        failures.push(error);
      }
      for (const error of failures) {
        process.stderr.write(`WhatsApp worker cleanup error: ${String(error)}\n`);
        process.exitCode = 1;
      }
    })();

    try {
      await cleanupInFlight;
    } finally {
      cleanupInFlight = undefined;
    }
  };

  const requestShutdown = async (reason: string): Promise<void> => {
    shutdownRequested = true;
    await cleanup();
    resolveStopped();
    process.stdout.write(`OpenWA worker stopped (${reason}).\n`);
  };

  process.once("SIGINT", () => void requestShutdown("SIGINT"));
  process.once("SIGTERM", () => void requestShutdown("SIGTERM"));

  try {
    releaseSessionLease = await acquireWorkspaceSessionLease(env.DATABASE_DIRECT_URL, env.OPENWA_WORKSPACE_ID);
    if (shutdownRequested) {
      await cleanup();
      return;
    }

    await boss.start();
    bossStarted = true;
    if (shutdownRequested) {
      await cleanup();
      return;
    }
    await boss.createQueue(queueName);
    await boss.work(queueName, async ([job]) => persistInboundMessage(job.data));
    if (shutdownRequested) {
      await cleanup();
      return;
    }

    await pollConnectionRequest();
    heartbeatTimer = setInterval(() => void heartbeatWorkspaceWhatsAppWorker(env.OPENWA_WORKSPACE_ID, "direct").catch((error) => {
      process.stderr.write(`WhatsApp worker heartbeat failed: ${String(error)}\n`);
    }), 10_000);
    connectionPollTimer = setInterval(() => void pollConnectionRequest(), 2_000);
    process.stdout.write(`OpenWA connection service ready for workspace ${env.OPENWA_WORKSPACE_ID}.\n`);
    await stopped;
  } catch (error) {
    if (!shutdownRequested) {
      process.stderr.write(`WhatsApp worker failed: ${String(error)}\n`);
      process.exitCode = 1;
      await requestShutdown("WORKER_FAILURE");
      return;
    }
    await cleanup();
  }
}

await runWorker();
