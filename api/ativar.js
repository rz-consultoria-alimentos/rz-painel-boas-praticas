const crypto = require("crypto");
const { hashSenha, novoSalt, criarToken, cookieEntrada } = require("./_auth");
const db = require("./_db");
async function corpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  let raw = ""; for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch (_) { return {}; }
}
const limpa = (x) => String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
  if (!db.ligado()) { res.statusCode = 503; return res.end(JSON.stringify({ erro: "Sistema ainda não está pronto para ativações." })); }
  const { email, codigo, senha } = await corpoJson(req);
  const em = String(email || "").trim().toLowerCase();
  const falha = async (msg, st) => { await new Promise((r) => setTimeout(r, 900)); res.statusCode = st || 400; res.end(JSON.stringify({ erro: msg })); };
  if (!em || !codigo) return falha("Preencha o e-mail da compra e o código da compra.");
  if (String(senha || "").length < 6) return falha("Escolha uma senha com pelo menos 6 caracteres.");
  try {
    const c = await db.compra(em);
    const igual = c && limpa(c.transacao) && limpa(c.transacao) === limpa(codigo);
    if (!c || !igual) return falha("Não encontrei essa compra. Confira se o e-mail e o código são os mesmos do e-mail de confirmação da compra.", 401);
    if (c.status !== "ativa") return falha("Essa compra não está ativa. Fale com a RZ: (62) 98477-0620.", 403);
    const salt = novoSalt();
    await db.gravarCompra({ email: em, senha_hash: hashSenha(senha, salt), salt, ativado: new Date().toISOString() });
    res.setHeader("Set-Cookie", cookieEntrada(criarToken(em, { t: "c", n: c.nome || em, p: c.plano || 1 }), 7));
    res.end(JSON.stringify({ nome: c.nome || em, tipo: "cliente" }));
  } catch (e) { return falha("Não foi possível ativar agora. Tente de novo em instantes.", 500); }
};
