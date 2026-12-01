const { sessao, carregarAcessos } = require("./_auth");
const db = require("./_db");

async function corpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

module.exports = async (req, res) => {
  const a = sessao(req);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (!a || a.tipo !== "equipe") { res.statusCode = 403; return res.end(JSON.stringify({ erro: "Só a equipe RZ." })); }
  if (!db.ligado()) { res.statusCode = 503; return res.end(JSON.stringify({ semBanco: true })); }
  try {
    if (req.method === "GET") {
      const marcas = await db.listar();
      const lista = carregarAcessos().filter((x) => x.tipo !== "equipe").map((x) => {
        const m = marcas.find((y) => y.usuario === x.usuario) || {};
        return {
          usuario: x.usuario, cliente: x.nome, ate: x.ate || "", nome: m.nome || "", definido: !!m.definido,
          usadas: m.trocas_usadas || 0, limite: 3 + (m.trocas_extra || 0),
        };
      });
      const compras = await db.listarCompras();
      compras.forEach((c) => { const m = marcas.find((y) => y.usuario === c.email) || {}; lista.push({ usuario: c.email, cliente: (c.nome || c.email) + (c.status === "ativa" ? (c.ativado ? "" : " (ainda não entrou)") : " (cancelado)"), ate: "", plano: c.plano || 1, nome: m.nome || "", definido: !!m.definido, usadas: m.trocas_usadas || 0, limite: 3 + (m.trocas_extra || 0) }); });
      return res.end(JSON.stringify({ clientes: lista }));
    }
    if (req.method === "POST") {
      const b = await corpoJson(req);
      const l = (await db.ler(b.usuario)) || { usuario: b.usuario, definido: false, trocas_usadas: 0, trocas_extra: 0, linhas: {} };
      if (b.acao === "liberar") l.trocas_extra = (l.trocas_extra || 0) + 1;
      else if (b.acao === "zerar") { l.trocas_usadas = 0; l.janela_inicio = new Date().toISOString(); }
      else { res.statusCode = 400; return res.end(JSON.stringify({ erro: "Ação inválida." })); }
      await db.gravar(l);
      return res.end(JSON.stringify({ ok: true }));
    }
    res.statusCode = 405; res.end();
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ erro: "Falha ao falar com o banco." })); }
};
