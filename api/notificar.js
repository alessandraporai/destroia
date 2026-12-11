// Envia o resumo do dia por push para os aparelhos inscritos.
// Roda todo dia às 8h (Brasília) pelo cron da Vercel. ?teste=1 envia na hora.
import webpush from "web-push";

const SUPABASE_URL = "https://mjmdfqoocbwaeeobvutp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qbWRmcW9vY2J3YWVlb2J2dXRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDUwNTMsImV4cCI6MjExMjQyMTA1M30.nKYOlzO-TAAWbQ4hmZJkA14rsl45GHsfuUWDjoY1Mnk";
const VAPID_PUBLIC = "BIj1lJYMNaPzrsFw1RKndhO2wq940Tq-ATIxejPRHLVY_iA-hASZa0VPexQ3VoKM8x3qyxMo_hqwexME874eX9Y";
const DOC_ID = "alessandra";
const PUSH_ID = "push_alessandra";

const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function ler(id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/destroia_estado?id=eq.${id}&select=dados`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
  const rows = await r.json();
  return Array.isArray(rows) && rows[0] ? rows[0].dados : null;
}

async function gravarSubs(subs) {
  await fetch(`${SUPABASE_URL}/rest/v1/destroia_estado?on_conflict=id`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify([{ id: PUSH_ID, dados: { subs }, atualizado_em: new Date().toISOString() }])
  });
}

function hojeSP() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return p; // AAAA-MM-DD
}

function montarResumo(e) {
  const hoje = hojeSP();
  const [ano, mes, dia] = hoje.split("-").map(Number);
  const diasNoMes = new Date(ano, mes, 0).getDate();
  const restantes = diasNoMes - dia + 1;
  const ent = Number(e.sal || 0) + Number(e.va || 0);
  const poup = e.poupOn ? Math.max(0, Number(e.aporte || 0)) : 0;
  const porCat = {};
  let gastoMes = 0;
  (e.lancamentos || []).forEach((l) => {
    if (String(l.data || "").slice(0, 7) !== hoje.slice(0, 7)) return;
    const v = Math.max(0, Number(l.valor || 0));
    gastoMes += v;
    const k = l.catKey || "out";
    porCat[k] = (porCat[k] || 0) + v;
  });
  const livre = ent - poup - gastoMes;
  const linhas = [];
  linhas.push(livre >= 0 ? `${brl(livre / restantes)} por dia até o fim do mês.` : `Mês passou do limite em ${brl(-livre)}.`);

  const estourando = Object.keys(porCat).filter((k) => Number(e[k] || 0) > 0 && porCat[k] >= Number(e[k]) * 0.8);
  if (estourando.length) linhas.push(`${estourando.length} categoria(s) perto ou acima do teto.`);

  if (e.cUlt) {
    const dur = Math.max(21, Math.min(40, Number(e.cDur || 28)));
    const diff = Math.floor((Date.UTC(ano, mes - 1, dia) - Date.parse(e.cUlt + "T00:00:00Z")) / 86400000);
    const diaCiclo = Math.max(1, diff + 1);
    const faltam = dur - diaCiclo + 1;
    if (faltam <= 0) linhas.push(`Menstruação esperada (dia ${diaCiclo} do ciclo). Registre no app quando vier.`);
    else if (faltam <= 2) linhas.push(`Menstruação prevista em ~${faltam} dia(s).`);
    else if (diaCiclo <= 5) linhas.push(`Fase menstrual, dia ${diaCiclo}: pegue leve no treino.`);
  }

  const hist = Array.isArray(e.historicoTreinos) ? e.historicoTreinos.slice() : [];
  hist.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.id - a.id));
  const ordem = ["A", "B", "C", "D"];
  const prox = ordem[(ordem.indexOf(hist[0] ? hist[0].l : "") + 1) % 4];
  linhas.push(`Próximo treino: ${prox}.`);

  const pend = (e.lembretes || []).filter((r) => !r.feito);
  if (pend.length) linhas.push(`${pend.length} pendência(s): ${pend[0].texto}`);

  return { titulo: "Bom dia! 🐾 Seu DestroIA de hoje", corpo: linhas.join(" "), tag: "resumo-" + hoje, url: "/" };
}

export default async function handler(req, res) {
  try {
    const priv = process.env.VAPID_PRIVATE_KEY;
    if (!priv) return res.status(500).json({ ok: false, erro: "Falta VAPID_PRIVATE_KEY nas variáveis da Vercel." });
    webpush.setVapidDetails("mailto:destroia@example.com", VAPID_PUBLIC, priv);

    const pushDoc = (await ler(PUSH_ID)) || { subs: [] };
    const subs = Array.isArray(pushDoc.subs) ? pushDoc.subs : [];
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: "Nenhum aparelho inscrito." });

    const estado = (await ler(DOC_ID)) || {};
    const msg = req.query && req.query.teste
      ? { titulo: "DestroIA 🐾", corpo: "Miau! Notificações funcionando neste aparelho.", tag: "teste" }
      : montarResumo(estado);

    const vivos = [];
    let enviados = 0;
    for (const s of subs) {
      try {
        await webpush.sendNotification(s, JSON.stringify(msg));
        vivos.push(s); enviados++;
      } catch (err) {
        if (err.statusCode !== 404 && err.statusCode !== 410) vivos.push(s);
      }
    }
    if (vivos.length !== subs.length) await gravarSubs(vivos);
    return res.status(200).json({ ok: true, enviados });
  } catch (err) {
    return res.status(500).json({ ok: false, erro: String(err && err.message || err) });
  }
}
