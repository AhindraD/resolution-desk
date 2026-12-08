import { expect, it } from "vitest";

import { readBoundedJson, RequestBodyTooLarge } from "./request-json";

it("decodes a JSON body that fits the byte limit", async () => {
  const request = new Request("http://localhost", { method: "POST", body: '{"rule":1}' });
  await expect(readBoundedJson(request, 10)).resolves.toEqual({ rule: 1 });
});

it("rejects an oversized body without a Content-Length header", async () => {
  const request = new Request("http://localhost", { method: "POST", body: '{"rule":1}' });
  await expect(readBoundedJson(request, 9)).rejects.toBeInstanceOf(RequestBodyTooLarge);
});

