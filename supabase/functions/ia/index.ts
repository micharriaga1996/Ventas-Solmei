// Función "ia": puente entre la app (Netlify) y la API de Anthropic.
// Exige sesión de Supabase con correo @solmeiautomation.com. La clave vive en el secreto ANTHROPIC_API_KEY.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODELOS: Record<string, string> = {
  default: Deno.env.get("ANTHROPIC_MODEL") || "claude-sonnet-5-6",
  fast: Deno.env.get("ANTHROPIC_MODEL_FAST") || "claude-haiku-5-5",
};
const MAX_IMAGENES = 4;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ code: "method", message: "Solo POST" }, 405);

  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
  });
  const { data: u } = await supa.auth.getUser();
  const email = u?.user?.email || "";
  if (!/@solmeiautomation\.com$/i.test(email)) return json({ code: "not_granted", message: "Usuario sin acceso" }, 403);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ code: "unavailable", message: "Falta el secreto ANTHROPIC_API_KEY en Supabase" }, 503);

  let body: { messages?: unknown[]; prompt?: string; images?: string[]; modelTier?: string; system?: string; max_tokens?: number };
  try { body = await req.json(); } catch { return json({ code: "bad_request", message: "JSON inválido" }, 400); }

  const imgs = (body.images || []).slice(0, MAX_IMAGENES + 1);
  if (imgs.length > MAX_IMAGENES) return json({ code: "image_rejected", message: `at most ${MAX_IMAGENES} images per call` }, 400);
  const bloquesImg = imgs.map((d) => {
    const m = /^data:(image\/[a-z]+);base64,(.*)$/s.exec(d);
    if (!m) return null;
    return { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } };
  }).filter(Boolean);

  let messages = Array.isArray(body.messages) && body.messages.length
    ? body.messages as { role: string; content: unknown }[]
    : [{ role: "user", content: String(body.prompt || "") }];
  if (bloquesImg.length) {
    const ult = messages[messages.length - 1];
    const texto = typeof ult.content === "string" ? [{ type: "text", text: ult.content }] : ult.content as unknown[];
    messages = [...messages.slice(0, -1), { role: ult.role, content: [...bloquesImg, ...texto] }];
  }

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODELOS[body.modelTier || "default"] || MODELOS.default,
      max_tokens: Math.min(body.max_tokens || 8000, 16000),
      ...(body.system ? { system: body.system } : {}),
      messages,
    }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = r.status === 429 ? "rate_limited" : r.status === 401 ? "unavailable" : "upstream_error";
    return json({ code, message: out?.error?.message || `HTTP ${r.status}` }, r.status === 429 ? 429 : 502);
  }
  const text = (out.content || []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  return json({ text, model: out.model, usage: out.usage });
});
