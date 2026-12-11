#!/usr/bin/env node
/**
 * dev-filter.mjs — pipes worker stdout/stderr, saving all raw lines to
 * apps/whatsapp-worker/logs/worker-raw.log while suppressing high-volume
 * page_console noise in the terminal.
 *
 * Usage:
 *   node dist/index.js 2>&1 | node scripts/dev-filter.mjs
 */

import { createInterface } from "node:readline";
import { createWriteStream, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const logDir = resolve(dirname(fileURLToPath(import.meta.url)), "../logs");
try { mkdirSync(logDir, { recursive: true }); } catch {}
const logFilePath = resolve(logDir, "worker-raw.log");
const fileStream = createWriteStream(logFilePath, { flags: "a" });

fileStream.write(`\n--- Worker session started at ${new Date().toISOString()} ---\n`);

// Lines containing any of these substrings are suppressed in terminal unless they match ALLOW.
const SUPPRESS = [
  '"component":"core","context":{"location":',  // page_console noise
  "deidentified_telemetry",
  "crashlogs.whatsapp.net",
  "wa_fls_upload_check",
  "Failed to load resource: net::ERR_FAILED",
];

// Lines containing any of these are always shown in terminal regardless of SUPPRESS.
const ALLOW = [
  "LUNA_",
  "linkCode",
  "Enter this code",
  "=====",
  "OpenWA session",
  "session_state_changed",
  "live_patch_sequence_complete",
  "PORTABLE_SESSION",
  "transport_closed",
  "client_stopped",
  "error:",
  "Error",
];

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", (line) => {
  fileStream.write(line + "\n");
  const allowed = ALLOW.some((a) => line.includes(a));
  const suppressed = !allowed && SUPPRESS.some((s) => line.includes(s));
  if (!suppressed) process.stdout.write(line + "\n");
});

rl.on("close", () => {
  fileStream.write(`--- Worker session ended at ${new Date().toISOString()} ---\n`);
  fileStream.end();
});
