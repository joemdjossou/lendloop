import { describe, expect, it } from "vitest";
import { parseSignatureHeader, signRequest, verifyRequest } from "../convex/lib/signing";

const SECRET = "test-secret-please-change";
const NOW = 1_800_000_000;

describe("HMAC request signing", () => {
  it("verifies a signature it produced", async () => {
    const body = JSON.stringify({ loanId: "abc", reminderDate: "2026-12-21", status: "sent" });
    const header = await signRequest(SECRET, "POST", "/n8n/reminder-status", body, NOW);
    expect(await verifyRequest(SECRET, header, "POST", "/n8n/reminder-status", body, 300, NOW)).toEqual({ ok: true });
  });

  it("rejects a tampered body", async () => {
    const header = await signRequest(SECRET, "POST", "/p", '{"status":"failed"}', NOW);
    const r = await verifyRequest(SECRET, header, "POST", "/p", '{"status":"sent"}', 300, NOW);
    expect(r).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects a signature replayed against another path or method", async () => {
    const header = await signRequest(SECRET, "GET", "/n8n/overdue-loans", "", NOW);
    expect((await verifyRequest(SECRET, header, "POST", "/n8n/overdue-loans", "", 300, NOW)).ok).toBe(false);
    expect((await verifyRequest(SECRET, header, "GET", "/n8n/other", "", 300, NOW)).ok).toBe(false);
  });

  it("rejects stale timestamps", async () => {
    const header = await signRequest(SECRET, "GET", "/p", "", NOW - 301);
    expect(await verifyRequest(SECRET, header, "GET", "/p", "", 300, NOW)).toEqual({
      ok: false,
      reason: "stale_timestamp",
    });
  });

  it("rejects the wrong secret, a missing header and a missing server secret", async () => {
    const header = await signRequest("other-secret", "GET", "/p", "", NOW);
    expect((await verifyRequest(SECRET, header, "GET", "/p", "", 300, NOW)).ok).toBe(false);
    expect((await verifyRequest(SECRET, null, "GET", "/p", "", 300, NOW)).ok).toBe(false);
    expect((await verifyRequest("", header, "GET", "/p", "", 300, NOW)).ok).toBe(false);
  });

  it("parses only well-formed headers", () => {
    expect(parseSignatureHeader("t=123,v1=" + "a".repeat(64))).toEqual({ t: 123, v1: "a".repeat(64) });
    expect(parseSignatureHeader("t=abc,v1=" + "a".repeat(64))).toBeNull();
    expect(parseSignatureHeader("t=123,v1=nothex")).toBeNull();
  });
});
