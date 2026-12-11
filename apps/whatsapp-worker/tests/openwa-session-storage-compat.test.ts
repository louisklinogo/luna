import { constants } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  applyOpenWaSessionStorageCompatibility,
  type OpenWaFsPromises,
  type OpenWaDirectoryHandle,
} from "../src/openwa-session-storage-compat.ts";

function makeHandle(isDirectory: boolean, syncError: string): OpenWaDirectoryHandle {
  return {
    stat: async () => ({ isDirectory: () => isDirectory }),
    sync: async () => {
      if (syncError) throw Object.assign(new Error(syncError), { code: syncError });
    },
  };
}

function makeFs(handle: OpenWaDirectoryHandle) {
  return {
    open: vi.fn(async () => handle),
  } as unknown as OpenWaFsPromises;
}

describe("OpenWA session storage compatibility", () => {
  it("skips only Windows directory fsync when the platform rejects it", async () => {
    const handle = makeHandle(true, "EPERM");
    const fsPromises = makeFs(handle);

    applyOpenWaSessionStorageCompatibility("win32", fsPromises);

    const opened = await fsPromises.open("session-dir", constants.O_RDONLY);
    await expect(opened.sync()).resolves.toBeUndefined();
  });

  it("preserves fsync errors for session files and other failures", async () => {
    const fileHandle = makeHandle(false, "EPERM");
    const fileFs = makeFs(fileHandle);
    applyOpenWaSessionStorageCompatibility("win32", fileFs);
    await expect((await fileFs.open("session-file", constants.O_RDONLY)).sync()).rejects.toMatchObject({ code: "EPERM" });

    const directoryHandle = makeHandle(true, "EIO");
    const directoryFs = makeFs(directoryHandle);
    applyOpenWaSessionStorageCompatibility("win32", directoryFs);
    await expect((await directoryFs.open("session-dir", constants.O_RDONLY)).sync()).rejects.toMatchObject({ code: "EIO" });
  });

  it("does not change filesystem behavior on other platforms", async () => {
    const fsPromises = makeFs(makeHandle(true, "EPERM"));
    const originalOpen = fsPromises.open;

    applyOpenWaSessionStorageCompatibility("linux", fsPromises);

    expect(fsPromises.open).toBe(originalOpen);
    await expect((await fsPromises.open("session-dir", constants.O_RDONLY)).sync()).rejects.toMatchObject({ code: "EPERM" });
  });
});
