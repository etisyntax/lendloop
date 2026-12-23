import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { httpAction, ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { isValidMessage } from "./signing";

// The three addresses n8n may call. Everything else about the app is out of its reach.

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function text(value: unknown, name: string, max = 200): string {
  if (typeof value !== "string" || value === "" || value.length > max) {
    throw new ConvexError(`${name} is missing or not valid.`);
  }
  return value;
}

// Checks the signature before anything else looks at the message.
function signedRoute(
  handle: (ctx: ActionCtx, message: Record<string, unknown>) => Promise<unknown>
) {
  return httpAction(async (ctx, request) => {
    const secret = process.env.AUTOMATION_SECRET;
    if (!secret) return json({ error: "Automations are switched off." }, 503);

    const body = await request.text();
    const valid = await isValidMessage(
      secret,
      request.headers.get("X-LendLoop-Timestamp"),
      request.headers.get("X-LendLoop-Signature"),
      body
    );
    if (!valid) return json({ error: "Signature not valid." }, 401);

    try {
      return json(await handle(ctx, JSON.parse(body)));
    } catch (error) {
      // Our own messages are safe to share. Anything else stays in the logs.
      if (error instanceof ConvexError) return json({ error: error.data }, 400);
      console.error("Automation request failed", error);
      return json({ error: "Something went wrong." }, 500);
    }
  });
}

const http = httpRouter();

http.route({
  path: "/automation/claim",
  method: "POST",
  handler: signedRoute(async (ctx, message) =>
    ctx.runMutation(internal.automations.claim, {
      loanId: text(message.loanId, "loanId") as Id<"loans">,
      key: text(message.key, "key"),
      kind: "request-notification",
      runId: text(message.runId, "runId"),
    })
  ),
});

http.route({
  path: "/automation/overdue",
  method: "POST",
  handler: signedRoute(async (ctx, message) =>
    ctx.runMutation(internal.automations.claimOverdue, { runId: text(message.runId, "runId") })
  ),
});

http.route({
  path: "/automation/report",
  method: "POST",
  handler: signedRoute(async (ctx, message) =>
    ctx.runMutation(internal.automations.report, {
      key: text(message.key, "key"),
      runId: text(message.runId, "runId"),
      outcome: message.outcome === "sent" ? "sent" : "failed",
      detail: typeof message.detail === "string" ? message.detail : undefined,
    })
  ),
});

export default http;