// Envia o resumo do dia por push para os aparelhos inscritos.
// Roda todo dia às 8h (Brasília) pelo cron da Vercel. ?teste=1 envia na hora.
import webpush from "web-push";

const SUPABASE_URL = "https://mjmdfqoocbwaeeobvutp.supabase.co";
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qbWRmcW9vY2J3YWVlb2J2dXRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDUwNTMsImV4cCI6MjExMjQyMTA1M30.nKYOlzO-TAAWbQ4hmZJkA14rsl45GHsfuUWDjoY1Mnk";
const VAPID_PUBLIC = "BIj1lJYMNaPzrsFw1RKndhO2wq940Tq-ATIxejPRHLVY_iA-hASZa0VPexQ3VoKM8x3qyxMo_hqwexME874eX9Y";
// Com o login ligado, o servidor lê os dados com a chave de serviço (nunca vai para o navegador).
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "";

const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const h = () => ({ apikey: SERVICE(), Authorization: `Bearer ${SERVICE()}` });

async function lerLinhas(filtro) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/destroia_estado?${filtro}&select=id,dados`, { headers: h() });
  const rows = await r.json();
  if (!Array.isArray(rows)) throw new Error("Supabase recusou a chave de serviço (" + r.status + "): " + JSON.stringify(rows).slice(0, 160));
  return rows;
}

async function gravarSubs(uid, subs) {
  await fetch(`${SUPABASE_URL}/rest/v1/destroia_estado?on_conflict=id`, {
    method: "POST",
    headers: { ...h(), "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([{ id: "push_" + uid, dono: uid, dados: { subs }, atualizado_em: new Date().toISOString() }])
  });
}

async function usuarioDoToken(req) {
  const tok = String((req.headers && req.headers.authorization) || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? u.id : null;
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
  const ent0 = Number(e.sal || 0) + Number(e.va || 0);
  let poup0 = e.poupOn ? Math.max(0, Number(e.aporte || 0)) : 0;
  const porCat = {};
  let gastoMes = 0;
  const iniDe = (ym) => { const c = (e.ciclos || {})[ym]; if (c && c.slice(0, 7) === ym) return c; return ym >= "2027-01" ? ym + "-" + String(e.diaPagamento || 5).padStart(2, "0") : ym + "-01"; };
  const addM = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  let ym = hoje.slice(0, 7);
  if (hoje < iniDe(ym)) ym = addM(ym, -1);
  const cIni = iniDe(ym);
  const fd = new Date(iniDe(addM(ym, 1)) + "T12:00:00"); fd.setDate(fd.getDate() - 1);
  const cFim = fd.toISOString().slice(0, 10);
  const pv = (e.previsao || {})[ym] || {};
  if (e.poupancas && e.poupancas[ym] !== undefined) poup0 = Math.max(0, Number(e.poupancas[ym]));
  const tem = (v) => v !== undefined && v !== null && v !== "";
  const novo = ym >= "2027-01" && e.cicloAplicado !== ym;
  const entBase = novo ? (tem(pv.sal) ? Number(pv.sal) : 3500) + (tem(pv.va) ? Number(pv.va) : 800) : ent0;
  const extrasTmp = 0; void extrasTmp;
  const extras = (e.entradas || []).reduce((acc, x) => { const d = String(x.data || "").slice(0, 10); return d >= cIni && d <= cFim ? acc + Math.max(0, Number(x.valor || 0)) : acc; }, 0);
  const poup = novo && tem(pv.aporte) ? Math.max(0, Number(pv.aporte)) : poup0;
  (e.lancamentos || []).forEach((l) => {
    const dd = String(l.data || "").slice(0, 10);
    if (dd < cIni || dd > cFim) return;
    if (ym >= "2027-01" && !((e.vaEmDinheiro || {})[ym]) && l.pago === "vr") return;
    const v = Math.max(0, Number(l.valor || 0));
    gastoMes += v;
    const k = l.catKey || "out";
    porCat[k] = (porCat[k] || 0) + v;
  });
  const vrCartao = ym >= "2027-01" && !((e.vaEmDinheiro || {})[ym]);
  const vaCiclo = novo ? (tem(pv.va) ? Number(pv.va) : 800) : Number(e.va || 0);
  const ent = entBase + extras - (vrCartao ? vaCiclo : 0);
  const livre = ent - poup - gastoMes;
  const linhas = [];
  linhas.push(livre >= 0 ? `${brl(livre)} livres no mês.` : `Mês passou do limite em ${brl(-livre)}.`);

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
    if (!SERVICE()) return res.status(500).json({ ok: false, erro: "Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis da Vercel." });
    webpush.setVapidDetails("mailto:destroia@example.com", VAPID_PUBLIC, priv);

    const teste = !!(req.query && req.query.teste);
    let pushRows;
    if (teste) {
      const uid = await usuarioDoToken(req);
      if (!uid) return res.status(401).json({ ok: false, erro: "Entre na sua conta para testar." });
      pushRows = await lerLinhas(`id=eq.push_${uid}`);
    } else {
      const segredo = process.env.CRON_SECRET;
      if (segredo && req.headers.authorization !== `Bearer ${segredo}`) return res.status(401).json({ ok: false });
      pushRows = await lerLinhas("id=like.push_*");
    }

    let enviados = 0;
    const falhas = [];
    for (const row of pushRows) {
      const uid = row.id.slice(5);
      const subs = Array.isArray(row.dados && row.dados.subs) ? row.dados.subs : [];
      if (!subs.length) continue;
      let msg;
      if (teste) msg = { titulo: "DestroIA 🐾", corpo: "Miau! Notificações funcionando neste aparelho.", tag: "teste" };
      else {
        const doc = (await lerLinhas(`id=eq.${uid}`))[0];
        msg = montarResumo((doc && doc.dados) || {});
      }
      const vivos = [];
      for (const s of subs) {
        try { await webpush.sendNotification(s, JSON.stringify(msg)); vivos.push(s); enviados++; }
        catch (err) {
          falhas.push((err.statusCode || "") + " " + String(err.body || err.message || "").slice(0, 120));
          if (err.statusCode !== 404 && err.statusCode !== 410) vivos.push(s);
        }
      }
      if (vivos.length !== subs.length) await gravarSubs(uid, vivos);
    }
    if (!enviados && teste) {
      const nSubs = pushRows.reduce((t, r) => t + ((r.dados && r.dados.subs) || []).length, 0);
      return res.status(200).json({ ok: true, enviados: 0, aviso: nSubs
        ? "O aparelho está inscrito, mas a Apple recusou o envio: " + falhas.join(" | ")
        : "Nenhum aparelho seu inscrito (" + pushRows.length + " registro). Toque em Ativar neste aparelho." });
    }
    return res.status(200).json({ ok: true, enviados });
  } catch (err) {
    return res.status(500).json({ ok: false, erro: String(err && err.message || err) });
  }
}
