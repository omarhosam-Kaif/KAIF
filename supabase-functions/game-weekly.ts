import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TELEGRAM_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const TELEGRAM_CHAT_ID = Deno.env.get("TELEGRAM_CHAT_ID")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const esc = (v: unknown) => String(v ?? "-").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Closes last week's Catch the Beans game (once) and sends the winners to Telegram.
// Returns nothing private: the winners only go to Telegram.
Deno.serve(async () => {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/game_close_week`, {
      method: "POST",
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "content-type": "application/json" },
      body: "{}",
    });
    const data = await res.json();
    if (!res.ok) { console.error(data); return new Response("error", { status: 500 }); }
    if (data.already_closed) return new Response("already closed", { status: 200 });

    const w: any[] = data.winners ?? [];
    let text: string;
    if (!w.length) {
      text = `<b>Catch the Beans - week of ${esc(data.week_start)}</b>\nNobody played this week.`;
    } else {
      const prize = (x: any) =>
        x.rank === 1
          ? "PRIZE: 4 bags of Tal2eema (send manually)"
          : `Code <code>${esc(x.code)}</code> = ${esc(x.percent)}% off (valid 14 days, only with this phone number)`;
      text = [
        `<b>Catch the Beans winners - week of ${esc(data.week_start)}</b>`,
        "",
        ...w.map((x) => `<b>#${esc(x.rank)} ${esc(x.name)}</b> - score ${esc(x.score)}\nPhone: ${esc(x.phone)}\n${prize(x)}`),
        "",
        "Message the winners and send them their prize / code.",
      ].join("\n\n");
    }
    const tg = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: "HTML" }),
    });
    if (!tg.ok) { console.error("Telegram", tg.status, await tg.text()); return new Response("telegram failed", { status: 502 }); }
    return new Response("sent", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
