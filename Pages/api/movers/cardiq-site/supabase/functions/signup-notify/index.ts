// supabase/functions/signup-notify/index.ts
import { serve } from "https://deno.land/std/http/server.ts";

serve(async (req) => {
  try {
    const body = await req.json();
    const rec = body?.record || body?.new || body?.data?.new || body?.data?.record;

    if (!rec) return new Response("No record in payload", { status: 400 });

    const base = (rec.display_name || (rec.email || "").split("@")[0] || "User").toString();
    const name = base.length ? `${base[0].toUpperCase()}.` : "U.";
    const city = rec.city ? ` (${rec.city})` : "";
    const ts = rec.created_at ? new Date(rec.created_at) : new Date();

    const text = `🟢 New CardIQ signup: ${name}${city} • ${ts.toISOString().replace("T"," ").slice(0,16)} UTC`;

    const slack = Deno.env.get("SLACK_WEBHOOK_URL");
    const discord = Deno.env.get("DISCORD_WEBHOOK_URL");

    const calls: Promise<Response>[] = [];
    if (slack) {
      calls.push(fetch(slack, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      }));
    }
    if (discord) {
      calls.push(fetch(discord, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: text }),
      }));
    }

    if (calls.length === 0) {
      return new Response("No webhook URLs configured", { status: 200 });
    }

    const results = await Promise.allSettled(calls);
    const ok = results.every((r) => r.status === "fulfilled" && (r.value as Response).ok);
    return new Response(ok ? "ok" : "partial", { status: ok ? 200 : 207 });
  } catch (e) {
    return new Response("error: " + (e as Error).message, { status: 500 });
  }
});
