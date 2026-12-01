const { sessao } = require("./_auth");
const db = require("./_db");

const TROCAS_BASE = 3;        // trocas de nome/logo depois da primeira definição
const JANELA_DIAS = 365;      // as trocas voltam sozinhas depois de 12 meses
const TIPOS_LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

async function corpoJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) for await (const c of req) raw += c;
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

function resposta(l, equipe) {
  const limite = equipe ? 999 : TROCAS_BASE + (l.trocas_extra || 0);
  return {
    definido: !!l.definido, nome: l.nome || "", logo: l.logo || "",
    usadas: l.trocas_usadas || 0, limite, restantes: Math.max(0, limite - (l.trocas_usadas || 0)),
    linhas: l.linhas || {},
  };
}

module.exports = async (req, res) => {
  const a = sessao(req);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (!a) { res.statusCode = 401; return res.end(JSON.stringify({ erro: "Entre para continuar." })); }
  if (!db.ligado()) { res.statusCode = 503; return res.end(JSON.stringify({ semBanco: true })); }
  try {
    let l = await db.ler(a.usuario);
    if (req.method === "GET") {
      return res.end(JSON.stringify(resposta(l || { definido: false }, a.tipo === "equipe")));
    }
    if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
    const b = await corpoJson(req);
    l = l || { usuario: a.usuario, definido: false, trocas_usadas: 0, trocas_extra: 0, janela_inicio: new Date().toISOString(), linhas: {} };
    const novo = { ...l };

    // linhas extras: livres
    if (b.linhas && typeof b.linhas === "object") {
      const txt = JSON.stringify(b.linhas);
      if (txt.length > 60000) { res.statusCode = 400; return res.end(JSON.stringify({ erro: "Linhas demais." })); }
      novo.linhas = b.linhas;
    }

    // nome e logo
    const querNome = typeof b.nome === "string";
    const querLogo = typeof b.logo === "string";
    if (querNome || querLogo) {
      const nome = querNome ? b.nome.trim().slice(0, 80) : (l.nome || "");
      const logo = querLogo ? b.logo : (l.logo || "");
      if (querLogo && logo && (logo.length > 400000 || !TIPOS_LOGO.test(logo))) {
        res.statusCode = 400; return res.end(JSON.stringify({ erro: "Logo inválida. Use PNG, JPG ou WEBP." }));
      }
      const mudou = nome !== (l.nome || "") || logo !== (l.logo || "");
      if (mudou) {
        if (l.definido && a.tipo !== "equipe") {
          if (new Date(l.janela_inicio).getTime() < Date.now() - JANELA_DIAS * 86400000) {
            novo.trocas_usadas = 0; novo.janela_inicio = new Date().toISOString();
          }
          const limite = TROCAS_BASE + (novo.trocas_extra || 0);
          if ((novo.trocas_usadas || 0) >= limite) {
            res.statusCode = 403;
            return res.end(JSON.stringify({ erro: "As trocas da sua marca acabaram. Fale com a RZ para liberar mais uma: (62) 98477-0620.", ...resposta(l, a.tipo === "equipe") }));
          }
          novo.trocas_usadas = (novo.trocas_usadas || 0) + 1;
        }
        novo.nome = nome; novo.logo = logo; novo.definido = true;
      }
    }
    novo.atualizado = new Date().toISOString();
    const salvo = await db.gravar(novo);
    return res.end(JSON.stringify(resposta(salvo || novo, a.tipo === "equipe")));
  } catch (e) {
    res.statusCode = 500; res.end(JSON.stringify({ erro: "Não foi possível salvar agora. Tente de novo." }));
  }
};
