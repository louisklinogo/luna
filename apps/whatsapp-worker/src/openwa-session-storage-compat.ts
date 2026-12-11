import { constants } from "node:fs";

export type OpenWaDirectoryHandle = {
  stat(): Promise<{ isDirectory(): boolean }>;
  sync(): Promise<void>;
};

export type OpenWaFsPromises = {
  open(path: unknown, flags?: unknown, mode?: unknown): Promise<OpenWaDirectoryHandle>;
};

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

/** Windows does not permit fsync on a directory handle; OpenWA does this after each atomic session-file rename. */
export function applyOpenWaSessionStorageCompatibility(
  platform: NodeJS.Platform,
  fsPromises: OpenWaFsPromises,
): void {
  if (platform !== "win32") return;

  const nativeOpen = fsPromises.open.bind(fsPromises);
  fsPromises.open = async (path, flags, mode) => {
    const handle = await nativeOpen(path, flags, mode);
    if (flags !== constants.O_RDONLY) return handle;

    let isDirectory = false;
    try {
      isDirectory = (await handle.stat()).isDirectory();
    } catch {
      return handle;
    }
    if (!isDirectory) return handle;

    const nativeSync = handle.sync.bind(handle);
    handle.sync = async () => {
      try {
        await nativeSync();
      } catch (error) {
        if (errorCode(error) !== "EPERM") throw error;
      }
    };
    return handle;
  };
}
