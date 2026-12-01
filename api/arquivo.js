const fs = require("fs");
const path = require("path");
const { sessao } = require("./_auth");

const PERMITIDO = /^(logo\.png|placas\/p\d{2}\.jpg|placas-limpas\/p\d{2}\.jpg|placas-meta\.json|planilhas\.json|planilhas\/s-\d{2}\.jpg|pdf\/(placa\d{2}|Placas_parte[1-4]|Planilhas_para_imprimir)\.pdf)$/;
const TIPOS = {
  ".png": "image/png", ".json": "application/json; charset=utf-8", ".jpg": "image/jpeg", ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

module.exports = (req, res) => {
  const a = sessao(req);
  if (!a) { res.statusCode = 401; return res.end("Faça login para ver este arquivo."); }
  const url = new URL(req.url, "http://x");
  const f = url.searchParams.get("f") || "";
  if (!PERMITIDO.test(f)) { res.statusCode = 404; return res.end("Não encontrado"); }
  // PDFs prontos com a marca da RZ: só a equipe RZ baixa
  if (f.startsWith("pdf/") && a.tipo !== "equipe") { res.statusCode = 403; return res.end("Sem permissão."); }
  const bases = [path.join(process.cwd(), "conteudo"), path.join(__dirname, "..", "conteudo")];
  let dados = null;
  for (const b of bases) { try { dados = fs.readFileSync(path.join(b, f)); break; } catch (_) {} }
  if (!dados) { res.statusCode = 404; return res.end("Não encontrado"); }
  res.setHeader("Content-Type", TIPOS[path.extname(f)] || "application/octet-stream");
  res.setHeader("Cache-Control", "private, max-age=3600");
  if (url.searchParams.get("dl")) {
    const nome = (url.searchParams.get("n") || path.basename(f)).replace(/[^\w .()\-çãõáéíóúâêôÇÃÕÁÉÍÓÚÂÊÔ]/g, "");
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`);
  }
  res.end(dados);
};
