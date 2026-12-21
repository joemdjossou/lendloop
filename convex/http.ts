import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { SIGNATURE_TOLERANCE_SECONDS } from "./lib/constants";
import { todayUtc } from "./lib/dates";
import { verifyRequest } from "./lib/signing";

const http = httpRouter();

const json = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

async function authorize(request: Request, body: string) {
  const url = new URL(request.url);
  return verifyRequest(
    process.env.N8N_WEBHOOK_SECRET ?? "",
    request.headers.get("X-LendLoop-Signature"),
    request.method,
    url.pathname,
    body,
    SIGNATURE_TOLERANCE_SECONDS,
  );
}

// n8n's daily workflow fetches overdue loans. Signed GET with an empty body.
http.route({
  path: "/n8n/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await authorize(request, "");
    if (!auth.ok) return json(401, { error: "unauthorized" });
    const loans = await ctx.runQuery(internal.reminders.overdueLoans, { today: todayUtc() });
    return json(200, { today: todayUtc(), loans });
  }),
});

// n8n writes back the outcome of each reminder. Idempotent per loan per day.
http.route({
  path: "/n8n/reminder-status",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    if (body.length > 10_000) return json(413, { error: "payload_too_large" });
    const auth = await authorize(request, body);
    if (!auth.ok) return json(401, { error: "unauthorized" });

    let data: { loanId?: unknown; reminderDate?: unknown; status?: unknown; error?: unknown };
    try {
      data = JSON.parse(body);
    } catch {
      return json(400, { error: "invalid_json" });
    }
    if (
      typeof data.loanId !== "string" ||
      typeof data.reminderDate !== "string" ||
      (data.status !== "sent" && data.status !== "failed")
    ) {
      return json(400, { error: "invalid_payload" });
    }
    try {
      const result = await ctx.runMutation(internal.reminders.recordReminder, {
        loanId: data.loanId,
        reminderDate: data.reminderDate,
        status: data.status,
        error: typeof data.error === "string" ? data.error : undefined,
      });
      return json(200, result);
    } catch (e) {
      return json(422, { error: e instanceof Error ? e.message : "rejected" });
    }
  }),
});

export default http;
