// Recebe o aviso de venda da Hotmart ou da Kiwify e libera (ou cancela) o acesso.
// Endereço a cadastrar na plataforma: https://SEU-SITE.vercel.app/api/venda?token=SEU_TOKEN
// (no painel de Ficha Técnica, acrescente &plano=1, &plano=2 ou &plano=3 conforme o produto vendido)
const db = require("./_db");
async function corpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  let raw = ""; for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch (_) { return {}; }
}
const OK = ["PURCHASE_APPROVED", "PURCHASE_COMPLETE", "APPROVED", "COMPLETED", "PAID", "ORDER_APPROVED"];
const NAO = ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED", "PURCHASE_CANCELLED", "REFUNDED", "CHARGEBACK", "CHARGEDBACK", "CANCELED", "CANCELLED", "BLOCKED", "ORDER_REFUNDED", "ORDER_CHARGEDBACK"];
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const url = new URL(req.url, "http://x");
  const esperado = process.env.WEBHOOK_TOKEN || "";
  if (!esperado) { res.statusCode = 503; return res.end(JSON.stringify({ erro: "WEBHOOK_TOKEN não configurado." })); }
  if (url.searchParams.get("token") !== esperado) { res.statusCode = 401; return res.end(JSON.stringify({ erro: "token inválido" })); }
  if (req.method !== "POST") { res.statusCode = 200; return res.end(JSON.stringify({ ok: true, aviso: "use POST" })); }
  if (!db.ligado()) { res.statusCode = 503; return res.end(JSON.stringify({ erro: "banco desligado" })); }
  const b = await corpoJson(req);
  const hot = !!(b.data && b.data.buyer);
  const d = b.data || {};
  const email = String((hot ? d.buyer.email : (b.Customer && b.Customer.email) || b.email || (b.customer && b.customer.email)) || "").trim().toLowerCase();
  const nome = String((hot ? d.buyer.name : (b.Customer && (b.Customer.full_name || b.Customer.first_name)) || b.first_name || b.name) || "").trim();
  const trans = String((hot ? (d.purchase && d.purchase.transaction) : (b.order_id || b.transaction || b.order_ref)) || "").trim();
  const estado = String((hot ? b.event : (b.order_status || b.webhook_event_type || b.status || b.event)) || "").toUpperCase();
  await db.evento(hot ? "hotmart" : "kiwify", { estado, email, trans });
  if (!email) { res.statusCode = 200; return res.end(JSON.stringify({ ok: true, ignorado: "sem e-mail" })); }
  try {
    if (OK.includes(estado)) {
      const ex = await db.compra(email);
      const plano = Math.min(3, Math.max(1, Number(url.searchParams.get("plano")) || 1));
      await db.gravarCompra({ email, nome: nome || (ex && ex.nome) || "", transacao: trans || (ex && ex.transacao) || "", origem: hot ? "hotmart" : "kiwify", status: "ativa", plano: Math.max(plano, (ex && ex.plano) || 1) });
    } else if (NAO.includes(estado)) {
      const ex = await db.compra(email);
      if (ex) await db.gravarCompra({ email, status: "cancelada" });
    }
    res.end(JSON.stringify({ ok: true }));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ erro: "falha ao gravar" })); }
};
