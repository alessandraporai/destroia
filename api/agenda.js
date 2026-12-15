// Cria um evento na Google Agenda da dona do DestroIA, via Apps Script publicado na conta dela.
// Env (Vercel): AGENDA_URL (URL do app da web do Apps Script) e AGENDA_TOKEN (o mesmo token colado no script).
const SUPABASE_URL = "https://mjmdfqoocbwaeeobvutp.supabase.co";
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qbWRmcW9vY2J3YWVlb2J2dXRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDUwNTMsImV4cCI6MjExMjQyMTA1M30.nKYOlzO-TAAWbQ4hmZJkA14rsl45GHsfuUWDjoY1Mnk";
const ADMIN = "aquelavilela@gmail.com";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const url = process.env.AGENDA_URL, token = process.env.AGENDA_TOKEN;
  if (!url || !token) return res.status(503).json({ ok: false, erro: "Agenda ainda não configurada" });
  const auth = req.headers.authorization || "";
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  const user = u.ok ? await u.json() : null;
  if (!user || String(user.email || "").toLowerCase() !== ADMIN) return res.status(403).json({ ok: false });
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const titulo = String(b.titulo || "").slice(0, 200);
  if (!titulo || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(String(b.quando || ""))) return res.status(400).json({ ok: false });
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ token, titulo, quando: b.quando }), redirect: "follow" });
    const j = await r.json().catch(() => ({}));
    return res.status(j.ok ? 200 : 502).json(j.ok ? { ok: true } : { ok: false, erro: j.erro || "Apps Script não respondeu" });
  } catch (e) {
    return res.status(502).json({ ok: false, erro: "Apps Script não respondeu" });
  }
}
