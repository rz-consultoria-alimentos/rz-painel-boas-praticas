const { sessao, cookieSaida, criarToken, cookieEntrada } = require("./_auth");
const db = require("./_db");
const { infoDono } = require("./_dono");
module.exports = async (req, res) => {
  let a = sessao(req);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (!a) { res.statusCode = 401; return res.end(JSON.stringify({ logado: false })); }
  if (a.compra && db.ligado()) {
    try {
      let ok = false, plano = a.plano, nivel = a.nivel;
      if (a.sub) {
        const sb = db.sub ? await db.sub(a.login) : null; const d = await infoDono(a.usuario);
        ok = !!(sb && sb.ativo && d.ativo); if (ok) { plano = d.plano; nivel = sb.nivel || 1; }
        if (ok && (plano !== a.plano || nivel !== a.nivel)) res.setHeader("Set-Cookie", cookieEntrada(criarToken(a.login, { t: "s", d: a.usuario, n: a.nome, p: plano, v: nivel }), 7));
      } else {
        const c = await db.compra(a.usuario); ok = !!(c && c.status === "ativa"); if (ok) plano = Math.min(3, Math.max(1, Number(c.plano) || 1));
        if (ok && plano !== a.plano) res.setHeader("Set-Cookie", cookieEntrada(criarToken(a.usuario, { t: "c", n: a.nome, p: plano }), 7));
      }
      if (!ok) { res.statusCode = 401; res.setHeader("Set-Cookie", cookieSaida()); return res.end(JSON.stringify({ logado: false, cancelado: true })); }
      a = Object.assign({}, a, { plano, nivel });
    } catch (_) {}
  }
  res.end(JSON.stringify({ logado: true, usuario: a.usuario, nome: a.nome, tipo: a.tipo, plano: a.plano, sub: !!a.sub, nivel: a.nivel || 0 }));
};
