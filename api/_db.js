// Acesso ao Supabase (tabela bp_marcas) pelo servidor, com a chave de serviço guardada na Vercel.
const BASE = (process.env.SUPABASE_URL || "https://ujzgguzuzfimskzikloz.supabase.co").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_KEY || "";

function ligado() { return !!KEY; }

async function chamar(caminho, opcoes = {}) {
  const r = await fetch(BASE + "/rest/v1/" + caminho, {
    ...opcoes,
    headers: { apikey: KEY, ...(KEY.startsWith("sb_") ? {} : { Authorization: "Bearer " + KEY }), "Content-Type": "application/json", ...(opcoes.headers || {}) },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error("Supabase " + r.status + ": " + texto.slice(0, 200));
  return texto ? JSON.parse(texto) : null;
}

async function ler(usuario) {
  const l = await chamar("bp_marcas?select=*&usuario=eq." + encodeURIComponent(usuario));
  return l && l[0] ? l[0] : null;
}

async function gravar(linha) {
  const l = await chamar("bp_marcas?on_conflict=usuario", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(linha),
  });
  return l && l[0] ? l[0] : null;
}

async function listar() {
  return (await chamar("bp_marcas?select=usuario,nome,definido,trocas_usadas,trocas_extra,janela_inicio,atualizado")) || [];
}

const q = encodeURIComponent;
// ---- compras (liberadas pela Hotmart ou Kiwify)
async function compra(email) {
  const l = await chamar("bp_compras?select=*&email=eq." + q(email));
  return l && l[0] ? l[0] : null;
}
async function gravarCompra(linha) {
  const l = await chamar("bp_compras?on_conflict=email", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify(linha) });
  return l && l[0] ? l[0] : null;
}
async function listarCompras() { return (await chamar("bp_compras?select=email,nome,plano,status,ativado,criado&order=criado.desc")) || []; }
async function evento(origem, payload) {
  try { await chamar("bp_eventos", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ origem, payload }) }); } catch (_) {}
}


module.exports = { compra, gravarCompra, listarCompras, evento, ligado, ler, gravar, listar };
