// Runs the actual Code-node scripts from the exported n8n workflows against
// the Convex signing implementation, proving both sides agree on the format.
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import overdue from "../n8n/workflows/overdue-reminders.json";
import request from "../n8n/workflows/request-notification.json";
import { signRequest, verifyRequest } from "../convex/lib/signing";

const require_ = createRequire(import.meta.url);
const SECRET = "shared-test-secret";
const env = {
  LENDLOOP_WEBHOOK_SECRET: SECRET,
  LENDLOOP_REQUEST_WEBHOOK_PATH: "/webhook/lendloop-request",
  LENDLOOP_CONVEX_SITE_URL: "https://example.convex.site",
};

function code(wf: { nodes: { name: string; parameters: Record<string, unknown> }[] }, name: string): string {
  const n = wf.nodes.find((x) => x.name === name);
  if (!n) throw new Error(`node ${name} not found`);
  return n.parameters.jsCode as string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function run(js: string, scope: Record<string, any>, self: any = {}) {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const names = ["require", "$env", ...Object.keys(scope)];
  const fn = new AsyncFunction(...names, js);
  return fn.call(self, require_, env, ...Object.values(scope));
}

describe("n8n request-notification workflow", () => {
  const body = JSON.stringify({ eventId: "e1", idempotencyKey: "request.created:l1", type: "request.created" });

  it("accepts a webhook signed by Convex", async () => {
    const sig = await signRequest(SECRET, "POST", "/webhook/lendloop-request", body);
    const item = { json: { headers: { "x-lendloop-signature": sig }, body: JSON.parse(body) }, binary: { data: {} } };
    const out = await run(code(request, "Verify HMAC signature"), { $input: { first: () => item } }, {
      helpers: { getBinaryDataBuffer: async () => Buffer.from(body) },
    });
    expect(out[0].json.valid).toBe(true);
    expect(out[0].json.payload.idempotencyKey).toBe("request.created:l1");
  });

  it("rejects a tampered body and a forged signature", async () => {
    const sig = await signRequest(SECRET, "POST", "/webhook/lendloop-request", body);
    const tampered = body.replace("request.created", "request.approved");
    const item = { json: { headers: { "x-lendloop-signature": sig } }, binary: { data: {} } };
    const out = await run(code(request, "Verify HMAC signature"), { $input: { first: () => item } }, {
      helpers: { getBinaryDataBuffer: async () => Buffer.from(tampered) },
    });
    expect(out[0].json).toEqual({ valid: false, reason: "bad_signature" });

    const forged = await signRequest("wrong", "POST", "/webhook/lendloop-request", body);
    const out2 = await run(code(request, "Verify HMAC signature"), {
      $input: { first: () => ({ json: { headers: { "x-lendloop-signature": forged }, body: JSON.parse(body) } }) },
    });
    expect(out2[0].json.valid).toBe(false);
  });

  it("drops a redelivered event", async () => {
    const store: Record<string, unknown> = {};
    const js = code(request, "Drop duplicates");
    const scope = { $getWorkflowStaticData: () => store, $json: { payload: { idempotencyKey: "k1" } } };
    expect((await run(js, scope))[0].json.duplicate).toBe(false);
    expect((await run(js, scope))[0].json.duplicate).toBe(true);
  });
});

describe("n8n overdue-reminders workflow", () => {
  it("signs the GET so Convex accepts it", async () => {
    const out = await run(code(overdue, "Sign request"), {});
    const { url, signature } = out[0].json;
    expect(url).toBe("https://example.convex.site/n8n/overdue-loans");
    expect(await verifyRequest(SECRET, signature, "GET", "/n8n/overdue-loans", "", 300)).toEqual({ ok: true });
  });

  it("signs the write-back body exactly as sent", async () => {
    const out = await run(code(overdue, "Sign write-back"), {
      $json: { loanId: "l1", reminderDate: "2026-12-21", status: "sent" },
    });
    const { body, signature } = out.json;
    expect(JSON.parse(body)).toEqual({ loanId: "l1", reminderDate: "2026-12-21", status: "sent" });
    expect(await verifyRequest(SECRET, signature, "POST", "/n8n/reminder-status", body, 300)).toEqual({ ok: true });
  });

  it("writes back 'failed' instead of throwing when sending fails", async () => {
    const out = await run(code(overdue, "Send reminder (mock)"), {
      $json: { loanId: "l1", reminderDate: "2026-12-21", toolName: "Drill", endDate: "2026-12-18", daysOverdue: 3, borrower: null },
    });
    expect(out.json.status).toBe("failed");
  });
});
