import type { ModelMessage } from "ai";
import { describe, expect, it } from "vitest";
import { prepareSandboxInput } from "../src/sandbox-tools.js";

function prepare(data: unknown) {
  return prepareSandboxInput([{
    role: "user",
    content: [{ type: "file", filename: "README.txt", mediaType: "text/plain", data }],
  } as ModelMessage]);
}

describe("prepareSandboxInput", () => {
  it("opens the tagged URL file parts emitted by AI SDK message conversion", () => {
    const content = "Luna can read this file.";
    const url = `data:text/plain;base64,${Buffer.from(content).toString("base64")}`;

    const input = prepare({ type: "url", url: new URL(url) });

    expect(input.files).toHaveLength(1);
    expect(Buffer.from(input.files[0]!.data).toString("utf8")).toBe(content);
    expect(input.messages[0]).toMatchObject({
      role: "user",
      content: [{ type: "text", text: expect.stringContaining("README.txt") }],
    });
  });

  it("opens tagged raw-data and text file parts", () => {
    const raw = prepare({ type: "data", data: new Uint8Array([0x61, 0x62, 0x63]) });
    const text = prepare({ type: "text", text: "plain text" });

    expect(Buffer.from(raw.files[0]!.data).toString("utf8")).toBe("abc");
    expect(Buffer.from(text.files[0]!.data).toString("utf8")).toBe("plain text");
  });

  it("does not fetch remote file URLs or accept malformed or oversized inline data", () => {
    for (const data of [
      { type: "url", url: new URL("https://example.com/README.txt") },
      { type: "data", data: "not-base64" },
      { type: "text", text: "x".repeat(64 * 1024 + 1) },
    ]) {
      const input = prepare(data);
      expect(input.files).toHaveLength(0);
      expect(input.messages[0]).toMatchObject({
        content: [{ type: "text", text: "[Attachment unavailable or too large]" }],
      });
    }
  });
});
