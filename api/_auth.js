// Funções de login compartilhadas (sem dependências externas)
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

// Segredo que assina o "cartão de entrada". Pode ser trocado na Vercel (Settings > Environment Variables > RZ_SEGREDO).
const SEGREDO = process.env.RZ_SEGREDO || "a9f3c1e07b5d42c8b6a1e90d3f7c4b28e5a60d91c3f8b7e2d4a5061f9c8b3e17";
const COOKIE = "rzbp";
const DIAS = 30;

function carregarAcessos() {
  const candidatos = [path.join(__dirname, "_acessos.json"), path.join(process.cwd(), "api", "_acessos.json")];
  for (const c of candidatos) {
    try { return JSON.parse(fs.readFileSync(c, "utf8")); } catch (_) {}
  }
  return [];
}

function hashSenha(senha, salt) {
  return crypto.scryptSync(String(senha), salt, 32).toString("hex");
}

function achar(usuario) {
  const limpa = (x) => String(x || "").toLowerCase().replace(/\s+/g, "");
  const u = limpa(usuario);
  return carregarAcessos().find((a) => limpa(a.usuario) === u) || null;
}

function vencido(a) {
  if (!a || !a.ate) return false;
  return new Date(a.ate + "T23:59:59-03:00").getTime() < Date.now();
}

function assinar(texto) {
  return crypto.createHmac("sha256", SEGREDO).update(texto).digest("hex");
}

function criarToken(usuario, extra) {
  const dias = extra ? 7 : DIAS;
  const exp = Date.now() + dias * 86400000;
  const corpo = Buffer.from(JSON.stringify(Object.assign({ u: usuario, e: exp }, extra || {}))).toString("base64url");
  return corpo + "." + assinar(corpo);
}

function lerCookie(req) {
  const h = req.headers.cookie || "";
  const m = h.split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  return m ? m.slice(COOKIE.length + 1) : "";
}

// Devolve o acesso logado ou null
function sessao(req) {
  const t = lerCookie(req);
  const [corpo, sig] = t.split(".");
  if (!corpo || !sig) return null;
  const esperado = assinar(corpo);
  const a = Buffer.from(sig), b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let dados;
  try { dados = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8")); } catch (_) { return null; }
  if (!dados || dados.e < Date.now()) return null;
  if (dados.t === "c") return { usuario: dados.u, nome: dados.n || dados.u, tipo: "cliente", plano: Math.min(3, Math.max(1, Number(dados.p) || 1)), compra: true };
  if (dados.t === "s") return { usuario: dados.d, login: dados.u, nome: dados.n || dados.u, tipo: "cliente", plano: Math.min(3, Math.max(1, Number(dados.p) || 1)), compra: true, sub: true, nivel: Number(dados.v) || 1 };
  const acesso = achar(dados.u);
  if (!acesso || vencido(acesso)) return null;
  acesso.plano = acesso.tipo === "equipe" ? 3 : Math.min(3, Math.max(1, Number(acesso.plano) || 1));
  return acesso;
}

function cookieEntrada(token, dias) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${(dias || DIAS) * 86400}`;
}
function cookieSaida() {
  return `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

const novoSalt = () => crypto.randomBytes(16).toString("hex");
module.exports = { novoSalt, carregarAcessos, achar, vencido, hashSenha, criarToken, sessao, cookieEntrada, cookieSaida };
