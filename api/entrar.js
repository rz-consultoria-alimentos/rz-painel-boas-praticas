const crypto = require("crypto");
const { achar, vencido, hashSenha, criarToken, cookieEntrada } = require("./_auth");
const db = require("./_db");
const { infoDono } = require("./_dono");

async function corpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  let raw = "";
  for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
  const { usuario, senha } = await corpoJson(req);
  const a = achar(usuario);
  let ok = false;
  if (a) {
    const h = Buffer.from(hashSenha(senha || "", a.salt), "hex");
    const g = Buffer.from(a.hash, "hex");
    ok = h.length === g.length && crypto.timingSafeEqual(h, g);
  }
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!a && db.ligado()) {
    try {
      const login = String(usuario || "").trim().toLowerCase();
      const c = await db.compra(login);
      if (c && c.senha_hash && c.salt) {
        const h = Buffer.from(hashSenha(senha || "", c.salt), "hex"), g = Buffer.from(c.senha_hash, "hex");
        if (h.length === g.length && crypto.timingSafeEqual(h, g)) {
          if (c.status !== "ativa") { res.statusCode = 403; return res.end(JSON.stringify({ erro: "Esse acesso foi cancelado." })); }
          res.setHeader("Set-Cookie", cookieEntrada(criarToken(c.email, { t: "c", n: c.nome || c.email, p: c.plano || 1 }), 7));
          return res.end(JSON.stringify({ nome: c.nome || c.email, tipo: "cliente" }));
        }
      }
      const sb = db.sub ? await db.sub(login) : null;
      if (sb && sb.senha_hash && sb.salt) {
        const h = Buffer.from(hashSenha(senha || "", sb.salt), "hex"), g = Buffer.from(sb.senha_hash, "hex");
        if (h.length === g.length && crypto.timingSafeEqual(h, g)) {
          const d = await infoDono(sb.dono);
          if (!sb.ativo || !d.ativo) { res.statusCode = 403; return res.end(JSON.stringify({ erro: "Esse acesso está desativado. Fale com quem forneceu o seu login." })); }
          res.setHeader("Set-Cookie", cookieEntrada(criarToken(sb.login, { t: "s", d: sb.dono, n: sb.nome || sb.login, p: d.plano, v: sb.nivel || 1 }), 7));
          return res.end(JSON.stringify({ nome: sb.nome || sb.login, tipo: "cliente" }));
        }
      }
    } catch (_) {}
  }
  if (!ok) {
    await new Promise((r) => setTimeout(r, 700));
    res.statusCode = 401;
    return res.end(JSON.stringify({ erro: "Usuário ou senha incorretos. Se é o seu primeiro acesso, use o link abaixo." }));
  }
  if (vencido(a)) {
    res.statusCode = 403;
    return res.end(JSON.stringify({ erro: "Seu acesso venceu. Fale com a RZ para renovar." }));
  }
  res.setHeader("Set-Cookie", cookieEntrada(criarToken(a.usuario)));
  res.end(JSON.stringify({ nome: a.nome, tipo: a.tipo }));
};
