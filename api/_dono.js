// Descobre o plano e a situação do dono de um acesso (compra ou acesso fixo)
const { achar, vencido } = require("./_auth");
const db = require("./_db");
async function infoDono(dono) {
  const fixo = achar(dono);
  if (fixo) return { ativo: !vencido(fixo), plano: fixo.tipo === "equipe" ? 3 : Math.min(3, Math.max(1, Number(fixo.plano) || 1)), nome: fixo.nome };
  const c = await db.compra(String(dono).toLowerCase());
  if (!c) return { ativo: false, plano: 1 };
  return { ativo: c.status === "ativa", plano: Math.min(3, Math.max(1, Number(c.plano) || 1)), nome: c.nome || c.email, compra: c };
}
module.exports = { infoDono };
