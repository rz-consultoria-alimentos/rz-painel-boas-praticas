(() => {
const $ = id => document.getElementById(id);
const A = f => '/api/arquivo?f=' + f;
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const P = [
 ['Sumário',[['Sumário das placas',1]]],
 ['Higiene pessoal e conduta',[['Higiene pessoal',2],['Uso de EPI',3],['Uso de luvas',4],['Visitantes',5],['É proibido',6],['Área limpa',7],['Uso correto do banheiro',8]]],
 ['Recebimento e armazenamento',[['Recebimento de mercadorias',9],['Cuidados no armazenamento',10],['Estoque seco',11],['Organização da geladeira',12],['Modelo de geladeira',13],['Etiquetas de identificação',14]]],
 ['Validade',[['Validade dos alimentos',15],['Validade na padaria – parte 1',16],['Validade na padaria – parte 2',17],['Validade na praça fria',18]]],
 ['Manipulação e serviço',[['Descongelamento seguro',19],['Higienização de hortifrútis',20],['Código de cores',21],['Coleta de amostras',22],['Orientações para o buffet',23]]],
 ['Higienização e limpeza',[['Geladeira',24],['Balcões refrigerados',25],['Fogão a gás',26],['Chapa',27],['Forno',28],['Multiprocessador',29],['Exaustor e coifa',30],['Paredes',31],['Caixa de gordura',32],['Banheiros',33],['Reservatório de água',34],['Bebedouro',35]]],
 ['Rotina',[['Checklist de fechamento',36]]]
];
const HD = 'Higienização: em cima a parte diária (✓ ou iniciais no dia); embaixo a semanal (data e assinatura). Imprima frente e verso, A4 paisagem, uma folha por mês.';
const S = [
 ['Temperatura',[['Temperatura dos equipamentos · semanal','temp-equip','Uma folha por semana, 2 leituras por dia (manhã e tarde). A4 paisagem.'],['Temperatura do buffet','temp-buffet','Uma folha por serviço: ao montar e a cada 2 horas (CVS 3/2026, art. 73). A4 paisagem.'],['Temperatura das vitrines','temp-vitrines','Uma folha por mês, manhã e tarde em cada vitrine. A4 paisagem.']]],
 ['Controles obrigatórios · você edita e imprime',[['Temperatura dos equipamentos · mensal','x-equip','Uma folha por mês: dias 1 a 31 nas linhas, um equipamento por coluna, leitura de manhã (M) e à tarde (T). Você edita os equipamentos e o padrão. A4 paisagem.'],['Coleta de amostras','x-amostras','Dias 1 a 31 × refeições, com coleta, descarte e visto da supervisão. Você pode renomear as refeições. A4 paisagem.'],['Resto-ingesta diário','x-resto','Sobra do prato dos clientes e dos colaboradores, por refeição. A conta do percentual é feita no papel, com a fórmula no rodapé.']]],
 ['Desperdício e sobras',[['Desperdício','x-desp','Controle interno, sem custo: o que foi jogado fora e por quê (sobra de buffet, validade, erro de produção…).'],['Sobras limpas','x-sobras','Alimento que foi preparado e não chegou ao cliente: quanto sobrou e qual foi o destino.']]],
 ['Higienização · frente diária e verso semanal',[['Cozinha','hig-cozinha'],['Churrasqueira','hig-churrasqueira'],['Confeitaria','hig-confeitaria'],['Copa','hig-copa'],['Lanchonete','hig-lanchonete'],['Salão','hig-salao'],['Empório / caixa','hig-emporio'],['Área externa','hig-externa'],['DML','hig-dml'],['Resíduos','hig-residuos'],['Descanso','hig-descanso'],['Nova área (modelo em branco)','hig-nova']]]
];
const flat = { p: [], s: [] };
P.forEach(([g, it]) => it.forEach(([t, n]) => flat.p.push({ t, g, n })));
S.forEach(([g, it]) => it.forEach(([t, key, h]) => flat.s.push({ t, g, key, h: h || HD })));
const cur = { p: 1, s: 0 };
let eu = { nome: '', tipo: '' };
let marca = { definido: false, nome: '', logo: '', restantes: 3, limite: 3, usadas: 0, linhas: {}, teste: false };
let metaPlacas = null, dadosPlan = null, pronto = false;
const logoImg = {}; // cache de <img> da logo do cliente

/* ---------- marca ---------- */
const LS = 'rzbp_marca_teste';
function lerLocal() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (_) { return {}; } }
function gravarLocal(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (_) {} }
async function carregarMarca() {
  try {
    const r = await fetch('/api/marca', { cache: 'no-store' });
    if (r.status === 503) { const l = lerLocal(); marca = { definido: !!l.definido, nome: l.nome || '', logo: l.logo || '', restantes: 99, limite: 99, usadas: 0, linhas: l.linhas || {}, teste: true }; }
    else if (r.ok) { marca = { ...(await r.json()), teste: false }; }
  } catch (_) {}
}
async function salvarMarca(corpo) {
  if (marca.teste) {
    const l = { ...lerLocal(), ...corpo };
    if ('nome' in corpo || 'logo' in corpo) l.definido = true;
    gravarLocal(l);
    marca = { ...marca, definido: !!l.definido, nome: l.nome || '', logo: l.logo || '', linhas: l.linhas || {} };
    return { ok: true };
  }
  const r = await fetch('/api/marca', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, erro: d.erro || 'Não foi possível salvar.', d };
  marca = { ...marca, ...d };
  return { ok: true };
}
let tLinhas = 0;
function salvarLinhas() { clearTimeout(tLinhas); tLinhas = setTimeout(() => salvarMarca({ linhas: marca.linhas }), 900); }

function aplicarMarcaUI() {
  $('lic').textContent = marca.definido && marca.nome ? 'Licenciado para: ' + marca.nome : 'RZ Consultoria em Alimentos';
  $('avp').hidden = $('avs').hidden = marca.definido;
  $('cont').textContent = !marca.definido ? 'Primeira definição: livre' : marca.teste ? 'Modo de teste' : 'Trocas restantes: ' + marca.restantes + ' de ' + marca.limite;
  $('regra').textContent = marca.teste
    ? 'Modo de teste (sem limite). Quando o banco de dados for conectado, valem 3 trocas por ano.'
    : 'A primeira definição é livre. Depois disso, cada troca de nome ou de logo conta 1 (você tem 3 por ano; voltam sozinhas depois de 12 meses). Precisa de mais? Fale com a RZ: (62) 98477-0620.';
  if (document.activeElement !== $('mn')) $('mn').value = marca.nome || '';
  atualizarPrev();
}
let logoNova = null; // dataURL escolhido, ainda não salvo
function atualizarPrev() {
  const lg = logoNova || marca.logo;
  $('prev').innerHTML = lg ? '<img alt="Logo" src="' + lg + '">' : '<span class="note">Sua logo aparece aqui</span>';
  $('pnome').textContent = $('mn').value.trim() || marca.nome || '';
}
function reduzirLogo(file) {
  return new Promise((ok, err) => {
    const fr = new FileReader();
    fr.onerror = () => err(new Error('Não consegui ler o arquivo.'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => err(new Error('Esse arquivo não é uma imagem válida.'));
      im.onload = () => {
        const tenta = (max) => {
          const k = Math.min(1, max / Math.max(im.width, im.height));
          const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
          return c.toDataURL('image/png');
        };
        let u = tenta(520); if (u.length > 330000) u = tenta(360); if (u.length > 330000) u = tenta(240);
        u.length > 380000 ? err(new Error('A logo está muito pesada. Tente uma imagem mais simples.')) : ok(u);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
$('mf').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { logoNova = await reduzirLogo(f); $('mmsg').textContent = ''; atualizarPrev(); }
  catch (er) { $('mmsg').className = 'mal'; $('mmsg').textContent = er.message; }
});
$('mn').addEventListener('input', atualizarPrev);
let confirmando = false;
$('msalvar').addEventListener('click', async () => {
  const nome = $('mn').value.trim(); const m = $('mmsg');
  if (!nome) { m.className = 'mal'; m.textContent = 'Escreva o nome da sua empresa.'; return; }
  const logo = logoNova || marca.logo;
  if (!logo) { m.className = 'mal'; m.textContent = 'Escolha a logo da sua empresa.'; return; }
  const mudou = nome !== marca.nome || logo !== marca.logo;
  if (!mudou) { m.className = 'ok'; m.textContent = 'Nada mudou.'; return; }
  if (marca.definido && !marca.teste && !confirmando) {
    confirmando = true; $('msalvar').textContent = 'Confirmar (gasta 1 troca)';
    m.className = ''; m.textContent = 'Atenção: esta mudança vai gastar 1 das suas trocas. Toque de novo para confirmar.'; return;
  }
  confirmando = false; $('msalvar').textContent = 'Salvar minha marca'; $('msalvar').disabled = true;
  const r = await salvarMarca({ nome, logo });
  $('msalvar').disabled = false;
  if (r.ok) { logoNova = null; delete logoImg.cli; m.className = 'ok'; m.textContent = 'Marca salva! Já aparece nas placas e planilhas.'; aplicarMarcaUI(); renderP(); renderS(); }
  else { m.className = 'mal'; m.textContent = r.erro; if (r.d && r.d.limite) { marca = { ...marca, ...r.d }; aplicarMarcaUI(); } }
});

function imgCarrega(src) { return new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = src; }); }
async function logoCliente() { if (!marca.logo) return null; if (!logoImg.cli) logoImg.cli = await imgCarrega(marca.logo); return logoImg.cli; }

/* ---------- placas ---------- */
const placaCache = {};
async function placaBase(n, limpa) {
  const k = (limpa ? 'l' : 'o') + n;
  if (!placaCache[k]) placaCache[k] = await imgCarrega(A((limpa ? 'placas-limpas/p' : 'placas/p') + pad(n) + '.jpg'));
  return placaCache[k];
}
function contem(ctx, im, bx, by, bw, bh) {
  const k = Math.min(bw / im.width, bh / im.height); const w = im.width * k, h = im.height * k;
  ctx.drawImage(im, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
}
function textoAjustado(ctx, txt, cx, cy, maxW, tam, cor, peso) {
  let t = tam; ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  do { ctx.font = (peso || '800') + ' ' + t + 'px Montserrat, Arial, sans-serif'; t -= 2; } while (ctx.measureText(txt).width > maxW && t > 12);
  ctx.fillText(txt, cx, cy);
}
async function desenharPlaca(cv, n) {
  const ctx = cv.getContext('2d');
  cv.width = 1076; cv.height = 1521;
  if (!marca.definido) { ctx.drawImage(await placaBase(n, false), 0, 0); return; }
  try { await document.fonts.load('800 40px Montserrat'); await document.fonts.load('600 20px Montserrat'); } catch (_) {}
  const im = await placaBase(n, true); ctx.drawImage(im, 0, 0);
  const nome = marca.nome, lg = await logoCliente();
  if (n === 1) {
    // faixa verde: troca o subtítulo; rodapé: tira a linha de contato da RZ
    const pb = ctx.getImageData(100, 155, 1, 1).data; ctx.fillStyle = 'rgb(' + pb[0] + ',' + pb[1] + ',' + pb[2] + ')'; ctx.fillRect(150, 128, 780, 54);
    textoAjustado(ctx, 'Placas de Boas Práticas · ' + nome, 538, 155, 740, 26, '#D9B65A', '600');
    const p = ctx.getImageData(200, 1472, 1, 1).data; ctx.fillStyle = 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')'; ctx.fillRect(250, 1455, 600, 35);
    textoAjustado(ctx, nome, 538, 1472, 560, 22, '#FFFFFF', '600');
    return;
  }
  if (!metaPlacas) metaPlacas = await (await fetch(A('placas-meta.json'))).json();
  const m = metaPlacas[n]; if (!m) return;
  const [x, y, w, h, y1] = m; const cx = x + w / 2;
  const livre = y1 - (y + h);
  const nomeH = Math.max(34, Math.min(70, livre));
  const hLogo = Math.min(h, (y1 - y) - nomeH - 4);
  if (lg) contem(ctx, lg, cx - Math.max(w, 280) / 2, y, Math.max(w, 280), hLogo);
  textoAjustado(ctx, nome, cx, y + hLogo + nomeH / 2, Math.min(560, Math.max(w * 2.4, 360)), 30, '#1F3D2B', '800');
}
function desenharPlacaVista() { const it = flat.p[cur.p]; desenharPlaca($('cp'), it.n).catch(() => {}); }
async function pdfLib() {
  if (window.jspdf) return window.jspdf.jsPDF;
  await new Promise((ok, err) => { const s = document.createElement('script'); s.src = '/vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = err; document.head.appendChild(s); });
  return window.jspdf.jsPDF;
}
async function h2cLib() {
  if (window.html2canvas) return window.html2canvas;
  await new Promise((ok, err) => { const s = document.createElement('script'); s.src = '/vendor/html2canvas.min.js'; s.onload = ok; s.onerror = err; document.head.appendChild(s); });
  return window.html2canvas;
}
function carimbo(doc, w, h) {
  if (!marca.nome) return;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(150);
  doc.text('Licenciado para: ' + marca.nome, w / 2, h - 3, { align: 'center' });
}
function semAcento(s) { return s.replace(/[\\/:*?"<>|]/g, ''); }
async function baixarPlaca() {
  if (!marca.definido) { location.hash = 'marca'; return; }
  const it = flat.p[cur.p]; const JsPDF = await pdfLib();
  const cv = document.createElement('canvas'); await desenharPlaca(cv, it.n);
  const d = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  d.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); carimbo(d, 210, 297);
  d.save('Placa ' + pad(it.n) + ' - ' + semAcento(it.t) + '.pdf');
}
async function baixarTodas() {
  if (!marca.definido) { location.hash = 'marca'; return; }
  const JsPDF = await pdfLib(); const d = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  $('pprog').hidden = false; $('pall').disabled = true;
  for (let i = 0; i < flat.p.length; i++) {
    $('pprogt').textContent = 'Montando as placas… ' + (i + 1) + ' de ' + flat.p.length; $('pbar').style.width = ((i + 1) / flat.p.length * 100) + '%';
    const cv = document.createElement('canvas'); await desenharPlaca(cv, flat.p[i].n);
    if (i) d.addPage(); d.addImage(cv.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 210, 297); carimbo(d, 210, 297);
    await new Promise(r => setTimeout(r, 0));
  }
  d.save('Placas de Boas Práticas - ' + semAcento(marca.nome) + '.pdf');
  $('pprog').hidden = true; $('pall').disabled = false;
}

/* ---------- lista / vistas ---------- */
function list(k) {
  const q = norm($('q' + k).value.trim()); let html = '', last = '';
  flat[k].forEach((it, i) => {
    if (q && !norm(it.t + ' ' + it.g).includes(q)) return;
    if (it.g !== last) { html += '<h3>' + esc(it.g) + '</h3>'; last = it.g; }
    html += '<div class="row' + (i === cur[k] ? ' on' : '') + '"><span class="n">' + (k === 'p' ? it.n : i + 1) + '</span><span class="t">' + esc(it.t) + '</span><a href="#" data-i="' + i + '" data-k="' + k + '">Abrir</a></div>';
  });
  $('l' + k).innerHTML = html || '<p class="note">Nada encontrado com esse nome.</p>';
}
function renderP() { const it = flat.p[cur.p]; $('tp').textContent = it.t; desenharPlacaVista(); list('p'); }
function show(k, i, open) {
  const a = flat[k]; i = (i + a.length) % a.length; cur[k] = i;
  if (k === 'p') renderP(); else renderS();
  if (open) $('v' + k).classList.add('open');
}

/* ---------- planilhas ---------- */
const PX = 96 / 72;
function borda(b) { if (!b) return 'none'; const w = b[0] === 'thin' || b[0] === 'hair' ? 1 : b[0] === 'medium' ? 2 : 3; return w + 'px ' + (b[0] === 'hair' || b[0] === 'dotted' ? 'dotted' : b[0] === 'dashed' ? 'dashed' : 'solid') + ' ' + (b[1] || '#000'); }
function estilo(s, st) {
  const f = (st.fn === 'Calibri' ? 'Carlito,Calibri,Arial,sans-serif' : 'Arial,Helvetica,sans-serif');
  return 'font-family:' + f + ';font-size:' + (st.sz * PX).toFixed(1) + 'px;' + (st.b ? 'font-weight:700;' : '') + (st.i ? 'font-style:italic;' : '') + 'color:' + (st.fc || '#000') + ';' + (st.bg ? 'background:' + st.bg + ';' : '') +
    'text-align:' + (st.h || 'left') + ';vertical-align:' + (st.v === 'center' ? 'middle' : st.v === 'top' ? 'top' : 'bottom') + ';' + (st.w ? 'white-space:pre-wrap;' : 'white-space:nowrap;') +
    (st.ind ? 'padding-left:' + (3 + st.ind * 8) + 'px;' : '') + 'border-left:' + borda(st.l) + ';border-right:' + borda(st.r) + ';border-top:' + borda(st.t) + ';border-bottom:' + borda(st.bt) + ';';
}
function linhasDe(sh, bid) { return ((marca.linhas[sh.key] || {})[bid]) || []; }
function montarLinha(sh, row, cel0, nomeVal, pdf) {
  return row; // (reservado)
}
function celulasHtml(sh, row, ocup, extra) {
  // monta <td> de uma linha respeitando colunas já ocupadas por rowspan
  let html = '', c = 0; const cells = row.cells.slice().sort((a, b) => a.c - b.c);
  const nCols = sh.cols.length;
  const colOcup = (col) => ocup[col] > 0;
  let idx = 0;
  while (c < nCols) {
    if (colOcup(c)) { c++; continue; }
    const ce = cells[idx] && cells[idx].c === c ? cells[idx++] : null;
    if (!ce) { html += '<td style="' + estilo(0, D.styles[0]) + '"></td>'; c++; continue; }
    const st = D.styles[ce.s]; let v = ce.v == null ? '' : String(ce.v);
    if (ce.t === 'NOME') v = marca.nome || 'SEU NOME AQUI';
    else if (ce.t === 'HEAD') v = v.replace('Nome do estabelecimento', marca.nome || 'Nome do estabelecimento');
    let inner = esc(v);
    if (extra && ce.c === 0) inner = extra(esc(v));
    if (!extra && ce.c === 0 && !ce.cs && itemEditavel(sh.key, ce.s)) {
      const nn = cfgGet('_n')[sh.key] || {}; const val = nn[row.r] != null ? nn[row.r] : v;
      inner = pdfAtual ? esc(val) : '<input class="nl ni" data-k="' + sh.key + '" data-r="' + row.r + '" maxlength="60" value="' + esc(val) + '" placeholder="Nome do item">';
    }
    if (sh.key.startsWith('hig-') && v.indexOf('CONTROLE DE HIGIENIZAÇÃO – ') === 0) {
      const pre = 'CONTROLE DE HIGIENIZAÇÃO – ', setor = (cfgGet('_t')[sh.key] != null ? cfgGet('_t')[sh.key] : v.slice(pre.length));
      inner = esc(pre) + (pdfAtual ? esc(setor.toUpperCase()) : '<input class="nt" data-k="' + sh.key + '" maxlength="40" value="' + esc(setor) + '" placeholder="Nome do setor">');
    }
    const cs = ce.cs || 1, rs = ce.rs || 1;
    html += '<td' + (cs > 1 ? ' colspan="' + cs + '"' : '') + (rs > 1 ? ' rowspan="' + rs + '"' : '') + ' style="' + estilo(ce.s, st) + (ce.t === 'NOME' ? 'font-family:Arial,sans-serif;font-size:17px;font-weight:700;font-style:normal;color:#1F3D2B;text-align:center;vertical-align:middle;border:0;white-space:pre-wrap;' : '') + (!st.w && (!st.h || st.h === 'left') && ce.t !== 'NOME' ? 'overflow:visible;' : '') + '">' + inner + '</td>';
    if (rs > 1) for (let k = 0; k < cs; k++) ocup[c + k] = rs; // marcado já para próximas linhas
    c += cs;
  }
  return html;
}
function aprovHTML(pdf, W) {
  const t = cfgGet('_t'); const n = t.__an || '', c = t.__ac || '';
  const campo = (k, v, w, ph) => pdf ? '<span style="display:inline-block;min-width:' + w + 'px;border-bottom:1px solid #444;padding:0 4px">' + (esc(v) || '&nbsp;') + '</span>' : '<input class="ap" data-a="' + k + '" value="' + esc(v) + '" maxlength="60" placeholder="' + ph + '" style="width:' + w + 'px">';
  return '<div class="aprov" style="width:' + W + 'px;box-sizing:border-box;display:flex;flex-wrap:nowrap;align-items:center;gap:10px;font:11px Arial,sans-serif;color:#222;border:1px solid #9AA59E;background:#F7F3EA;padding:6px 8px;margin-top:6px;white-space:nowrap">' +
    '<b style="color:#1F3D2B">Aprovado por:</b>' + campo('__an', n, 260, 'Nome de quem aprova') + '<b style="color:#1F3D2B">Cargo / registro:</b>' + campo('__ac', c, 120, 'ex.: nutricionista, CRN') +
    '<b style="color:#1F3D2B;margin-left:auto">Assinatura:</b><span style="display:inline-block;min-width:190px;border-bottom:1px solid #444">&nbsp;</span><b style="color:#1F3D2B">Data:</b><span>____/____/______</span></div>';
}
let pdfAtual = false;
function itemEditavel(key, st) { return ((key.startsWith('hig-') || key === 'temp-buffet') && st === 17) || (key === 'temp-equip' && st === 9); }
function paginaPlanilha(sh, pg, pdf) {
  pdfAtual = !!pdf;
  // pg = [ini, fim] ou [ini, fim, tIni, tFim, quebra]
  const linhas = [];
  const [ini, fim, tIni, tFim, quebra] = pg;
  const faixa = r => (tIni ? (r >= ini && r <= quebra) : (r >= ini && r <= fim));
  let rs = sh.rows.filter(r => (pg.length > 2 ? (r.r >= tIni && r.r <= tFim) || (r.r > quebra && r.r <= fim) : r.r >= ini && r.r <= fim));
  if (pg.length === 2) rs = sh.rows.filter(r => r.r >= ini && r.r <= fim);
  else if (ini === 1 && !tIni) rs = sh.rows.filter(r => r.r >= ini && r.r <= fim);
  const W = sh.cols.reduce((a, b) => a + b, 0);
  const ocup = new Array(sh.cols.length).fill(0);
  let tb = '<table style="width:' + W + 'px"><colgroup>' + sh.cols.map(w => '<col style="width:' + w + 'px">').join('') + '</colgroup>';
  let altLogo = 0;
  const emitir = (row, extra) => {
    const h = row.h * PX;
    // reduz contadores de rowspan ao iniciar nova linha
    tb += '<tr style="height:' + h + 'px">' + celulasHtml(sh, row, ocup, extra) + '</tr>';
    for (let i = 0; i < ocup.length; i++) if (ocup[i] > 0) ocup[i]--;
  };
  // celulasHtml marca rowspan = rs, e depois decrementamos; ajusta: ocupação vale rs-1 linhas seguintes
  rs.forEach(row => {
    if (row.r <= 3) altLogo += row.h * PX;
    const marcador = (row.cells.find(x => x.rs > 1));
    emitir(row);
    sh.blocks.forEach(b => {
      if (b.after !== row.r) return;
      const tpl = sh.rows.find(r => r.r === b.tpl);
      linhasDe(sh, b.id).forEach((nome, i) => {
        const ex = pdf ? (() => esc(nome)) : (() => '<input class="nl" data-b="' + b.id + '" data-i="' + i + '" maxlength="60" value="' + esc(nome) + '" placeholder="Nome do item">');
        const t2 = JSON.parse(JSON.stringify(tpl)); t2.cells.forEach(cc => { if (cc.c === 0) cc.v = ''; });
        emitir(t2, ex);
      });
    });
  });
  tb += '</table>';
  const pgEl = document.createElement('div'); pgEl.className = 'pg'; pgEl.style.width = W + 'px';
  pgEl.innerHTML = tb;
  if (sh.pages[sh.pages.length - 1] === pg) pgEl.insertAdjacentHTML('beforeend', aprovHTML(pdf, W));
  if (!pdf && sh.pages.length > 1) pgEl.dataset.cap = 'Página ' + (sh.pages.indexOf(pg) + 1) + ' de ' + sh.pages.length + (sh.pages.indexOf(pg) === 0 ? ' · FRENTE' : ' · VERSO (vire a folha)');
  if (!pdf && !marca.logo && rs.some(r => r.r === 1)) {
    const ph = document.createElement('div'); ph.className = 'logoc'; ph.style.cssText = 'left:4px;top:3px;width:' + (sh.cols[0] - 8) + 'px;height:' + (altLogo - 6) + 'px';
    ph.innerHTML = '<a href="#marca" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;border:2px dashed #B5653A;color:#B5653A;font:700 11px Arial,sans-serif;text-align:center;text-decoration:none;border-radius:6px">SUA LOGO AQUI<br>(aba Minha marca)</a>'; pgEl.appendChild(ph);
  }
  // logo do cliente sobre A1:A3 quando a página tem o cabeçalho
  if (rs.some(r => r.r === 1) && marca.logo) {
    const d = document.createElement('div'); d.className = 'logoc'; d.style.cssText = 'left:4px;top:3px;width:' + (sh.cols[0] - 8) + 'px;height:' + (altLogo - 6) + 'px';
    d.innerHTML = '<img alt="" src="' + marca.logo + '">'; pgEl.appendChild(d);
  }
  return pgEl;
}
function renderS() {
  const it = flat.s[cur.s]; $('ts').textContent = it.t; $('hs').textContent = it.h; list('s');
  if (it.key.startsWith('x-')) { renderX(it); return; }
  if (!D) { $('folha').innerHTML = '<p class="note">Carregando…</p>'; return; }
  const sh = D.sheets.find(x => x.key === it.key);
  // controles
  $('ctl').innerHTML = sh.blocks.map(b => {
    const n = linhasDe(sh, b.id).length;
    return '<span class="lab">' + esc(b.label) + ':</span><button class="mini" data-add="' + b.id + '" type="button">+ linha</button>' + (n ? '<button class="mini out" data-del="' + b.id + '" type="button">− linha (' + n + ')</button>' : '') + '<span style="width:10px"></span>';
  }).join('') || '<span class="note">Esta planilha tem tamanho fixo.</span>';
  if (it.key.startsWith('hig-') || it.key === 'temp-buffet' || it.key === 'temp-equip') $('ctl').innerHTML += '<button class="mini out" data-rst="1" type="button">Restaurar nomes originais</button><button class="mini out" data-lim="1" type="button">Limpar todos os nomes</button>';
  $('ctl').innerHTML = '<span class="ed">✎ Campos em amarelo são EDITÁVEIS: clique e digite. No PDF eles saem sem a cor.</span>' + $('ctl').innerHTML;
  const f = $('folha'); f.innerHTML = '';
  const wrap = document.createElement('div'); f.appendChild(wrap);
  sh.pages.forEach(pg => wrap.appendChild(paginaPlanilha(sh, pg, false)));
  ajustarEscala();
}
function ajustarEscala() {
  const f = $('folha'); const w = f.clientWidth - 20; const wrap = f.firstElementChild; if (!wrap) return;
  const W = wrap.firstElementChild ? parseFloat(wrap.firstElementChild.style.width) : 1; const k = Math.min(1, w / W);
  wrap.style.cssText = 'display:flow-root;transform:scale(' + k + ');transform-origin:0 0;width:' + W + 'px';
  f.style.height = (wrap.offsetHeight * k + 20) + 'px'; f.style.overflow = 'hidden';
}
window.addEventListener('resize', () => { if (!$('app').hidden && view() === 'planilhas') ajustarEscala(); });
$('ctl').addEventListener('click', e => {
  if (flat.s[cur.s].key.startsWith('x-')) { ctlX(e); return; }
  const sh = D.sheets.find(x => x.key === flat.s[cur.s].key);
  const rb = e.target.closest('[data-rst],[data-lim]');
  if (rb) {
    const n = cfgGet('_n');
    if (rb.dataset.rst) { delete n[sh.key]; delete cfgGet('_t')[sh.key]; }
    else { n[sh.key] = {}; sh.rows.forEach(r => { const c0 = r.cells.find(c => c.c === 0 && !c.cs); if (c0 && itemEditavel(sh.key, c0.s)) n[sh.key][r.r] = ''; }); }
    salvarLinhas(); renderS(); return;
  }
  const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]'); if (!a && !d) return;
  const id = (a || d).dataset.add || (a || d).dataset.del;
  marca.linhas[sh.key] = marca.linhas[sh.key] || {}; const arr = marca.linhas[sh.key][id] = marca.linhas[sh.key][id] || [];
  if (a) { if (arr.length >= 25) return; arr.push(''); } else arr.pop();
  salvarLinhas(); renderS();
});
$('folha').addEventListener('input', e => {
  const t = e.target; if (t.classList.contains('ap')) { cfgGet('_t')[t.dataset.a] = t.value.slice(0, 60); salvarLinhas(); return; }
  if (inputX(t)) return;
  if (t.classList.contains('ni')) { const n = cfgGet('_n'); (n[t.dataset.k] = n[t.dataset.k] || {})[t.dataset.r] = t.value.slice(0, 60); salvarLinhas(); return; }
  if (t.classList.contains('nt')) { const c = cfgGet('_t'); c[t.dataset.k] = t.value.slice(0, 40); salvarLinhas(); return; }
  if (!t.classList.contains('nl')) return;
  const sh = D.sheets.find(x => x.key === flat.s[cur.s].key); marca.linhas[sh.key][t.dataset.b][+t.dataset.i] = t.value.slice(0, 60); salvarLinhas();
});
async function baixarPlanilha() {
  if (!marca.definido) { location.hash = 'marca'; return; }
  const it = flat.s[cur.s]; const ehX = it.key.startsWith('x-'); const sh = ehX ? { pages: [0] } : D.sheets.find(x => x.key === it.key);
  const [JsPDF, h2c] = await Promise.all([pdfLib(), h2cLib()]);
  const b = $('ds'); b.disabled = true; b.textContent = 'Montando o PDF…';
  let d = null; const M = 7;
  const fora = document.createElement('div'); fora.style.cssText = 'position:fixed;left:-99999px;top:0;background:#fff'; document.body.appendChild(fora);
  try {
    for (let i = 0; i < sh.pages.length; i++) {
      const el = ehX ? paginaX(it.key, true) : paginaPlanilha(sh, sh.pages[i], true); fora.innerHTML = ''; fora.appendChild(el);
      const logo = el.querySelector('.logoc img'); if (logo && !logo.complete) await new Promise(r => { logo.onload = logo.onerror = r; });
      const cv = await h2c(el, { scale: 2, backgroundColor: '#fff', logging: false });
      const ret = cv.height > cv.width; const PW = ret ? 210 : 297, PH = ret ? 297 : 210;
      const k = Math.min((PW - 2 * M) / cv.width, (PH - 2 * M - 4) / cv.height); const w = cv.width * k, h = cv.height * k;
      if (!d) d = new JsPDF({ unit: 'mm', format: 'a4', orientation: ret ? 'portrait' : 'landscape' }); else d.addPage('a4', ret ? 'portrait' : 'landscape');
      d.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', (PW - w) / 2, M, w, h); carimbo(d, PW, PH);
    }
    d.save(semAcento(it.t) + ' - ' + semAcento(marca.nome) + '.pdf');
  } catch (er) { alert('Não consegui montar o PDF. Tente de novo.'); }
  fora.remove(); b.disabled = false; b.textContent = '⬇ Baixar PDF para imprimir';
}


/* ---------- planilhas editáveis (x-) ---------- */
function cfgGet(k) { marca.linhas = marca.linhas || {}; marca.linhas._cfg = marca.linhas._cfg || {}; if (k === '_t' || k === '_n') { marca.linhas[k] = marca.linhas[k] || {}; return marca.linhas[k]; } marca.linhas._cfg[k] = marca.linhas._cfg[k] || {}; return marca.linhas._cfg[k]; }
const XCFG = {
  'x-equip': { t: 'TEMPERATURA DOS EQUIPAMENTOS · CONTROLE MENSAL', mensal: true, n: 8, max: 10, min: 2, h: 17,
    sug: [['Câmara fria', 'até 4 °C'], ['Câmara de congelados', '-18 °C ou menos'], ['Refrigerador 1', 'até 4 °C'], ['Refrigerador 2', 'até 4 °C'], ['Freezer', '-18 °C ou menos'], ['Balcão refrigerado', 'até 4 °C'], ['Suqueira', 'até 5 °C'], ['Buffet quente', '60 °C ou mais']],
    nota: 'M = leitura da manhã, T = leitura da tarde. Anote a temperatura em °C. Fora do padrão: avise o responsável e escreva a ação corretiva no verso. Padrão: refrigerado até 4 °C, congelado -18 °C ou menos, quente 60 °C ou mais. Referência: RDC 216/2004 e Portaria CVS 3/2026 (art. 48: monitorar e registrar pelo menos 2 vezes ao dia).' },
  'x-amostras': { t: 'COLETA DE AMOSTRAS · CONTROLE MENSAL', fixo: true, h: 19,
    nota: 'Coleta: anote a hora ou ✓ ao guardar a amostra. Descarte: anote a data ou ✓ ao descartar. Siga o prazo e a temperatura de guarda definidos no seu POP de coleta de amostras.' },
  'x-resto': { t: 'RESTO-INGESTA DIÁRIO', cols: [['Data', 70, 0], ['Refeição', 110, 0], ['Comensais', 80, 0], ['Distribuído (kg)', 110, 0], ['Resto clientes (kg)', 125, 0], ['Resto colab. (kg)', 120, 0], ['Total do resto (kg)', 125, 0], ['% resto-ingesta', 110, 0], ['Responsável', 0, 0]], n: 20, max: 25, min: 5, h: 24,
    nota: 'Resto-ingesta (%) = total do resto (kg) ÷ peso distribuído (kg) × 100. Total do resto = resto dos clientes + resto dos colaboradores.  Resto por pessoa (g) = total do resto ÷ comensais.  Defina a sua meta com a nutricionista e acompanhe pelo mês.' },
  'x-desp': { t: 'CONTROLE DE DESPERDÍCIO', cols: [['Data', 70, 0], ['Setor / origem', 130, 0], ['Produto ou preparação', 210, 0], ['Motivo', 170, 0], ['Quantidade (kg ou un.)', 120, 0], ['Responsável', 0, 0]], n: 20, max: 25, min: 5, h: 24,
    nota: 'Controle interno, sem valores em reais. Motivos comuns: sobra de buffet, validade vencida, erro de produção, queda ou contaminação, devolução. Some o mês e compare com o mês anterior.' },
  'x-sobras': { t: 'SOBRAS LIMPAS', cols: [['Data', 70, 0], ['Preparação', 190, 0], ['Produzido (kg)', 95, 0], ['Sobra limpa (kg)', 95, 0], ['% de sobra', 80, 0], ['Destino', 150, 0], ['Responsável', 0, 0]], n: 20, max: 25, min: 5, h: 24,
    nota: 'Sobra limpa é o alimento preparado que não saiu da cozinha nem foi ao buffet. % de sobra = sobra limpa ÷ produzido × 100. Destino: reaproveitar (conforme o POP), doar ou descartar.' }
};
function xCfg(key) { const d = XCFG[key], c = cfgGet(key); if (c.n == null) c.n = d.n; return { d, c }; }
const NOMEF = () => marca.nome || 'SEU NOME AQUI';
function cabecalhoX(key, titulo, W, pdf) {
  const logo = marca.logo ? '<img alt="" src="' + marca.logo + '" style="max-width:100%;max-height:100%;object-fit:contain">' : (pdf ? '' : '<a href="#marca" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;border:2px dashed #B5653A;color:#B5653A;font:700 10px Arial,sans-serif;text-align:center;text-decoration:none;border-radius:6px">SUA LOGO AQUI<br>(aba Minha marca)</a>');
  const tit = pdf ? esc(titulo) : '<input class="xi xt" data-x="t" value="' + esc(titulo) + '" maxlength="60" style="background:rgba(255,255,255,.16);color:#fff;text-align:center;font:700 15px Arial,sans-serif;width:100%;height:34px;border:0;outline:0;border-radius:4px">';
  return '<div style="display:grid;grid-template-columns:190px 1fr 240px;grid-template-rows:46px 26px;border:1px solid #9AA59E;border-bottom:0;background:#fff">' +
    '<div style="grid-row:1 / span 2;padding:6px 8px;display:flex;align-items:center;justify-content:center;border-right:1px solid #9AA59E;box-sizing:border-box;overflow:hidden">' + logo + '</div>' +
    '<div style="background:#1F3D2B;color:#fff;font:700 15px Arial,sans-serif;display:flex;align-items:center;justify-content:center;padding:0 12px">' + tit + '</div>' +
    '<div style="grid-row:1 / span 2;grid-column:3;display:flex;align-items:center;justify-content:center;text-align:center;padding:4px 10px;border-left:1px solid #9AA59E;font:700 17px Arial,sans-serif;color:#1F3D2B;line-height:1.2">' + esc(NOMEF()) + '</div>' +
    '<div style="grid-row:2;grid-column:2;background:#F5EFE3;font:11px Arial,sans-serif;color:#1F3D2B;display:flex;align-items:center;justify-content:center;gap:14px;font-weight:700">' + esc(NOMEF()) + ' &nbsp;·&nbsp; Unidade: ______________ &nbsp;·&nbsp; Mês/Ano: ____/________</div></div>';
}
function celTd(txt, w, extra) { return '<td style="border:1px solid #9AA59E;' + (w ? 'width:' + w + 'px;' : '') + (extra || '') + '">' + txt + '</td>'; }
function campoX(key, linha, col, val, pdf, al) {
  if (pdf) return esc(val || '');
  return '<input class="xi" data-x="d" data-r="' + linha + '" data-c="' + col + '" value="' + esc(val || '') + '" maxlength="60" style="text-align:' + (al || 'left') + '">';
}
function thEd(key, i, nome, pdf) {
  const c = cfgGet(key); const v = (c.h && c.h[i] != null) ? c.h[i] : nome;
  return pdf ? esc(v) : '<input class="xi xh" data-x="h" data-i="' + i + '" value="' + esc(v) + '" maxlength="40">';
}
function paginaX(key, pdf) {
  const { d, c } = xCfg(key); const titulo = c.t != null ? c.t : d.t; const W = 1060;
  const pg = document.createElement('div'); pg.className = 'pg'; pg.style.width = W + 'px'; pg.style.padding = '14px';
  let h = cabecalhoX(key, titulo, W, pdf);
  const linhaInfo = '<div style="display:flex;gap:18px;font:12px Arial,sans-serif;padding:6px 8px;border:1px solid #9AA59E;border-top:0"><span>Responsável pelo preenchimento: ______________________</span><span style="margin-left:auto">Supervisão: ______________________</span></div>';
  h += linhaInfo;
  const hd = 'background:#E9E1CF;font:700 11px Arial,sans-serif;text-align:center;color:#1F3D2B;padding:3px;';
  if (key === 'x-equip') {
    const n = c.n; const eq = (i) => (c.e && c.e[i]) || { n: (d.sug[i] || ['', ''])[0], p: (d.sug[i] || ['', ''])[1] };
    const wd = 36, wv = 100; const wc = Math.floor((W - 28 - wd - wv) / (n * 2));
    h += '<table style="border-collapse:collapse;table-layout:fixed;width:' + (W - 28) + 'px"><colgroup><col style="width:' + wd + 'px">' + Array(n * 2).fill('<col style="width:' + wc + 'px">').join('') + '<col style="width:' + wv + 'px"></colgroup>';
    const th = (txt, ex) => '<td style="border:1px solid #9AA59E;' + hd + (ex || '') + '"';
    h += '<tr>' + th('', '').replace('<td', '<td rowspan="3"') + '>Dia</td>';
    for (let i = 0; i < n; i++) h += '<td colspan="2" style="border:1px solid #9AA59E;' + hd + 'height:34px;padding:1px">' + (pdf ? esc(eq(i).n) : '<textarea class="xi xe" data-x="en" data-i="' + i + '" maxlength="30" rows="2">' + esc(eq(i).n) + '</textarea>') + '</td>';
    h += '<td rowspan="3" style="border:1px solid #9AA59E;' + hd + '">Visto</td></tr><tr>';
    for (let i = 0; i < n; i++) h += '<td colspan="2" style="border:1px solid #9AA59E;background:#F7F3EA;font:10px Arial,sans-serif;text-align:center;color:#555;padding:1px">' + (pdf ? esc(eq(i).p) : '<input class="xi xp" data-x="ep" data-i="' + i + '" value="' + esc(eq(i).p) + '" maxlength="24" placeholder="padrão">') + '</td>';
    h += '</tr><tr>' + Array(n).fill('<td style="border:1px solid #9AA59E;' + hd + '">M</td><td style="border:1px solid #9AA59E;' + hd + '">T</td>').join('') + '</tr>';
    for (let dia = 1; dia <= 31; dia++) h += '<tr style="height:' + d.h + 'px">' + celTd(String(dia), 0, 'text-align:center;font:700 11px Arial,sans-serif;background:#F7F3EA') + Array(n * 2).fill(celTd('', 0)).join('') + celTd('', 0) + '</tr>';
    h += '</table>';
  } else if (key === 'x-amostras') {
    const ref = (c.h && c.h.length ? c.h : ['Café da manhã', 'Almoço', 'Jantar', 'Ceia']);
    const nref = 4; const wd = 40, wv = 150; const wc = Math.floor((W - 28 - wd - wv) / (nref * 2));
    h += '<table style="border-collapse:collapse;table-layout:fixed;width:' + (W - 28) + 'px"><colgroup><col style="width:' + wd + 'px">' + Array(nref * 2).fill('<col style="width:' + wc + 'px">').join('') + '<col style="width:' + wv + 'px"></colgroup>';
    h += '<tr>' + celTd('Dia', 0, hd) .replace('<td','<td rowspan="2"') + ref.slice(0, 4).map((nm, i) => '<td colspan="2" style="border:1px solid #9AA59E;' + hd + '">' + (pdf ? esc(nm) : '<input class="xi xh" data-x="h" data-i="' + i + '" value="' + esc(nm) + '" maxlength="24">') + '</td>').join('') + celTd('Visto da supervisão', 0, hd).replace('<td', '<td rowspan="2"') + '</tr>';
    h += '<tr>' + Array(nref).fill(celTd('Coleta', 0, hd) + celTd('Descarte', 0, hd)).join('') + '</tr>';
    for (let dia = 1; dia <= 31; dia++) h += '<tr style="height:' + d.h + 'px">' + celTd(String(dia), 0, 'text-align:center;font:700 11px Arial,sans-serif;background:#F7F3EA') + Array(nref * 2).fill(celTd('', 0)).join('') + celTd('', 0) + '</tr>';
    h += '</table>';
  } else {
    const cols = d.cols; const n = c.n; const fixW = cols.reduce((a, x) => a + x[1], 0); const resto = Math.max(120, W - 28 - fixW);
    h += '<table style="border-collapse:collapse;table-layout:fixed;width:' + (W - 28) + 'px"><colgroup>' + cols.map(x => '<col style="width:' + (x[1] || resto) + 'px">').join('') + '</colgroup><tr>' + cols.map((x, i) => '<td style="border:1px solid #9AA59E;' + hd + '">' + (x[2] ? esc(x[0]) : thEd(key, i, x[0], pdf)) + '</td>').join('') + '</tr>';
    for (let r = 0; r < n; r++) {
      const dados = c.d && c.d[r] ? c.d[r] : (d.dados && !c.d && d.sug[r] ? d.sug[r] : []);
      h += '<tr style="height:' + d.h + 'px">' + cols.map((x, i) => {
        if (d.dados && i === 0) return celTd(String(r + 1), 0, 'text-align:center;font:700 11px Arial,sans-serif;background:#F7F3EA');
        const col = d.dados ? i - 1 : i; const val = d.dados ? dados[col] : '';
        return celTd(d.dados ? campoX(key, r, col, val, pdf) : '', 0, 'font:12px Arial,sans-serif;padding:0 3px');
      }).join('') + '</tr>';
    }
    h += '</table>';
  }
  h += aprovHTML(pdf, W - 28);
  h += '<div style="font:11px Arial,sans-serif;color:#444;padding:8px 2px 0;line-height:1.4">' + esc(d.nota) + '</div><div style="font:10px Arial,sans-serif;color:#555;border-top:1px solid #9AA59E;margin-top:8px;padding-top:5px">Elaboração: RZ Consultoria em Alimentos &nbsp;|&nbsp; @rzconsultoriaemalimentos</div>';
  pg.innerHTML = h; return pg;
}
function renderX(it) {
  const { d, c } = xCfg(it.key);
  $('ctl').innerHTML = '<span class="ed">✎ Campos em amarelo são EDITÁVEIS: clique e digite. No PDF eles saem sem a cor.</span>' + (d.mensal ? '<span class="lab">Equipamentos (colunas):</span><button class="mini" data-xadd="1" type="button">+ equipamento</button><button class="mini out" data-xdel="1" type="button">− equipamento (' + c.n + ')</button><button class="mini out" data-xrst="1" type="button">Restaurar título e equipamentos</button>' : d.fixo ? '<span class="note">Tamanho fixo: 31 dias. Toque nos nomes amarelos das refeições para trocar (ex.: apague a ceia se não servir).</span>' :
    '<span class="lab">Linhas:</span><button class="mini" data-xadd="1" type="button">+ linha</button><button class="mini out" data-xdel="1" type="button">− linha (' + c.n + ')</button><button class="mini out" data-xrst="1" type="button">Restaurar título e colunas</button>');
  const f = $('folha'); f.innerHTML = ''; const wrap = document.createElement('div'); f.appendChild(wrap); wrap.appendChild(paginaX(it.key, false)); ajustarEscala();
}
function ctlX(e) {
  const it = flat.s[cur.s]; const { d, c } = xCfg(it.key); const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.xadd) { if (c.n < d.max) c.n++; } else if (b.dataset.xdel) { if (c.n > d.min) c.n--; } else if (b.dataset.xrst) { delete c.t; delete c.h; delete c.e; if (d.mensal) c.n = d.n; } else return;
  salvarLinhas(); renderX(it);
}
function inputX(t) {
  const x = t.dataset && t.dataset.x; if (!x) return false; const it = flat.s[cur.s]; const { d, c } = xCfg(it.key); const v = t.value.slice(0, 60);
  if (x === 't') c.t = v;
  else if (x === 'en' || x === 'ep') { if (!c.e) { c.e = []; for (let i = 0; i < d.max; i++) c.e[i] = { n: (d.sug[i] || ['', ''])[0], p: (d.sug[i] || ['', ''])[1] }; } c.e[+t.dataset.i][x === 'en' ? 'n' : 'p'] = v; }
  else if (x === 'h') { const base = it.key === 'x-amostras' ? ['Café da manhã', 'Almoço', 'Jantar', 'Ceia'] : d.cols.map(z => z[0]); c.h = c.h || base.slice(); c.h[+t.dataset.i] = v; }
  else if (x === 'd') { if (!c.d) { c.d = []; for (let r = 0; r < c.n; r++) c.d[r] = (d.sug[r] || []).slice(); } c.d[+t.dataset.r] = c.d[+t.dataset.r] || []; c.d[+t.dataset.r][+t.dataset.c] = v; }
  salvarLinhas(); return true;
}

/* ---------- admin ---------- */
async function carregarAdmin() {
  const box = $('adm');
  try {
    const r = await fetch('/api/admin', { cache: 'no-store' });
    if (r.status === 503) { box.textContent = 'O banco de dados ainda não está conectado.'; return; }
    const d = await r.json();
    if (!d.clientes.length) { box.textContent = 'Nenhum cliente cadastrado ainda.'; return; }
    box.innerHTML = '<table class="adm"><tr><th>Cliente</th><th>Usuário</th><th>Marca</th><th>Trocas</th><th>Validade</th><th></th></tr>' + d.clientes.map(c =>
      '<tr><td>' + esc(c.cliente) + '</td><td>' + esc(c.usuario) + '</td><td>' + (c.definido ? esc(c.nome) : '<i>ainda não definiu</i>') + '</td><td>' + c.usadas + ' de ' + c.limite + '</td><td>' + esc(c.ate || '—') +
      '</td><td><button class="mini" data-lib="' + esc(c.usuario) + '">Liberar +1 troca</button> <button class="mini out" data-zer="' + esc(c.usuario) + '">Zerar</button></td></tr>').join('') + '</table>';
  } catch (_) { box.textContent = 'Não foi possível carregar.'; }
}
$('adm').addEventListener('click', async e => {
  const l = e.target.closest('[data-lib]'), z = e.target.closest('[data-zer]'); if (!l && !z) return;
  await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: (l || z).dataset.lib || (l || z).dataset.zer, acao: l ? 'liberar' : 'zerar' }) });
  carregarAdmin();
});

/* ---------- navegação ---------- */
const VISTAS = ['inicio', 'marca', 'placas', 'planilhas', 'admin'];
let D = null;
function view() { const h = location.hash.slice(1); return VISTAS.includes(h) && (h !== 'admin' || eu.tipo === 'equipe') ? h : 'inicio'; }
function route() {
  const v = view(); VISTAS.forEach(n => $('v-' + n).hidden = n !== v);
  document.querySelectorAll('nav a').forEach(x => { if (x.dataset.v === v) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  if (v === 'planilhas') ajustarEscala(); if (v === 'admin') carregarAdmin(); if (v === 'placas') desenharPlacaVista(); window.scrollTo(0, 0);
}
async function iniciar(d) {
  eu = d; $('entrada').hidden = true; $('app').hidden = false; $('ola').textContent = 'Olá, ' + d.nome; $('navadm').hidden = d.tipo !== 'equipe';
  if (pronto) { route(); return; }
  pronto = true;
  await carregarMarca(); aplicarMarcaUI();
  const fan = [7, 14, 26, 15, 20];
  $('fan').innerHTML = fan.map((i, j) => { const x = [2, 20, 38, 56, 30][j], y = [40, 10, 0, 30, 120][j], r = [-8, -3, 2, 7, -1][j];
    return '<img src="' + A('placas/p' + pad(flat.p[i].n) + '.jpg') + '" alt="' + esc(flat.p[i].t) + '" data-i="' + i + '" style="left:' + x + '%;top:' + y + 'px;transform:rotate(' + r + 'deg);z-index:' + j + '">'; }).join('');
  ['p', 's'].forEach(k => $('q' + k).addEventListener('input', () => list(k)));
  route(); show('p', 1); list('s');
  try { D = await (await fetch(A('planilhas.json'))).json(); } catch (_) {}
  renderS();
  if (document.fonts) document.fonts.ready.then(() => { if (view() === 'placas') desenharPlacaVista(); });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-i]'); if (a) { e.preventDefault(); show(a.dataset.k, +a.dataset.i, true); return; }
  const b = e.target.closest('button[data-d]'); if (b) { show(b.dataset.k, cur[b.dataset.k] + +b.dataset.d); return; }
  const c = e.target.closest('button[data-c]'); if (c) { $(c.dataset.c).classList.remove('open'); return; }
  const f = e.target.closest('.fan img'); if (f) { location.hash = 'placas'; show('p', +f.dataset.i, true); }
});
document.addEventListener('keydown', e => {
  if ($('app').hidden || !['placas', 'planilhas'].includes(view()) || ['INPUT'].includes(e.target.tagName)) return; const k = view() === 'placas' ? 'p' : 's';
  if (e.key === 'ArrowRight') show(k, cur[k] + 1); if (e.key === 'ArrowLeft') show(k, cur[k] - 1); if (e.key === 'Escape') $('v' + k).classList.remove('open');
});
window.addEventListener('hashchange', () => { if (!$('app').hidden) route(); });
$('dp').addEventListener('click', () => baixarPlaca().catch(() => alert('Não consegui montar o PDF. Tente de novo.')));
$('pall').addEventListener('click', () => baixarTodas().catch(() => { $('pall').disabled = false; alert('Não consegui montar o PDF. Tente de novo.'); }));
$('ds').addEventListener('click', () => baixarPlanilha());
$('form').addEventListener('submit', async e => {
  e.preventDefault(); $('erro').textContent = ''; $('bt').disabled = true; $('bt').textContent = 'Entrando…';
  try {
    const r = await fetch('/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: $('u').value, senha: $('s').value }) });
    const d = await r.json();
    if (!r.ok) $('erro').textContent = d.erro || 'Não foi possível entrar.'; else await iniciar(d);
  } catch (_) { $('erro').textContent = 'Sem conexão. Tente de novo.'; }
  $('bt').disabled = false; $('bt').textContent = 'Entrar';
});
$('primeiro').addEventListener('click', () => { $('form').hidden = true; $('form2').hidden = false; });
$('volta').addEventListener('click', () => { $('form2').hidden = true; $('form').hidden = false; });
$('form2').addEventListener('submit', async e => {
  e.preventDefault(); $('erro2').textContent = ''; $('bt2').disabled = true; $('bt2').textContent = 'Criando…';
  try {
    const r = await fetch('/api/ativar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('e2').value, codigo: $('c2').value, senha: $('s2').value }) });
    const d = await r.json();
    if (!r.ok) $('erro2').textContent = d.erro || 'Não foi possível ativar.'; else await iniciar(d);
  } catch (_) { $('erro2').textContent = 'Sem conexão. Tente de novo.'; }
  $('bt2').disabled = false; $('bt2').textContent = 'Criar senha e entrar';
});
$('sair').addEventListener('click', async () => { try { await fetch('/api/sair', { method: 'POST' }); } catch (_) {} location.hash = ''; location.reload(); });
(async () => {
  try { const r = await fetch('/api/sessao', { cache: 'no-store' }); if (r.ok) { await iniciar(await r.json()); return; } } catch (_) {}
  $('entrada').hidden = false;
})();
})();
