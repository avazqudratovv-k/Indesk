import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { guestLogin } from "./api";
import { consumeNotice, noticeMessage, writeNotice } from "./notice";

afterEach(() => vi.unstubAllGlobals());

function answer(status: number, body: unknown, headers?: Record<string, string>) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

it("asks for a guest account in the page's language", async () => {
  const fetchMock = answer(201, { id: "g1", display_name: "게스트 1f2e" });
  expect((await guestLogin("ko")).display_name).toBe("게스트 1f2e");
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("/api/auth/guest");
  expect([init.method, init.body]).toEqual(["POST", JSON.stringify({ lang: "ko" })]);
});

it("passes the limit on as an error with its waiting time", async () => {
  answer(429, { error: { code: "RATE_LIMITED" } }, { "Retry-After": "600" });
  const error = await guestLogin("en").catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ code: "RATE_LIMITED", retryAfter: 600 });
});

it("keeps the refusal notice across a page change", () => {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  writeNotice(storage, { kind: "guestUnavailable" });
  const notice = consumeNotice(storage);
  expect(notice && noticeMessage(notice)).toEqual({ key: "guestUnavailable" });
  expect(consumeNotice(storage)).toBeNull();
});
