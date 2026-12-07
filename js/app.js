"use strict";
/* Croqui de Eventos: o app carrega os dados (dados/catalogo.json e dados/temas.json)
   e só então inicia. Precisa ser aberto por um endereço http(s), como o GitHub Pages. */
const $ = s => document.querySelector(s);
(async function iniciarApp(){
let CAT, TEMAS;
try {
  const [c, t] = await Promise.all([fetch("dados/catalogo.json").then(r => r.json()), fetch("dados/temas.json").then(r => r.json())]);
  CAT = c; TEMAS = t.temas;
} catch (e) {
  document.getElementById("corpo").innerHTML = `<div style="padding:32px;max-width:640px;line-height:1.6"><h2 style="margin-top:0">Não foi possível carregar os dados do app</h2><p>Abra o app pelo endereço do site (por exemplo, o link do GitHub Pages). Se você abriu o arquivo <b>index.html</b> direto do computador, o navegador bloqueia a leitura dos arquivos de dados. Veja a seção “Testar no computador” do README.</p></div>`;
  return;
}

/* ============================================================
   Croqui de Eventos: protótipo
   Tudo em um arquivo: catálogo (JSON acima), editor de planta (SVG),
   mapa (Leaflet + satélite Esri) e exportação (canvas + jsPDF).
   ============================================================ */

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const CATMAP = Object.fromEntries(CAT.itens.map(c => [c.tipo, c]));
const CHAVE = "croqui-eventos-v1";
const uid = () => Math.random().toString(36).slice(2, 9);
const r2 = v => Math.round(v * 100) / 100;

/* ---------- Cores do padrão (iguais ao croqui de referência) ---------- */
const P = { texto:"#1B3A5C", ponto:"#4472C4", navy:"#1B3A5C", blue:"#2F6DB5", lb:"#E6EEF6", sand:"#F3E3C3", orange:"#E07B1A", band:"#D6DFE6", badge:"#3F6FB5",
  titulo:"#1F5A96", tituloEsc:"#10284A", laranjaTit:"#E07B1A" };

/* ---------- Temas das pranchas (padrão + grupos). Cores tiradas das logos. ---------- */

const temaAtual = () => TEMAS.find(t => t.id === S.prancha.tema) || TEMAS[0];
function aplicarTema(){ const t = temaAtual(); Object.assign(P, { band:t.band, titulo:t.titulo, tituloEsc:t.tituloEsc, laranjaTit:t.destaque, badge:t.badge, texto:t.texto, ponto:t.ponto }); }
function logoPrancha(){ const t = temaAtual(); if (t.logo && S.prancha.logoTema !== false) return t.logo; return S.evento.logo; }
function escurecer(hex, k = 0.72){ const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v*k).toString(16).padStart(2, "0"); return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); }

/* ---------- Ícones vistos de cima, desenhados em uma caixa 100x100 ---------- */
const NS = 'vector-effect="non-scaling-stroke"';
const ICONES = {
  gazebo: () => `<rect width="100" height="100" fill="${P.lb}" stroke="${P.navy}" stroke-width="1.6" stroke-dasharray="7 5" ${NS}/>
    <rect x="-2" y="-2" width="4" height="4" fill="${P.navy}"/><rect x="98" y="-2" width="4" height="4" fill="${P.navy}"/>
    <rect x="-2" y="98" width="4" height="4" fill="${P.navy}"/><rect x="98" y="98" width="4" height="4" fill="${P.navy}"/>`,
  tenda: () => `<rect width="100" height="100" fill="#FFFFFF" stroke="${P.navy}" stroke-width="1.6" ${NS}/>
    <path d="M0 0L100 100M100 0L0 100" stroke="#9AAABB" stroke-width="1" ${NS}/><rect x="44" y="44" width="12" height="12" fill="#DCE4EC" stroke="${P.navy}" stroke-width="1" ${NS}/>`,
  barraca: () => `<rect width="100" height="100" fill="#FFFFFF"/>${[0,40,80].map(x=>`<rect x="${x}" width="20" height="100" fill="#E36A4B"/>`).join("")}
    <rect width="100" height="100" fill="none" stroke="${P.navy}" stroke-width="1.6" ${NS}/>`,
  palco: () => `<rect width="100" height="100" fill="#4A5561" stroke="${P.navy}" stroke-width="1.6" ${NS}/>
    ${[14,28,42,56,70].map(y=>`<path d="M0 ${y}H100" stroke="#5F6B78" stroke-width="1" ${NS}/>`).join("")}<rect y="84" width="100" height="16" fill="#2E3740"/>`,
  ombrelone: () => `<circle cx="50" cy="50" r="49" fill="#F3F5F7" stroke="#A9B2BB" stroke-width="1.2" ${NS}/>
    ${Array.from({length:10},(_,i)=>{const a=i*Math.PI/5;return `<path d="M50 50L${50+49*Math.cos(a)} ${50+49*Math.sin(a)}" stroke="#CDD4DB" stroke-width="1" ${NS}/>`}).join("")}<circle cx="50" cy="50" r="3" fill="#A9B2BB"/>`,
  area: () => `<rect width="100" height="100" fill="rgba(47,109,181,.07)" stroke="${P.blue}" stroke-width="1.6" stroke-dasharray="9 6" ${NS}/>`,
  mesa: () => `<rect width="100" height="100" fill="${P.sand}" stroke="${P.navy}" stroke-width="1.6" ${NS}/>`,
  mesaRedonda: () => `<ellipse cx="50" cy="50" rx="49" ry="49" fill="${P.sand}" stroke="${P.navy}" stroke-width="1.6" ${NS}/>`,
  mesa4: () => {
    const c = (x,y,w,h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#C9D3DD" stroke="${P.navy}" stroke-width="1" ${NS}/>`;
    return c(35,2,30,18)+c(35,80,30,18)+c(2,35,18,30)+c(80,35,18,30)+`<rect x="24" y="24" width="52" height="52" fill="${P.sand}" stroke="${P.navy}" stroke-width="1.6" ${NS}/>`;
  },
  cadeira: () => `<rect x="8" y="22" width="84" height="74" rx="6" fill="#C9D3DD" stroke="${P.navy}" stroke-width="1.2" ${NS}/><rect x="8" y="4" width="84" height="18" rx="4" fill="#8FA2B6" stroke="${P.navy}" stroke-width="1.2" ${NS}/>`,
  balcao: () => `<rect width="100" height="100" fill="${P.sand}" stroke="${P.navy}" stroke-width="1.6" ${NS}/><path d="M0 70H100" stroke="${P.navy}" stroke-width="1" ${NS}/>`,
  caixaSom: () => `<rect width="100" height="100" rx="6" fill="#2B2F36"/><circle cx="50" cy="50" r="30" fill="#4A4F57" stroke="#888" stroke-width="1" ${NS}/><circle cx="50" cy="50" r="10" fill="#22252A"/>`,
  banheiro: () => `<rect width="100" height="100" fill="${P.blue}" stroke="${P.navy}" stroke-width="1.6" ${NS}/><rect x="9" y="9" width="82" height="82" fill="#5B8FD0"/>
    <text x="50" y="61" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="30" fill="#fff">WC</text>`,
  banheiroPNE: () => `<rect width="100" height="100" fill="${P.blue}" stroke="${P.navy}" stroke-width="1.6" ${NS}/><rect x="9" y="9" width="82" height="82" fill="#5B8FD0"/>
    <text x="50" y="59" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="24" fill="#fff">PNE</text>`,
  pia: () => `<rect width="100" height="100" fill="#FFFFFF" stroke="${P.navy}" stroke-width="1.6" ${NS}/><ellipse cx="50" cy="55" rx="30" ry="28" fill="#DDE8F2" stroke="#7D93AA" stroke-width="1" ${NS}/><circle cx="50" cy="14" r="5" fill="#7D93AA"/>`,
  lixeira: () => `<ellipse cx="50" cy="50" rx="48" ry="48" fill="#4E7A35" stroke="#2C4A1D" stroke-width="1.2" ${NS}/><ellipse cx="50" cy="50" rx="32" ry="32" fill="#6C9A4E"/>`,
  gerador: () => `<rect width="100" height="100" rx="4" fill="#F2C230" stroke="#6B5300" stroke-width="1.4" ${NS}/>${[20,32,44,56].map(x=>`<path d="M${x} 18V82" stroke="#8A6D00" stroke-width="1" ${NS}/>`).join("")}<rect x="66" y="22" width="22" height="56" fill="#3A3A3A"/>`,
  quadroEnergia: () => `<rect width="100" height="100" fill="#E9ECEF" stroke="${P.navy}" stroke-width="1.4" ${NS}/><path d="M56 6L30 56H48L40 94L72 40H54Z" fill="${P.orange}"/>`,
  extintor: () => `<ellipse cx="50" cy="50" rx="46" ry="46" fill="#D62F2F" stroke="#7A1010" stroke-width="1.2" ${NS}/><rect x="40" y="0" width="20" height="18" fill="#3A3A3A"/>`,
  ambulancia: () => `<rect x="1" y="3" width="99" height="94" rx="8" fill="#FFFFFF" stroke="#1E56A8" stroke-width="3" ${NS}/>
    ${[22,36,50,64,78].map(y=>`<path d="M6 ${y}H70" stroke="#C5CDD6" stroke-width="1.2" ${NS}/>`).join("")}
    <rect x="72" y="16" width="5" height="18" fill="#B23A3A"/><rect x="72" y="41" width="5" height="18" fill="#3F5FB0"/><rect x="72" y="66" width="5" height="18" fill="#B23A3A"/>
    <path d="M80 8Q93 10 96 22V78Q93 90 80 92Z" fill="#D7DEE6" stroke="#8C98A5" stroke-width="1" ${NS}/><path d="M86 30V70" stroke="#1E56A8" stroke-width="2" ${NS}/>`,
  foodtruck: () => `<rect x="1" y="4" width="78" height="92" rx="4" fill="#FFFFFF" stroke="${P.navy}" stroke-width="1.6" ${NS}/><rect x="14" y="84" width="54" height="10" fill="${P.orange}"/>
    <path d="M79 8H90Q99 10 99 24V76Q99 90 90 92H79Z" fill="${P.orange}" stroke="${P.navy}" stroke-width="1.4" ${NS}/><rect x="84" y="22" width="8" height="56" rx="2" fill="#9EC3E6"/>`,
  carro: () => `<rect x="2" y="6" width="96" height="88" rx="20" fill="#8FA3B8" stroke="${P.navy}" stroke-width="1.4" ${NS}/><rect x="62" y="16" width="16" height="68" rx="5" fill="#4E6278"/><rect x="14" y="20" width="12" height="60" rx="5" fill="#4E6278"/>`,
  pessoa: (cor="#E3683C") => `<ellipse cx="50" cy="56" rx="44" ry="28" fill="${cor}"/><circle cx="50" cy="48" r="20" fill="#2A2A2A"/>`,
  seguranca: () => ICONES.pessoa("#26324A") + `<rect x="42" y="72" width="16" height="6" fill="#F2C230"/>`,
  publico: () => [[22,30],[60,24],[42,68],[80,66]].map(([x,y])=>`<ellipse cx="${x}" cy="${y+5}" rx="15" ry="10" fill="#7E8FA3"/><circle cx="${x}" cy="${y+2}" r="7" fill="#3A3A3A"/>`).join(""),
  banner: () => `<rect x="4" y="34" width="92" height="32" fill="#FFFFFF" stroke="#4E5864" stroke-width="1.4" ${NS}/><rect x="0" y="0" width="8" height="100" fill="#FFFFFF" stroke="#4E5864" stroke-width="1.4" ${NS}/><rect x="92" y="0" width="8" height="100" fill="#FFFFFF" stroke="#4E5864" stroke-width="1.4" ${NS}/>`,
  totem: () => `<rect x="0" y="10" width="100" height="56" fill="#FFFFFF" stroke="#4E5864" stroke-width="1.4" ${NS}/><path d="M12 66V100M88 66V100" stroke="#4E5864" stroke-width="2" ${NS}/>`,
  grade: () => `<rect x="0" y="35" width="100" height="30" fill="#AAB4BF" stroke="#4E5864" stroke-width="1" ${NS}/>${[0,25,50,75].map(x=>`<path d="M${x+12.5} 35V65" stroke="#4E5864" stroke-width="1" ${NS}/>`).join("")}`,
  cone: () => `<ellipse cx="50" cy="50" rx="48" ry="48" fill="${P.orange}"/><ellipse cx="50" cy="50" rx="30" ry="30" fill="#fff"/><ellipse cx="50" cy="50" rx="14" ry="14" fill="${P.orange}"/>`,
  seta: () => `<path d="M0 32H62V4L100 50L62 96V68H0Z" fill="${P.orange}" stroke="#9A4B0C" stroke-width="1" ${NS}/>`,
  arvore: () => `<ellipse cx="50" cy="50" rx="48" ry="48" fill="#6FA35A" fill-opacity=".8" stroke="#3E6B2E" stroke-width="1" ${NS}/><ellipse cx="36" cy="40" rx="18" ry="18" fill="#82B56C"/><ellipse cx="62" cy="58" rx="20" ry="20" fill="#5E9149"/>`,
  via: () => `<rect width="100" height="100" fill="#D9DCDF" stroke="#9AA2AA" stroke-width="1" ${NS}/>`,
  texto: () => ``
};

/* ---------- Trânsito: bloqueio e vagas. Desenhados em metros e convertidos para a caixa 100x100. ---------- */
function carroSVG(cx, cy, ang, W, H, frente){
  // carro de 4,3 m x 1,8 m, centro (cx, cy) em metros, ângulo em graus; frente = 1 aponta no sentido do ângulo
  const kx = 100/W, ky = 100/H, a = rad(ang), ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  const pt = (l, t) => `${((cx + ux*l*frente + vx*t)*kx).toFixed(2)},${((cy + uy*l*frente + vy*t)*ky).toFixed(2)}`;
  const quad = (l0, l1, t) => [pt(l0,-t), pt(l1,-t), pt(l1,t), pt(l0,t)].join(" ");
  return `<polygon points="${quad(-2.15, 2.15, 0.9)}" fill="#8FA3B8" stroke="${P.navy}" stroke-width="1.2" ${NS}/>
    <polygon points="${quad(0.55, 1.25, 0.75)}" fill="#4E6278"/><polygon points="${quad(-1.75, -1.3, 0.72)}" fill="#4E6278"/>
    <polygon points="${[pt(1.55,-0.15), pt(2.05,0), pt(1.55,0.15)].join(" ")}" fill="#FFFFFF"/>`;
}
function vagaParalela(frente){
  return `<rect width="100" height="100" fill="#D5D9DE" stroke="#5E6A76" stroke-width="1.2" ${NS}/>
    <path d="M0 0H100M0 0V100M100 0V100" stroke="#FFFFFF" stroke-width="3" ${NS}/>` + carroSVG(2.75, 1.25, 0, 5.5, 2.5, frente);
}
function vagaObliqua(dir){
  // paralelogramo apoiado no meio-fio (lado de cima); dir = 1 inclina para a direita (sentido →), -1 para a esquerda
  const W = 8, H = 4.5, X = x => (dir > 0 ? x : W - x) * 100 / W, Y = y => y * 100 / H;
  const pts = [[0,H],[3.5,H],[8,0],[4.5,0]].map(([x,y]) => `${X(x)},${Y(y)}`).join(" ");
  const ang = dir > 0 ? -45 : -135;
  return `<polygon points="${pts}" fill="#D5D9DE" stroke="#5E6A76" stroke-width="1.2" ${NS}/>
    <path d="M${X(0)} ${Y(H)}L${X(4.5)} ${Y(0)}M${X(3.5)} ${Y(H)}L${X(8)} ${Y(0)}" stroke="#FFFFFF" stroke-width="3" ${NS}/>` + carroSVG(4, 2.25, ang, W, H, 1);
}
Object.assign(ICONES, {
  bloqueio: () => `<rect width="100" height="100" fill="#FFFFFF" stroke="#7A1010" stroke-width="1.4" ${NS}/>`
    + [0,20,40,60,80].map(x => `<polygon points="${x},0 ${x+10},0 ${x+5},100 ${x-5},100" fill="#D62F2F"/>`).join("")
    + `<polygon points="100,0 100,100 95,100" fill="#D62F2F"/><rect width="100" height="100" fill="none" stroke="#7A1010" stroke-width="1.4" ${NS}/>`,
  vagaParD: () => vagaParalela(1),
  vagaParE: () => vagaParalela(-1),
  vagaOblD: () => vagaObliqua(1),
  vagaOblE: () => vagaObliqua(-1)
});

/* Elemento novo no catálogo sem desenho próprio: usa um retângulo genérico. */
function iconeDe(tipo){ const f = ICONES[tipo]; return f ? f() : `<rect width="100" height="100" fill="#EEF2F6" stroke="${P.navy}" stroke-width="1.6" ${NS}/><path d="M0 0L100 100M100 0L0 100" stroke="#C3CDD8" stroke-width="1" ${NS}/>`; }

/* ---------- Estado ---------- */
function exemplo(){
  return {
    versao:1,
    evento:{ titulo:"Evento no Parque Germânia", local:"Parque Germânia", lat:-30.023825, lng:-51.157885, logo:null },
    mapa:{ rotacao:0, rotulos:true },
    prancha:{ t1:"", t2:"Local do evento", t3:"Local do evento – Disposição dos materiais", inc:[true,true,true], tema:"padrao", logoTema:true, zoomGeral:17, zoomDetalhe:null, legendaTitulo:"Descrição de materiais" },
    opcoes:{ agrupar:true, encaixar:true },
    itens:[
      novoItem("gazebo", 0, 0, {medidas:true}),
      novoItem("mesa", -0.7, -1), novoItem("mesa", -0.7, 0), novoItem("mesa", -0.7, 1)
    ]
  };
}
function novoItem(tipo, x, y, extra={}){
  const c = CATMAP[tipo];
  return Object.assign({ id:uid(), tipo, x, y, w:c.w, h:c.h, rot:0, nome:c.nome, descricao:"", badge:"auto", badgePos:"abaixo",
    medidas:!!c.medidas, mostrarNome:!!c.nomeNoDesenho, texto: tipo==="texto" ? "Entrada do público" : "", tam:16 }, extra);
}
function carregar(){
  try { const s = localStorage.getItem(CHAVE); if (s) { const o = JSON.parse(s); if (o && o.itens) return normalizar(o); } } catch(e){}
  return exemplo();
}
function normalizar(o){
  const b = exemplo();
  o.evento = Object.assign(b.evento, o.evento||{}); o.mapa = Object.assign(b.mapa, o.mapa||{});
  o.prancha = Object.assign(b.prancha, o.prancha||{}); o.opcoes = Object.assign(b.opcoes, o.opcoes||{});
  o.itens = (o.itens||[]).filter(i => CATMAP[i.tipo]).map(i => Object.assign(novoItem(i.tipo,0,0), i));
  return o;
}
let S = carregar();
let sel = null;            // id do item quando há exatamente um selecionado
let selSet = new Set();    // todos os itens selecionados
let modoCaixa = false;     // botão "Selecionar vários": arrastar no vazio desenha uma caixa de seleção
let caixa = null;          // caixa de seleção em andamento (metros)
let area_transf = [];      // itens copiados (Ctrl+C)
let colagens = 0;
function selecionar(ids){ selSet = new Set(ids.filter(Boolean)); sel = selSet.size === 1 ? [...selSet][0] : null; }
const selItens = () => S.itens.filter(i => selSet.has(i.id));
let aba = "planta";
const hist = []; let histFut = [];
function marcar(){ hist.push(JSON.stringify(S)); if (hist.length > 80) hist.shift(); histFut = []; }
function desfazer(){ if (!hist.length) return toast("Nada para desfazer"); histFut.push(JSON.stringify(S)); S = JSON.parse(hist.pop()); selecionar([...selSet].filter(id => S.itens.some(i => i.id === id))); tudo(); }
function refazer(){ if (!histFut.length) return; hist.push(JSON.stringify(S)); S = JSON.parse(histFut.pop()); tudo(); }
let tSalvar;
function salvarLocal(){ clearTimeout(tSalvar); tSalvar = setTimeout(()=>{ try{ localStorage.setItem(CHAVE, JSON.stringify(S)); }catch(e){} }, 300); }

/* ---------- Formatação ---------- */
const fmtM = v => r2(v).toFixed(2).replace(".", ",");
const fmtCurto = v => { const x = r2(v); return Number.isInteger(x) ? String(x) : String(x).replace(".", ","); };
const n2 = n => String(n).padStart(2, "0");
const EXT = {2:["dois","duas"],3:"três",4:"quatro",5:"cinco",6:"seis",7:"sete",8:"oito",9:"nove",10:"dez"};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function numExt(k, g){ const e = EXT[k]; if (!e) return String(k); return Array.isArray(e) ? e[g==="f"?1:0] : e; }

/* ---------- Legenda ---------- */
function legenda(){
  const grupos = [], porChave = new Map(), num = {};
  for (const it of S.itens){
    const c = CATMAP[it.tipo]; if (c.legenda === false) continue;
    const chave = S.opcoes.agrupar ? [it.tipo, r2(it.w), r2(it.h), it.nome, it.descricao||""].join("|") : it.id;
    let g = porChave.get(chave);
    if (!g){ g = { n:grupos.length+1, itens:[] }; porChave.set(chave, g); grupos.push(g); }
    g.itens.push(it); num[it.id] = g;
  }
  grupos.forEach(g => g.texto = textoLegenda(g));
  return { grupos, num };
}
function textoLegenda(g){
  const it = g.itens[0], c = CATMAP[it.tipo], k = g.itens.length;
  if (it.descricao && it.descricao.trim()) return it.descricao.trim();
  let base;
  if (k > 1) base = it.nome === c.nome ? `${cap(numExt(k, c.genero))} ${c.plural}` : `${it.nome} (${k} unidades)`;
  else base = it.nome;
  if (c.semMedida) return base;
  if (c.forma === "circ") return `${base} de ${fmtCurto(it.w)} m de diâmetro`;
  return `${base} de ${fmtCurto(it.w)} m x ${fmtCurto(it.h)} m`;
}
function mostraBadge(it, L){
  const g = L.num[it.id]; if (!g) return false;
  if (it.badge === "on") return true; if (it.badge === "off") return false;
  return g.itens[0] === it;
}

/* ---------- Geometria ---------- */
const rad = d => d * Math.PI / 180;
function rotPt(x, y, deg){ const a = rad(deg), c = Math.cos(a), s = Math.sin(a); return [x*c - y*s, x*s + y*c]; }
function cantos(it, rotExtra=0){
  const a = it.rot + rotExtra;
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy]) => { const [dx,dy] = rotPt(sx*it.w/2, sy*it.h/2, a); return [dx, dy]; });
}
function bboxPlanta(rot=0, itens=S.itens){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for (const it of itens){
    const [cx, cy] = rotPt(it.x, it.y, rot);
    for (const [dx,dy] of cantos(it, rot)){ x0=Math.min(x0,cx+dx); x1=Math.max(x1,cx+dx); y0=Math.min(y0,cy+dy); y1=Math.max(y1,cy+dy); }
  }
  if (!isFinite(x0)) return { x0:-5, y0:-5, x1:5, y1:5 };
  return { x0, y0, x1, y1 };
}

/* ---------- Desenho da planta em SVG (usado no editor, no mapa e na exportação) ----------
   o = { W, H, s (px por metro), rot (graus), tx, ty (px da origem), grade, cotas, badges, sel, u (escala de interface), fundo } */
function planSVG(o){
  const u = o.u || 1, s = o.s, rot = o.rot || 0;
  const scr = (x, y) => { const [a, b] = rotPt(x, y, rot); return [o.tx + a*s, o.ty + b*s]; };
  const L = legenda();
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${o.W}" height="${o.H}" viewBox="0 0 ${o.W} ${o.H}">`;
  if (o.fundo) out += `<rect width="${o.W}" height="${o.H}" fill="${o.fundo}"/>`;
  if (o.grade) out += gradeSVG(o);
  if (o.origem){ const [ox,oy] = scr(0,0); out += `<path d="M${ox-7} ${oy}H${ox+7}M${ox} ${oy-7}V${oy+7}" stroke="#9AAABB" stroke-width="1"/>`; }
  // itens
  for (const it of S.itens){
    const [px, py] = scr(it.x, it.y);
    if (it.tipo === "texto"){
      out += `<text data-id="${it.id}" x="${px}" y="${py}" transform="rotate(${it.rot+rot} ${px} ${py})" text-anchor="middle" dominant-baseline="middle"
        font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${(it.tam||16)*u}" fill="${P.texto}" stroke="#fff" stroke-width="${3*u}" paint-order="stroke">${esc(it.texto)}</text>`;
      continue;
    }
    const hw = Math.max(it.w, 12/s), hh = Math.max(it.h, 12/s);
    out += `<g data-id="${it.id}" transform="translate(${px} ${py}) rotate(${it.rot+rot}) scale(${s})">`
      + `<rect x="${-hw/2}" y="${-hh/2}" width="${hw}" height="${hh}" fill="transparent"/>`
      + `<svg x="${-it.w/2}" y="${-it.h/2}" width="${it.w}" height="${it.h}" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">${iconeDe(it.tipo)}</svg></g>`;
    if (it.mostrarNome){
      out += `<text x="${px}" y="${py}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${12*u}" fill="${it.tipo==="palco"?"#fff":P.navy}" pointer-events="none">${esc(it.nome)}</text>`;
    }
  }
  // cotas
  if (o.cotas) for (const it of S.itens) if (it.medidas && it.tipo !== "texto") out += cotasSVG(it, scr, rot, s, u);
  // números
  if (o.badges) for (const it of S.itens){
    if (!mostraBadge(it, L)) continue;
    const g = L.num[it.id];
    const caixa = (it.badge === "auto" && g.itens.length > 1) ? g.itens.map(i => aabbTela(i, scr, rot, _sAtual)).reduce((a, b) => ({ x0:Math.min(a.x0,b.x0), x1:Math.max(a.x1,b.x1), y0:Math.min(a.y0,b.y0), y1:Math.max(a.y1,b.y1) })) : null;
    const [bx, by] = posBadge(it, scr, rot, u, caixa);
    const r = 13*u;
    out += `<g pointer-events="none"><circle cx="${bx}" cy="${by+1.5*u}" r="${r+1}" fill="rgba(0,0,0,.22)"/><circle cx="${bx}" cy="${by}" r="${r}" fill="${P.badge}" stroke="#fff" stroke-width="${2*u}"/>
      <text x="${bx}" y="${by+0.5*u}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${12.5*u}" fill="#fff">${n2(g.n)}</text></g>`;
  }
  // seleção
  if (o.sel){ const it = S.itens.find(i => i.id === o.sel); if (it) out += selecaoSVG(it, scr, rot, s); }
  if (o.multi && o.multi.length){
    const its = S.itens.filter(i => o.multi.includes(i.id));
    for (const it of its){
      if (it.tipo === "texto"){ const b = aabbTela(it, scr, rot, s); out += `<rect x="${b.x0-4}" y="${b.y0-4}" width="${b.x1-b.x0+8}" height="${b.y1-b.y0+8}" fill="rgba(47,109,181,.08)" stroke="${P.blue}" stroke-dasharray="4 3" pointer-events="none"/>`; continue; }
      const [px, py] = scr(it.x, it.y);
      out += `<polygon points="${cantos(it, rot).map(([dx,dy]) => `${px+dx*s},${py+dy*s}`).join(" ")}" fill="rgba(47,109,181,.10)" stroke="${P.blue}" stroke-width="1.5" stroke-dasharray="5 3" pointer-events="none"/>`;
    }
    const b = its.map(i => aabbTela(i, scr, rot, s)).reduce((a, c) => ({ x0:Math.min(a.x0,c.x0), x1:Math.max(a.x1,c.x1), y0:Math.min(a.y0,c.y0), y1:Math.max(a.y1,c.y1) }));
    out += `<rect x="${b.x0-8}" y="${b.y0-8}" width="${b.x1-b.x0+16}" height="${b.y1-b.y0+16}" fill="none" stroke="${P.blue}" stroke-width="1" pointer-events="none"/>`;
  }
  if (o.caixa){ const [ax, ay] = scr(o.caixa.x0, o.caixa.y0), [bx, by] = scr(o.caixa.x1, o.caixa.y1);
    out += `<rect x="${Math.min(ax,bx)}" y="${Math.min(ay,by)}" width="${Math.abs(bx-ax)}" height="${Math.abs(by-ay)}" fill="rgba(47,109,181,.10)" stroke="${P.blue}" stroke-width="1" stroke-dasharray="4 3" pointer-events="none"/>`; }
  return out + `</svg>`;
}
function aabbTela(it, scr, rot, s){
  if (it.tipo === "texto"){ const [px,py] = scr(it.x,it.y); const w = (it.texto||"").length*(it.tam||16)*0.3; return { x0:px-w, x1:px+w, y0:py-(it.tam||16)*0.6, y1:py+(it.tam||16)*0.6 }; }
  const [px, py] = scr(it.x, it.y);
  const cs = cantos(it, rot).map(([dx,dy]) => [px + dx*s, py + dy*s]);
  return { x0:Math.min(...cs.map(c=>c[0])), x1:Math.max(...cs.map(c=>c[0])), y0:Math.min(...cs.map(c=>c[1])), y1:Math.max(...cs.map(c=>c[1])) };
}
let _sAtual = 1;
function posBadge(it, scr, rot, u, caixa){
  const b = caixa || aabbTela(it, scr, rot, _sAtual), r = 13*u, gap = 5*u;
  const cx = (b.x0+b.x1)/2, cy = (b.y0+b.y1)/2;
  switch (it.badgePos){
    case "acima": return [cx, b.y0 - r - gap];
    case "esquerda": return [b.x0 - r - gap, cy];
    case "direita": return [b.x1 + r + gap, cy];
    case "centro": return [cx, cy];
    default: return [cx, b.y1 + r + gap];
  }
}
function gradeSVG(o){
  const s = o.s; let passo = s >= 14 ? 1 : s >= 4 ? 5 : s >= 1 ? 10 : 50; const forte = passo * 5;
  const x0 = Math.floor((-o.tx)/s/passo)*passo, x1 = (o.W - o.tx)/s, y0 = Math.floor((-o.ty)/s/passo)*passo, y1 = (o.H - o.ty)/s;
  let fino = "", grosso = "";
  for (let x = x0; x <= x1; x += passo){ const p = (o.tx + x*s).toFixed(1); const d = `M${p} 0V${o.H}`; if (Math.abs(x % forte) < 1e-6) grosso += d; else fino += d; }
  for (let y = y0; y <= y1; y += passo){ const p = (o.ty + y*s).toFixed(1); const d = `M0 ${p}H${o.W}`; if (Math.abs(y % forte) < 1e-6) grosso += d; else fino += d; }
  return `<path d="${fino}" stroke="#E3E9EF" stroke-width="1"/><path d="${grosso}" stroke="#CBD5DF" stroke-width="1"/>`;
}
function cotasSVG(it, scr, rot, s, u){
  const a = it.rot + rot; const [px, py] = scr(it.x, it.y);
  const loc = (lx, ly) => { const [dx, dy] = rotPt(lx*s, ly*s, a); return [px+dx, py+dy]; };
  const off = 26*u; let out = "";
  const cota = (p1, p2, nx, ny, txt) => {
    const A = [p1[0]+nx*off, p1[1]+ny*off], B = [p2[0]+nx*off, p2[1]+ny*off];
    const e1 = [p1[0]+nx*(off+7*u), p1[1]+ny*(off+7*u)], e2 = [p2[0]+nx*(off+7*u), p2[1]+ny*(off+7*u)];
    const s1 = [p1[0]+nx*4*u, p1[1]+ny*4*u], s2 = [p2[0]+nx*4*u, p2[1]+ny*4*u];
    const dx = B[0]-A[0], dy = B[1]-A[1], len = Math.hypot(dx, dy) || 1, ux = dx/len, uy = dy/len, t = 6*u;
    const tick = P0 => `M${P0[0]-(ux+nx)*t*0.7} ${P0[1]-(uy+ny)*t*0.7}L${P0[0]+(ux+nx)*t*0.7} ${P0[1]+(uy+ny)*t*0.7}`;
    const lateral = Math.abs(nx) > Math.abs(ny);
    const mx = (A[0]+B[0])/2 + nx*(lateral ? 10 : 13)*u, my = (A[1]+B[1])/2 + ny*(lateral ? 10 : 13)*u;
    const anc = lateral ? (nx > 0 ? "start" : "end") : "middle";
    out += `<path d="M${s1[0]} ${s1[1]}L${e1[0]} ${e1[1]}M${s2[0]} ${s2[1]}L${e2[0]} ${e2[1]}M${A[0]} ${A[1]}L${B[0]} ${B[1]}${tick(A)}${tick(B)}" stroke="${P.texto}" stroke-width="${1.1*u}" fill="none"/>
      <text x="${mx}" y="${my}" text-anchor="${anc}" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-size="${13*u}" fill="${P.texto}" stroke="#fff" stroke-width="${3*u}" paint-order="stroke">${fmtM(txt)} m</text>`;
  };
  const [nxT, nyT] = rotPt(0, -1, a), [nxR, nyR] = rotPt(1, 0, a);
  cota(loc(-it.w/2, -it.h/2), loc(it.w/2, -it.h/2), nxT, nyT, it.w);
  if (CATMAP[it.tipo].forma !== "circ") cota(loc(it.w/2, -it.h/2), loc(it.w/2, it.h/2), nxR, nyR, it.h);
  return out;
}
function selecaoSVG(it, scr, rot, s){
  if (it.tipo === "texto"){ const b = aabbTela(it, scr, rot, s); return `<rect x="${b.x0-4}" y="${b.y0-4}" width="${b.x1-b.x0+8}" height="${b.y1-b.y0+8}" fill="none" stroke="${P.blue}" stroke-dasharray="4 3"/>`; }
  const a = it.rot + rot, [px, py] = scr(it.x, it.y);
  const pts = cantos(it, rot).map(([dx,dy]) => `${px+dx*s},${py+dy*s}`).join(" ");
  const [rx, ry] = rotPt(it.w/2*s, it.h/2*s, a);
  const [tx, ty] = rotPt(0, -it.h/2*s - 26, a), [tx0, ty0] = rotPt(0, -it.h/2*s, a);
  return `<polygon points="${pts}" fill="none" stroke="${P.blue}" stroke-width="1.5" stroke-dasharray="5 3"/>
    <path d="M${px+tx0} ${py+ty0}L${px+tx} ${py+ty}" stroke="${P.blue}" stroke-width="1.2"/>
    <circle data-h="rot" cx="${px+tx}" cy="${py+ty}" r="7" fill="#fff" stroke="${P.blue}" stroke-width="2" style="cursor:grab"/>
    <rect data-h="tam" x="${px+rx-6}" y="${py+ry-6}" width="12" height="12" fill="#fff" stroke="${P.blue}" stroke-width="2" style="cursor:nwse-resize"/>`;
}

/* ============================================================
   Editor da planta
   ============================================================ */
const svgEl = $("#planta");
let V = { cx:0, cy:0, s:60 };
function tamVista(){ const r = svgEl.getBoundingClientRect(); return { W: Math.max(50, r.width), H: Math.max(50, r.height) }; }
function desenharPlanta(){
  if (aba !== "planta") return;
  const { W, H } = tamVista();
  _sAtual = V.s;
  const tx = W/2 - V.cx*V.s, ty = H/2 - V.cy*V.s;
  svgEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const inner = planSVG({ W, H, s:V.s, rot:0, tx, ty, grade:true, cotas:true, badges:true, sel, multi: selSet.size > 1 ? [...selSet] : null, caixa, u:1, origem:true });
  svgEl.innerHTML = inner.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const passo = V.s >= 14 ? 1 : V.s >= 4 ? 5 : V.s >= 1 ? 10 : 50;
  $("#z-esc").textContent = `grade: ${passo} m`;
}
function telaParaM(ev){ const r = svgEl.getBoundingClientRect(); const { W, H } = tamVista(); return [ (ev.clientX - r.left - W/2)/V.s + V.cx, (ev.clientY - r.top - H/2)/V.s + V.cy ]; }
function ajustarVista(){
  const { W, H } = tamVista(); const b = bboxPlanta(0);
  const w = Math.max(b.x1-b.x0, 2), h = Math.max(b.y1-b.y0, 2);
  V.s = Math.min((W-160)/w, (H-160)/h, 140); V.s = Math.max(V.s, 0.5);
  V.cx = (b.x0+b.x1)/2; V.cy = (b.y0+b.y1)/2; desenharPlanta();
}
const enc = v => S.opcoes.encaixar ? Math.round(v*4)/4 : r2(v);
let arr = null;
svgEl.addEventListener("pointerdown", ev => {
  if (ev.button !== 0) return;
  const [mx, my] = telaParaM(ev);
  const h = ev.target.closest("[data-h]"), alvo = ev.target.closest("[data-id]");
  svgEl.setPointerCapture(ev.pointerId);
  if (h && sel){
    const it = S.itens.find(i => i.id === sel); marcar();
    if (h.dataset.h === "rot") arr = { modo:"rot", it };
    else { const [ax, ay] = rotPt(-it.w/2, -it.h/2, it.rot); arr = { modo:"tam", it, fx: it.x + ax, fy: it.y + ay }; }
  } else if (alvo){
    const id = alvo.dataset.id, somar = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    if (somar){
      const ids = new Set(selSet); if (ids.has(id)) ids.delete(id); else ids.add(id);
      selecionar([...ids]); renderProps();
      if (!selSet.has(id)) { arr = null; desenharPlanta(); return; }
    } else if (!selSet.has(id)) { selecionar([id]); renderProps(); }
    marcar();
    // o item clicado vem primeiro: é ele que encaixa na grade
    const its = selItens().sort((a, b) => (b.id === id) - (a.id === id));
    arr = { modo:"mover", itens: its, base: its.map(i => [i.x, i.y]), mx0: mx, my0: my, moveu:false };
  } else if (modoCaixa || ev.shiftKey || ev.ctrlKey || ev.metaKey){
    arr = { modo:"caixa", somar: ev.shiftKey || ev.ctrlKey || ev.metaKey };
    caixa = { x0: mx, y0: my, x1: mx, y1: my };
  } else {
    if (selSet.size){ selecionar([]); renderProps(); }
    arr = { modo:"pan", x0: ev.clientX, y0: ev.clientY, cx: V.cx, cy: V.cy }; svgEl.classList.add("pan");
  }
  desenharPlanta();
});
svgEl.addEventListener("pointermove", ev => {
  if (!arr) return;
  const [mx, my] = telaParaM(ev), it = arr.it;
  if (arr.modo === "pan"){ V.cx = arr.cx - (ev.clientX - arr.x0)/V.s; V.cy = arr.cy - (ev.clientY - arr.y0)/V.s; }
  else if (arr.modo === "mover"){
    // o item clicado encaixa na grade; os outros acompanham mantendo a distância entre eles
    const ref = arr.base[0], dx = enc(ref[0] + mx - arr.mx0) - ref[0], dy = enc(ref[1] + my - arr.my0) - ref[1];
    arr.itens.forEach((i, k) => { i.x = r2(arr.base[k][0] + dx); i.y = r2(arr.base[k][1] + dy); });
    arr.moveu = true;
  }
  else if (arr.modo === "caixa"){ caixa.x1 = mx; caixa.y1 = my; }
  else if (arr.modo === "rot"){
    let a = Math.atan2(my - it.y, mx - it.x) * 180/Math.PI + 90;
    if (!ev.altKey) a = Math.round(a/15)*15; it.rot = ((a % 360) + 360) % 360;
  } else if (arr.modo === "tam"){
    const [lx, ly] = rotPt(mx - arr.fx, my - arr.fy, -it.rot);
    let w = Math.max(0.1, enc(lx)), h2 = Math.max(0.1, enc(ly));
    if (CATMAP[it.tipo].forma === "circ") { w = h2 = Math.max(w, h2); }
    if (it.tipo === "texto") return;
    it.w = w; it.h = h2;
    const [cx, cy] = rotPt(w/2, h2/2, it.rot); it.x = r2(arr.fx + cx); it.y = r2(arr.fy + cy);
  }
  desenharPlanta();
  if (arr.modo !== "pan") atualizarCamposItem();
});
const fimArrasto = () => {
  if (!arr) return;
  if (arr.modo === "caixa"){
    const x0 = Math.min(caixa.x0, caixa.x1), x1 = Math.max(caixa.x0, caixa.x1), y0 = Math.min(caixa.y0, caixa.y1), y1 = Math.max(caixa.y0, caixa.y1);
    // entra na seleção todo item cujo centro está dentro da caixa
    const dentro = S.itens.filter(i => i.x >= x0 && i.x <= x1 && i.y >= y0 && i.y <= y1).map(i => i.id);
    selecionar(arr.somar ? [...selSet, ...dentro] : dentro);
    caixa = null; arr = null; renderProps(); desenharPlanta();
    if (selSet.size > 1) toast(`${selSet.size} elementos selecionados. Arraste um deles para mover todos juntos.`);
    return;
  }
  if (arr.modo === "mover" && !arr.moveu) hist.pop();
  if (arr.modo !== "pan") { salvarLocal(); renderProps(); }
  arr = null; svgEl.classList.remove("pan");
};
svgEl.addEventListener("pointerup", fimArrasto); svgEl.addEventListener("pointercancel", fimArrasto);
svgEl.addEventListener("wheel", ev => {
  ev.preventDefault();
  const [mx, my] = telaParaM(ev); const f = Math.exp(-ev.deltaY * 0.0015);
  const ns = Math.min(400, Math.max(0.3, V.s * f));
  V.cx = mx - (mx - V.cx) * V.s / ns; V.cy = my - (my - V.cy) * V.s / ns; V.s = ns; desenharPlanta();
}, { passive:false });
svgEl.addEventListener("dblclick", ev => { if (ev.target.closest("[data-id]")) { const f = $("#p-nome") || $("#p-texto"); if (f) { f.focus(); f.select(); } } });
svgEl.addEventListener("dragover", ev => { ev.preventDefault(); ev.dataTransfer.dropEffect = "copy"; });
svgEl.addEventListener("drop", ev => { ev.preventDefault(); const t = ev.dataTransfer.getData("text/plain"); if (CATMAP[t]) { const [mx, my] = telaParaM(ev); adicionar(t, enc(mx), enc(my)); } });
$("#z-mais").onclick = () => { V.s = Math.min(400, V.s*1.3); desenharPlanta(); };
$("#z-menos").onclick = () => { V.s = Math.max(0.3, V.s/1.3); desenharPlanta(); };
$("#z-ajustar").onclick = ajustarVista;
$("#b-caixa").onclick = () => { modoCaixa = !modoCaixa; $("#b-caixa").setAttribute("aria-pressed", String(modoCaixa)); svgEl.classList.toggle("modo-caixa", modoCaixa);
  toast(modoCaixa ? "Arraste no espaço vazio para selecionar vários elementos. Para mover a tela, desligue este botão." : "Arrastar no espaço vazio volta a mover a tela."); };

function adicionar(tipo, x, y){
  marcar();
  if (x == null){
    if (S.itens.length){ const b = bboxPlanta(0), c = CATMAP[tipo]; x = enc(b.x1 + c.w/2 + 1); y = enc((b.y0 + b.y1)/2); }
    else { x = 0; y = 0; }
  }
  const it = novoItem(tipo, x, y);
  if (tipo === "area" || tipo === "via") S.itens.unshift(it); else S.itens.push(it);
  selecionar([it.id]); mudou(true);
  const { W, H } = tamVista(), sx = W/2 + (x - V.cx)*V.s, sy = H/2 + (y - V.cy)*V.s;
  if (sx < 40 || sx > W - 40 || sy < 40 || sy > H - 40) ajustarVista();
  toast(`${CATMAP[tipo].nome} adicionado. Arraste para posicionar.`);
}
document.addEventListener("keydown", ev => {
  const tag = (ev.target.tagName || "").toLowerCase();
  const digitando = tag === "input" || tag === "textarea" || tag === "select";
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && !digitando){ ev.preventDefault(); ev.shiftKey ? refazer() : desfazer(); return; }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y" && !digitando){ ev.preventDefault(); refazer(); return; }
  if (digitando || aba !== "planta") return;
  const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
  if (ctrl && k === "a"){ ev.preventDefault(); selecionar(S.itens.map(i => i.id)); mudou(true); return; }
  if (ctrl && k === "v"){ ev.preventDefault(); colar(); return; }
  if (!selSet.size) return;
  const passo = ev.shiftKey ? 1 : 0.1;
  const mov = { ArrowLeft:[-passo,0], ArrowRight:[passo,0], ArrowUp:[0,-passo], ArrowDown:[0,passo] }[ev.key];
  if (mov){ ev.preventDefault(); marcar(); selItens().forEach(i => { i.x = r2(i.x+mov[0]); i.y = r2(i.y+mov[1]); }); mudou(); }
  else if (ev.key === "Delete" || ev.key === "Backspace"){ ev.preventDefault(); excluir(); }
  else if (ctrl && k === "d"){ ev.preventDefault(); duplicar(); }
  else if (ctrl && k === "c"){ ev.preventDefault(); copiar(); }
  else if (ctrl && k === "x"){ ev.preventDefault(); copiar(); excluir(); }
  else if (!ctrl && k === "r"){ girar90(); }
  else if (ev.key === "Escape"){ selecionar([]); mudou(true); }
});
function excluir(){ if (!selSet.size) return; marcar(); S.itens = S.itens.filter(i => !selSet.has(i.id)); selecionar([]); mudou(true); }
function inserirCopias(its, dx, dy){
  const novos = its.map(i => Object.assign(JSON.parse(JSON.stringify(i)), { id:uid(), x:r2(i.x + dx), y:r2(i.y + dy) }));
  S.itens.push(...novos); selecionar(novos.map(i => i.id)); return novos;
}
function duplicar(){
  // a cópia vai para o lado direito do grupo, para facilitar fileiras (vagas, tendas, banheiros)
  const its = selItens(); if (!its.length) return; marcar();
  const b = bboxPlanta(0, its); inserirCopias(its, enc(b.x1 - b.x0 + 0.5), 0); mudou(true);
}
function copiar(){
  const its = selItens(); if (!its.length) return;
  area_transf = JSON.parse(JSON.stringify(its)); colagens = 0;
  toast(its.length > 1 ? `${its.length} elementos copiados. Use Ctrl+V ou o botão Colar.` : "Elemento copiado. Use Ctrl+V ou o botão Colar.");
  if (aba === "planta") renderProps();
}
function colar(){
  if (!area_transf.length) return toast("Nada copiado ainda. Selecione elementos e use Copiar.");
  marcar(); colagens++; inserirCopias(area_transf, colagens, colagens); mudou(true);
  toast(area_transf.length > 1 ? `${area_transf.length} elementos colados. Arraste para posicionar.` : "Elemento colado. Arraste para posicionar.");
}
function girar90(){
  // gira cada item 90° e, se houver mais de um, gira também as posições em volta do centro do grupo
  const its = selItens(); if (!its.length) return; marcar();
  const b = bboxPlanta(0, its), cx = (b.x0 + b.x1)/2, cy = (b.y0 + b.y1)/2;
  its.forEach(i => { if (its.length > 1){ const [dx, dy] = rotPt(i.x - cx, i.y - cy, 90); i.x = r2(cx + dx); i.y = r2(cy + dy); } i.rot = (i.rot + 90) % 360; });
  mudou(true);
}
function ordenar(frente){ const its = selItens(); if (!its.length) return; marcar(); const resto = S.itens.filter(i => !selSet.has(i.id)); S.itens = frente ? resto.concat(its) : its.concat(resto); mudou(true); }

/* ---------- Biblioteca de elementos ---------- */
function miniIcone(c){
  const ar = c.w / c.h; let w = 50, h = 50;
  if (ar > 1) h = Math.max(8, 50/ar); else w = Math.max(8, 50*ar);
  if (c.tipo === "texto") return `<svg width="56" height="44" viewBox="0 0 56 44"><text x="28" y="28" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="${P.navy}">Aa</text></svg>`;
  return `<svg width="56" height="44" viewBox="0 0 56 44"><svg x="${28-w/2*0.8}" y="${22-h/2*0.8}" width="${w*0.8}" height="${h*0.8}" viewBox="-4 -4 108 108" preserveAspectRatio="none" overflow="visible">${iconeDe(c.tipo)}</svg></svg>`;
}
function renderLib(){
  const q = $("#busca-el").value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  let html = "";
  for (const cat of CAT.categorias){
    const its = CAT.itens.filter(c => c.cat === cat && (!q || (c.nome + " " + c.plural).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q)));
    if (!its.length) continue;
    html += `<h3>${esc(cat)}</h3><div class="grade-lib">` + its.map(c => `<div class="card" draggable="true" tabindex="0" role="button" data-tipo="${c.tipo}" title="${esc(c.nome)}">
      <span class="ico">${miniIcone(c)}</span>${esc(c.nome)}<small>${c.tipo==="texto" ? "rótulo livre" : `${fmtCurto(c.w)} × ${fmtCurto(c.h)} m`}</small></div>`).join("") + `</div>`;
  }
  $("#lista-el").innerHTML = html || `<p class="vazio">Nenhum elemento encontrado.</p>`;
}
$("#busca-el").addEventListener("input", renderLib);
$("#lista-el").addEventListener("dragstart", ev => { const c = ev.target.closest(".card"); if (c) { ev.dataTransfer.setData("text/plain", c.dataset.tipo); ev.dataTransfer.effectAllowed = "copy"; } });
$("#lista-el").addEventListener("click", ev => { const c = ev.target.closest(".card"); if (c) adicionar(c.dataset.tipo); });
$("#lista-el").addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.classList.contains("card")) { ev.preventDefault(); adicionar(ev.target.dataset.tipo); } });

/* ============================================================
   Painel de propriedades
   ============================================================ */
const opt = (v, t, cur) => `<option value="${v}"${String(cur)===String(v)?" selected":""}>${t}</option>`;
function campo(id, rot, val, tipo="text", extra=""){ return `<div class="campo"><label for="${id}">${rot}</label><input type="${tipo}" id="${id}" value="${esc(val)}" ${extra}></div>`; }
function secaoMulti(){
  const its = selItens(), cont = {};
  its.forEach(i => { cont[i.nome] = (cont[i.nome] || 0) + 1; });
  return `<section class="sec"><h2>${its.length} elementos selecionados</h2>
    <ul class="leg" style="margin-bottom:12px">${Object.entries(cont).map(([n, k]) => `<li><span class="num" style="background:var(--muted)">${k}</span><span>${esc(n)}</span></li>`).join("")}</ul>
    <p class="dica" style="margin:0 0 10px">Arraste qualquer um deles para mover todos juntos. As setas do teclado também movem o grupo.</p>
    <div class="botoes"><button class="btn peq" id="p-dup">Duplicar ao lado</button><button class="btn peq" id="p-copiar">Copiar</button>${area_transf.length ? `<button class="btn peq" id="p-colar">Colar</button>` : ""}<button class="btn peq" id="p-r90">↻ Girar 90°</button>
    <button class="btn peq" id="p-frente">Trazer à frente</button><button class="btn peq" id="p-tras">Enviar para trás</button><button class="btn peq perigo" id="p-del">Excluir ${its.length}</button></div></section>`;
}
function secaoItem(){
  const it = S.itens.find(i => i.id === sel); if (!it) return "";
  const c = CATMAP[it.tipo], L = legenda(), g = L.num[it.id];
  let h = `<section class="sec"><h2 id="h-item">Elemento selecionado${g ? ` · nº ${n2(g.n)}` : ""}</h2>`;
  if (it.tipo === "texto"){
    h += campo("p-texto", "Texto", it.texto) + campo("p-tam", "Tamanho da letra", it.tam, "number", 'min="8" max="60" step="1"');
  } else {
    h += campo("p-nome", "Nome", it.nome);
    if (c.legenda !== false) h += `<div class="campo"><label for="p-desc">Texto na legenda <span style="opacity:.7">(deixe vazio para automático)</span></label><textarea id="p-desc" placeholder="${esc(g ? textoLegenda({itens:[Object.assign({},it,{descricao:""})]}) : "")}">${esc(it.descricao)}</textarea></div>`;
    if (c.forma === "circ") h += campo("p-w", "Diâmetro (m)", it.w, "number", 'min="0.1" step="0.1"');
    else h += `<div class="linha">${campo("p-w", "Largura (m)", it.w, "number", 'min="0.1" step="0.1"')}${campo("p-h", "Profundidade (m)", it.h, "number", 'min="0.1" step="0.1"')}</div>`;
  }
  h += `<div class="campo"><label for="p-rot">Rotação (graus)</label><div style="display:flex;gap:6px"><input type="number" id="p-rot" value="${r2(it.rot)}" step="15" style="flex:1"><button class="btn peq" id="p-r90" title="Girar 90° (tecla R)">↻ 90°</button></div></div>`;
  if (c.legenda !== false) h += `<div class="linha"><div class="campo"><label for="p-badge">Número no desenho</label><select id="p-badge">${opt("auto","Automático",it.badge)}${opt("on","Mostrar",it.badge)}${opt("off","Esconder",it.badge)}</select></div>
    <div class="campo"><label for="p-bpos">Posição do número</label><select id="p-bpos">${opt("abaixo","Abaixo",it.badgePos)}${opt("acima","Acima",it.badgePos)}${opt("esquerda","À esquerda",it.badgePos)}${opt("direita","À direita",it.badgePos)}${opt("centro","No centro",it.badgePos)}</select></div></div>`;
  if (it.tipo !== "texto"){
    h += `<label class="chk"><input type="checkbox" id="p-med"${it.medidas?" checked":""}> Mostrar medidas (cotas)</label>`;
    h += `<label class="chk"><input type="checkbox" id="p-mnome"${it.mostrarNome?" checked":""}> Escrever o nome no desenho</label>`;
  }
  h += `<div class="botoes"><button class="btn peq" id="p-dup">Duplicar</button><button class="btn peq" id="p-copiar">Copiar</button>${area_transf.length ? `<button class="btn peq" id="p-colar">Colar</button>` : ""}<button class="btn peq" id="p-frente">Trazer à frente</button><button class="btn peq" id="p-tras">Enviar para trás</button><button class="btn peq perigo" id="p-del">Excluir</button></div></section>`;
  return h;
}
function secaoLegenda(){
  const L = legenda();
  return `<section class="sec"><h2>Legenda do croqui</h2>
    <div class="campo"><label for="g-legtit">Título da legenda</label><input type="text" id="g-legtit" value="${esc(S.prancha.legendaTitulo)}"></div>
    ${L.grupos.length ? `<ul class="leg">${L.grupos.map(g => `<li><span class="num">${n2(g.n)}</span><span>${esc(g.texto)}</span></li>`).join("")}</ul>` : `<p class="vazio">A legenda aparece aqui conforme você coloca elementos na planta.</p>`}
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="g-agrupar"${S.opcoes.agrupar?" checked":""}> Juntar itens iguais em um número só</label>
    <label class="chk"><input type="checkbox" id="g-encaixar"${S.opcoes.encaixar?" checked":""}> Encaixar na grade (25 cm)</label></section>`;
}
function secaoEvento(){
  const e = S.evento;
  return `<section class="sec"><h2>Dados do evento</h2>
    ${campo("e-titulo", "Nome do evento (título do croqui)", e.titulo)}
    ${campo("e-local", "Nome do local", e.local)}
    <div class="campo"><span class="rot">Logotipo (opcional)</span><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      ${e.logo ? `<img class="logo-prev" src="${e.logo}" alt="Logotipo">` : ""}
      <button class="btn peq" id="e-logo-b">${e.logo ? "Trocar" : "Enviar imagem"}</button>${e.logo ? `<button class="btn peq perigo" id="e-logo-x">Remover</button>` : ""}
      <input type="file" id="e-logo" accept="image/*" hidden></div></div></section>`;
}
function secaoMapa(){
  const e = S.evento;
  return `<section class="sec"><h2>Encontrar o local</h2>
    <div class="campo"><label for="m-busca">Buscar endereço ou lugar</label><div style="display:flex;gap:6px"><input type="text" id="m-busca" placeholder="Ex.: Praça Montevidéu, Porto Alegre" style="flex:1"><button class="btn peq prim" id="m-buscar">Buscar</button></div>
    <ul class="res-busca" id="m-res" hidden></ul></div>
    <div class="campo"><label for="m-coord">Ou cole coordenadas / link do Google Maps</label><div style="display:flex;gap:6px"><input type="text" id="m-coord" placeholder="-30.023825, -51.157885" style="flex:1"><button class="btn peq" id="m-ir">Ir</button></div></div>
  </section>
  <section class="sec"><h2>Posição do croqui</h2>
    <p class="dica" style="margin:0 0 10px">Arraste o desenho no mapa para encaixá-lo no lugar certo. O tamanho dele já está em escala real.</p>
    <div class="campo"><span class="rot">Ponto do evento</span><div class="coord" id="m-ponto">${e.lat.toFixed(6)}, ${e.lng.toFixed(6)}</div></div>
    <div class="botoes" style="margin-bottom:12px"><button class="btn peq" id="m-centro">Trazer o croqui para a mira</button><button class="btn peq" id="m-ver">Mostrar o croqui</button></div>
    <div class="campo"><label for="m-rot">Girar o croqui no mapa: <b id="m-rot-v">${r2(S.mapa.rotacao)}°</b></label><input type="range" id="m-rot" min="-180" max="180" step="1" value="${S.mapa.rotacao}"></div>
    <label class="chk"><input type="checkbox" id="m-rotulos"${S.mapa.rotulos?" checked":""}> Mostrar nomes de ruas e lugares</label>
  </section>`;
}
function secaoPrancha(){
  const p = S.prancha;
  const temas = TEMAS.map(t => `<button class="tema" data-tema="${t.id}" aria-pressed="${t.id === temaAtual().id}">
      <span class="tema-faixa" style="background:${t.band};color:${t.titulo}">Aa <span style="color:${t.tituloEsc}">– Croqui</span></span>
      <span class="tema-pe"><span class="tema-cores">${[t.destaque, t.badge, t.ponto].map(c => `<i style="background:${c}"></i>`).join("")}</span>${t.logo ? `<img src="${esc(t.logo)}" alt="">` : ""}</span>
      <span class="tema-nome">${esc(t.nome)}</span></button>`).join("");
  const tl = temaAtual().logo;
  return `<section class="sec"><h2>Tema das pranchas</h2><div class="temas">${temas}</div>
    ${tl ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="x-logotema"${S.prancha.logoTema !== false ? " checked" : ""}> Usar a logo do grupo nas pranchas</label>` : ""}
    <p class="dica" style="margin-top:4px">${tl && S.prancha.logoTema !== false ? "A logo do grupo substitui a logo enviada em Dados do evento." : "A logo enviada em Dados do evento aparece no canto direito."}</p></section>
  <section class="sec"><h2>Baixar</h2>
    <div class="botoes"><button class="btn prim" id="x-pdf">Baixar PDF</button><button class="btn" id="x-png">Baixar imagens PNG</button></div>
    <p class="dica">O PDF sai no mesmo formato das apresentações (4:3), uma página por prancha marcada.</p></section>
  <section class="sec"><h2>Títulos das pranchas</h2>
    ${campo("x-t1", "Prancha 1 (croqui)", p.t1, "text", `placeholder="${esc(S.evento.titulo)} – Croqui"`)}
    ${campo("x-t2", "Prancha 2 (localização)", p.t2)}
    ${campo("x-t3", "Prancha 3 (disposição no local)", p.t3)}
  </section>` + secaoEvento();
}
function renderProps(){
  let h = "";
  if (aba === "planta") h = (selSet.size > 1 ? secaoMulti() : sel ? secaoItem() : `<section class="sec"><h2>Como montar</h2><p class="vazio">Arraste elementos da coluna da esquerda para a planta. Clique em um elemento para mudar nome, tamanho e legenda. Use a bolinha azul para girar e o quadradinho para mudar o tamanho.</p>
    <p class="vazio" style="margin-top:8px"><b>Vários de uma vez:</b> segure Shift (ou Ctrl) e clique nos elementos, ou segure Shift e arraste no espaço vazio para desenhar uma caixa. No celular, use o botão “Selecionar vários”. Ctrl+A seleciona tudo.</p>
    ${area_transf.length ? `<div class="botoes" style="margin-top:10px"><button class="btn peq" id="p-colar">Colar ${area_transf.length > 1 ? `${area_transf.length} elementos` : "elemento"}</button></div>` : ""}</section>`) + secaoLegenda() + secaoEvento();
  else if (aba === "mapa") h = secaoMapa() + secaoEvento();
  else h = secaoPrancha();
  $("#props").innerHTML = h;
  ligarProps();
}
function atualizarCamposItem(){
  const it = S.itens.find(i => i.id === sel); if (!it) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
  set("p-w", r2(it.w)); set("p-h", r2(it.h)); set("p-rot", r2(it.rot));
}
function ligarProps(){
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  const itAtual = () => S.itens.find(i => i.id === sel);
  let marcado = false; const m1 = () => { if (!marcado) { marcar(); marcado = true; } };
  document.querySelectorAll("#props input, #props textarea, #props select").forEach(el => el.addEventListener("focus", () => { marcado = false; }));
  const bindItem = (id, k, conv = v => v, re = false) => on(id, "input", e => { const it = itAtual(); if (!it) return; m1(); const v = conv(e.target.type === "checkbox" ? e.target.checked : e.target.value); if (v === null) return; it[k] = v; if (k === "w" && CATMAP[it.tipo].forma === "circ") it.h = v; mudou(re); });
  const num = (min) => v => { const x = parseFloat(String(v).replace(",", ".")); return isFinite(x) && x >= min ? x : null; };
  bindItem("p-nome", "nome"); bindItem("p-desc", "descricao"); bindItem("p-texto", "texto"); bindItem("p-tam", "tam", num(6));
  bindItem("p-w", "w", num(0.05)); bindItem("p-h", "h", num(0.05)); bindItem("p-rot", "rot", v => { const x = parseFloat(v); return isFinite(x) ? ((x%360)+360)%360 : null; });
  bindItem("p-badge", "badge", v => v, true); bindItem("p-bpos", "badgePos"); bindItem("p-med", "medidas"); bindItem("p-mnome", "mostrarNome");
  on("p-r90", "click", girar90);
  on("p-dup", "click", duplicar); on("p-del", "click", excluir); on("p-copiar", "click", copiar); on("p-colar", "click", colar);
  on("p-frente", "click", () => ordenar(true));
  on("p-tras", "click", () => ordenar(false));
  // legenda e opções
  on("g-legtit", "input", e => { m1(); S.prancha.legendaTitulo = e.target.value; mudou(); });
  on("g-agrupar", "change", e => { marcar(); S.opcoes.agrupar = e.target.checked; mudou(true); });
  on("g-encaixar", "change", e => { S.opcoes.encaixar = e.target.checked; salvarLocal(); });
  // evento
  on("e-titulo", "input", e => { m1(); S.evento.titulo = e.target.value; mudou(); });
  on("e-local", "input", e => { m1(); S.evento.local = e.target.value; mudou(); });
  on("e-logo-b", "click", () => $("#e-logo").click());
  on("e-logo", "change", e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => reduzirImagem(rd.result, 600).then(url => { marcar(); S.evento.logo = url; mudou(true); }); rd.readAsDataURL(f); });
  on("e-logo-x", "click", () => { marcar(); S.evento.logo = null; mudou(true); });
  // mapa
  on("m-buscar", "click", buscarLugar);
  on("m-busca", "keydown", e => { if (e.key === "Enter") buscarLugar(); });
  on("m-ir", "click", irCoord); on("m-coord", "keydown", e => { if (e.key === "Enter") irCoord(); });
  on("m-centro", "click", () => { if (!mapa) return; const c = mapa.getCenter(); marcar(); moverAncora(c.lat, c.lng); });
  on("m-ver", "click", verCroquiNoMapa);
  on("m-rot", "input", e => { m1(); S.mapa.rotacao = +e.target.value; $("#m-rot-v").textContent = `${S.mapa.rotacao}°`; camadaPlanta && camadaPlanta.atualizar(); salvarLocal(); });
  on("m-rotulos", "change", e => { S.mapa.rotulos = e.target.checked; aplicarRotulos(); salvarLocal(); });
  // prancha
  on("x-t1", "input", e => { m1(); S.prancha.t1 = e.target.value; mudou(); });
  on("x-t2", "input", e => { m1(); S.prancha.t2 = e.target.value; mudou(); });
  on("x-t3", "input", e => { m1(); S.prancha.t3 = e.target.value; mudou(); });
  document.querySelectorAll("#props [data-tema]").forEach(b => b.addEventListener("click", () => { marcar(); S.prancha.tema = b.dataset.tema; aplicarTema(); mudou(true); }));
  on("x-logotema", "change", e => { marcar(); S.prancha.logoTema = e.target.checked; mudou(true); });
  on("x-pdf", "click", baixarPDF); on("x-png", "click", baixarPNGs);
}
function reduzirImagem(url, max){
  return new Promise(res => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement("canvas"); c.width = Math.round(im.width*k); c.height = Math.round(im.height*k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/png")); }; im.onerror = () => res(url); im.src = url; });
}

/* ---------- Atualização geral ---------- */
let tPrancha;
function mudou(reprops = false){
  salvarLocal();
  if (aba === "planta"){ desenharPlanta(); if (reprops) renderProps(); else atualizarLegendaPainel(); }
  if (aba === "mapa"){ camadaPlanta && camadaPlanta.atualizar(); if (reprops) renderProps(); }
  if (aba === "prancha"){ clearTimeout(tPrancha); tPrancha = setTimeout(renderPranchas, 250); if (reprops) renderProps(); }
}
function atualizarLegendaPainel(){
  const ul = document.querySelector("#props .leg"), L = legenda();
  const html = L.grupos.map(g => `<li><span class="num">${n2(g.n)}</span><span>${esc(g.texto)}</span></li>`).join("");
  if (ul) ul.innerHTML = html; else if (L.grupos.length) renderProps();
  const h2 = document.querySelector("#props #h-item"); const it = S.itens.find(i => i.id === sel);
  if (h2 && it && L.num[it.id]) h2.textContent = `Elemento selecionado · nº ${n2(L.num[it.id].n)}`;
}
function tudo(){ salvarLocal(); renderProps(); if (aba === "planta") desenharPlanta(); if (aba === "mapa") { camadaPlanta && camadaPlanta.atualizar(); } if (aba === "prancha") renderPranchas(); }

/* ---------- Abas ---------- */
function irAba(a){
  aba = a;
  document.querySelectorAll(".etapa").forEach(b => b.setAttribute("aria-selected", String(b.dataset.aba === a)));
  $("#v-planta").hidden = a !== "planta"; $("#v-mapa").hidden = a !== "mapa"; $("#v-prancha").hidden = a !== "prancha";
  $("#corpo").classList.toggle("sem-lib", a !== "planta");
  renderProps();
  if (a === "planta") requestAnimationFrame(desenharPlanta);
  if (a === "mapa") requestAnimationFrame(iniciarMapa);
  if (a === "prancha") requestAnimationFrame(renderPranchas);
}
document.querySelectorAll(".etapa").forEach(b => b.addEventListener("click", () => irAba(b.dataset.aba)));
window.addEventListener("resize", () => { if (aba === "planta") desenharPlanta(); if (aba === "mapa" && mapa) mapa.invalidateSize(); });

/* ============================================================
   Mapa (Leaflet + imagens de satélite Esri, sem chave)
   ============================================================ */
const TILES = {
  sat: { url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", max:19, attr:"Imagens © Esri, Maxar, Earthstar Geographics" },
  ruas: { url:"https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", max:19 },
  lugares: { url:"https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", max:19 }
};
let mapa = null, camadaPlanta = null, rotulos = [], marcadorPonto = null;
const mPorPx = (lat, z) => 40075016.686 * Math.cos(rad(lat)) / (256 * Math.pow(2, z));
function planParaLatLng(x, y){
  const [e, n] = rotPt(x, y, S.mapa.rotacao); // e: leste (m), n: para baixo = sul
  const lat = S.evento.lat - (n / 111320), lng = S.evento.lng + e / (111320 * Math.cos(rad(S.evento.lat)));
  return [lat, lng];
}
function centroCroquiLatLng(){ const b = bboxPlanta(0); return planParaLatLng((b.x0+b.x1)/2, (b.y0+b.y1)/2); }
function iniciarMapa(){
  if (mapa){ mapa.invalidateSize(); camadaPlanta.atualizar(); return; }
  if (!window.L){ $("#mapa").innerHTML = `<div class="mapa-msg">Não foi possível carregar o mapa. Verifique a conexão com a internet e recarregue a página.</div>`; return; }
  mapa = L.map("mapa", { maxZoom:22, zoomSnap:0.5, zoomControl:true, attributionControl:true });
  L.tileLayer(TILES.sat.url, { maxNativeZoom:TILES.sat.max, maxZoom:22, attribution:TILES.sat.attr }).addTo(mapa);
  rotulos = [L.tileLayer(TILES.ruas.url, { maxNativeZoom:TILES.ruas.max, maxZoom:22 }), L.tileLayer(TILES.lugares.url, { maxNativeZoom:TILES.lugares.max, maxZoom:22 })];
  aplicarRotulos();
  const c = centroCroquiLatLng(); mapa.setView(c, 19.5);
  marcadorPonto = L.marker([S.evento.lat, S.evento.lng], { icon: L.divIcon({ className:"", html:`<div style="width:16px;height:16px;background:${P.ponto};border:2px solid #fff;box-shadow:0 0 0 1px ${escurecer(P.ponto)}"></div>`, iconSize:[16,16], iconAnchor:[8,8] }), interactive:false });
  camadaPlanta = new CamadaPlanta().addTo(mapa);
  verCroquiNoMapa();
  mapa.on("zoomend", () => camadaPlanta.atualizar());
}
function aplicarRotulos(){ if (!mapa) return; rotulos.forEach(l => S.mapa.rotulos ? l.addTo(mapa) : l.remove()); if (camadaPlanta) camadaPlanta.frente(); }
function verCroquiNoMapa(){ if (!mapa) return; const b = bboxPlanta(0); const ll = [planParaLatLng(b.x0,b.y0), planParaLatLng(b.x1,b.y1), planParaLatLng(b.x0,b.y1), planParaLatLng(b.x1,b.y0)]; mapa.fitBounds(L.latLngBounds(ll), { padding:[120,120], maxZoom:21 }); }
function moverAncora(lat, lng){ S.evento.lat = +lat.toFixed(6); S.evento.lng = +lng.toFixed(6); const p = $("#m-ponto"); if (p) p.textContent = `${S.evento.lat.toFixed(6)}, ${S.evento.lng.toFixed(6)}`; camadaPlanta && camadaPlanta.atualizar(); salvarLocal(); }
const CamadaPlanta = window.L ? L.Layer.extend({
  onAdd(m){
    this._m = m; this._el = L.DomUtil.create("div", "plan-overlay leaflet-zoom-hide", m.getPanes().overlayPane);
    this._el.style.zIndex = 450;
    m.on("viewreset", this.atualizar, this);
    this._el.addEventListener("pointerdown", ev => this._ini(ev));
    this.atualizar();
  },
  onRemove(m){ this._el.remove(); m.off("viewreset", this.atualizar, this); },
  frente(){ if (this._el) this._el.parentNode.appendChild(this._el); },
  atualizar(){
    if (!this._m) return; const m = this._m, z = m.getZoom();
    const s = 1 / mPorPx(S.evento.lat, z), rot = S.mapa.rotacao, b = bboxPlanta(rot), pad = 50;
    const W = Math.ceil((b.x1-b.x0)*s + pad*2), H = Math.ceil((b.y1-b.y0)*s + pad*2);
    const tx = -b.x0*s + pad, ty = -b.y0*s + pad;
    const a = m.latLngToLayerPoint([S.evento.lat, S.evento.lng]);
    this._a = a; this._off = [tx, ty];
    _sAtual = s;
    if (W < 6000 && H < 6000) this._el.innerHTML = planSVG({ W, H, s, rot, tx, ty, badges: s > 6, cotas:false, u:0.85 });
    else this._el.innerHTML = "";
    L.DomUtil.setPosition(this._el, L.point(a.x - tx, a.y - ty));
    if (marcadorPonto){ if (s < 4) marcadorPonto.setLatLng([S.evento.lat, S.evento.lng]).addTo(m); else marcadorPonto.remove(); }
  },
  _ini(ev){
    if (!ev.target.closest("[data-id]")) return;
    ev.preventDefault(); ev.stopPropagation(); marcar();
    const m = this._m; m.dragging.disable();
    const p0 = m.mouseEventToContainerPoint(ev), a0 = m.latLngToContainerPoint([S.evento.lat, S.evento.lng]);
    this._el.setPointerCapture(ev.pointerId);
    const mv = e => { const p = m.mouseEventToContainerPoint(e); const ll = m.containerPointToLatLng(a0.add(p.subtract(p0))); moverAncora(ll.lat, ll.lng); };
    const up = () => { this._el.removeEventListener("pointermove", mv); this._el.removeEventListener("pointerup", up); this._el.removeEventListener("pointercancel", up); m.dragging.enable(); };
    this._el.addEventListener("pointermove", mv); this._el.addEventListener("pointerup", up); this._el.addEventListener("pointercancel", up);
  }
}) : null;
function parseCoord(t){
  t = String(t || "");
  let m = t.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/(-?\d{1,3}[.,]\d+)[\s;,]+(-?\d{1,3}[.,]\d+)/);
  if (!m) return null;
  const lat = parseFloat(m[1].replace(",", ".")), lng = parseFloat(m[2].replace(",", "."));
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return [lat, lng];
}
function irCoord(){
  const c = parseCoord($("#m-coord").value);
  if (!c) return toast("Não reconheci as coordenadas. Use o formato -30.023825, -51.157885");
  marcar(); moverAncora(c[0], c[1]); if (mapa) mapa.setView(centroCroquiLatLng(), 19.5); toast("Croqui posicionado nas coordenadas.");
}
async function buscarLugar(){
  const q = $("#m-busca").value.trim(); if (!q) return;
  const ul = $("#m-res"); ul.hidden = false; ul.innerHTML = `<li><button disabled>Buscando…</button></li>`;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(q)}`);
    const js = await r.json();
    if (!js.length){ ul.innerHTML = `<li><button disabled>Nada encontrado. Tente incluir a cidade.</button></li>`; return; }
    ul.innerHTML = js.map((x, i) => `<li><button data-i="${i}">${esc(x.display_name)}</button></li>`).join("");
    ul.querySelectorAll("button[data-i]").forEach(b => b.onclick = () => { const x = js[+b.dataset.i]; mapa && mapa.setView([+x.lat, +x.lon], 18); ul.hidden = true; toast("Agora arraste o croqui até o lugar exato ou use “Trazer o croqui para a mira”."); });
  } catch(e){ ul.innerHTML = `<li><button disabled>A busca não respondeu. Verifique a internet ou cole as coordenadas abaixo.</button></li>`; }
}

/* ============================================================
   Pranchas (exportação no padrão do croqui de referência)
   Tamanho lógico 1000 x 750 (proporção 4:3, igual ao PDF de 720 x 540 pt)
   ============================================================ */
const PW = 1000, PH = 750, FONTE = "Arial, Helvetica, sans-serif";
const cacheImg = new Map();
function carregaImg(url, cors = true){
  if (cacheImg.has(url)) return cacheImg.get(url);
  const p = new Promise(res => { const im = new Image(); if (cors) im.crossOrigin = "anonymous"; const t = setTimeout(() => res(null), 12000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = url; });
  cacheImg.set(url, p); p.then(v => { if (!v) cacheImg.delete(url); }); return p;
}
function svgParaImg(svg){ return carregaImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), false); }
function projetar(lat, lng, z){ const n = 256 * Math.pow(2, z), s = Math.sin(rad(lat)); return [ (lng + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n ]; }
async function desenharMapa(ctx, x, y, w, h, lat, lng, z){
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = "#D9DEE3"; ctx.fillRect(x, y, w, h);
  const camadas = [TILES.sat].concat(S.mapa.rotulos ? [TILES.ruas, TILES.lugares] : []);
  let falhou = 0, total = 0;
  for (const cam of camadas){
    const tz = Math.min(Math.floor(z), cam.max), k = Math.pow(2, z - tz);
    const [cx, cy] = projetar(lat, lng, tz);
    const xa = Math.floor((cx - w/2/k) / 256), xb = Math.floor((cx + w/2/k) / 256), ya = Math.floor((cy - h/2/k) / 256), yb = Math.floor((cy + h/2/k) / 256);
    const jobs = [];
    for (let tx = xa; tx <= xb; tx++) for (let ty = ya; ty <= yb; ty++){
      const url = cam.url.replace("{z}", tz).replace("{x}", tx).replace("{y}", ty);
      total++;
      jobs.push(carregaImg(url).then(im => { if (!im) { falhou++; return; } ctx.drawImage(im, x + w/2 + (tx*256 - cx)*k, y + h/2 + (ty*256 - cy)*k, 256*k + 0.5, 256*k + 0.5); }));
    }
    await Promise.all(jobs);
  }
  if (falhou && falhou === total){ ctx.fillStyle = "#5B6B7D"; ctx.font = `15px ${FONTE}`; ctx.textAlign = "center"; ctx.fillText("Imagem de satélite indisponível (sem internet ou bloqueada nesta janela)", x + w/2, y + h/2 - 40); ctx.textAlign = "left"; }
  ctx.restore();
}
function cabecalho(ctx, titulo, logo){
  const fim = logo ? 770 : PW;
  ctx.fillStyle = P.band; ctx.fillRect(0, 42, fim, 58);
  ctx.font = `21px ${FONTE}`; ctx.textBaseline = "middle";
  const i = titulo.lastIndexOf(" – ");
  const a = i > 0 ? titulo.slice(0, i) : titulo, b = i > 0 ? titulo.slice(i) : "";
  ctx.fillStyle = P.titulo; ctx.fillText(a, 36, 72);
  if (b){ ctx.fillStyle = P.tituloEsc; ctx.fillText(b, 36 + ctx.measureText(a).width, 72); }
}
async function desenharLogo(ctx){
  const url = logoPrancha(); if (!url) return;
  const im = await carregaImg(url, false); if (!im) return;
  const bw = 200, bh = 80, k = Math.min(bw / im.width, bh / im.height);
  const w = im.width * k, h = im.height * k; ctx.drawImage(im, 885 - w/2, 71 - h/2, w, h);
}
function norte(ctx, x, y, ang = 0, estilo = "seta"){
  ctx.save(); ctx.translate(x, y);
  if (estilo === "selo"){
    ctx.fillStyle = "rgba(45,50,56,.9)"; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI*2); ctx.fill();
    ctx.rotate(rad(ang)); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(7, 4); ctx.lineTo(0, 0); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
    ctx.font = `bold 10px ${FONTE}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("N", 0, 12);
  } else {
    ctx.rotate(rad(ang));
    ctx.fillStyle = P.navy; ctx.strokeStyle = P.navy; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(11, 4); ctx.lineTo(0, -4); ctx.lineTo(-11, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 30); ctx.stroke();
    ctx.font = `bold 17px ${FONTE}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText("N", 0, -30);
  }
  ctx.restore(); ctx.textAlign = "left";
}
function escala(ctx, lat, z){
  const mpp = mPorPx(lat, z); const opcoes = [1,2,5,10,20,25,50,100,200,250,500,1000,2000];
  let m = opcoes[0]; for (const o of opcoes) if (o / mpp <= 110) m = o;
  const len = m / mpp, x = 12, y = PH - 44;
  ctx.fillStyle = "rgba(38,46,56,.88)"; roundRect(ctx, x, y, len + 34, 32, 4); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `bold 12px ${FONTE}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(`${m} m`, x + 17 + len/2, y + 14);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x+17, y+18); ctx.lineTo(x+17, y+24); ctx.lineTo(x+17+len, y+24); ctx.lineTo(x+17+len, y+18); ctx.stroke(); ctx.textAlign = "left";
}
function roundRect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r); ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); }
function atribuicao(ctx){ const t = "Imagens © Esri, Maxar, Earthstar Geographics · Dados © OpenStreetMap"; ctx.font = `10px ${FONTE}`; const w = ctx.measureText(t).width + 12; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(PW - w, PH - 16, w, 16); ctx.fillStyle = "#333"; ctx.textBaseline = "middle"; ctx.fillText(t, PW - w + 6, PH - 8); }
function cabecalhoLocal(ctx){
  ctx.fillStyle = P.laranjaTit; ctx.font = `bold 34px ${FONTE}`; ctx.textBaseline = "alphabetic";
  const loc = S.evento.local || "Local do evento"; ctx.fillText(loc, 38, 148);
  ctx.fillStyle = P.texto; ctx.font = `16px ${FONTE}`; ctx.textAlign = "right";
  ctx.fillText(`Ponto: ${S.evento.lat.toFixed(6)}, ${S.evento.lng.toFixed(6)}`, 962, 142); ctx.textAlign = "left";
}
const T1 = () => S.prancha.t1 || `${S.evento.titulo || "Evento"} – Croqui`;
const MAPA_Y = 172;
function zoomDetalheAuto(){
  const b = bboxPlanta(S.mapa.rotacao), w = Math.max(b.x1-b.x0, 3), h = Math.max(b.y1-b.y0, 3);
  const mpp = Math.max(w / (PW*0.55), h / ((PH-MAPA_Y)*0.55));
  const z = Math.log2(40075016.686 * Math.cos(rad(S.evento.lat)) / (256 * mpp));
  return Math.max(15, Math.min(21.5, Math.floor(z*2)/2));
}
const zoomDet = () => S.prancha.zoomDetalhe ?? zoomDetalheAuto();
async function desenharPrancha(idx, k = 1){
  const cv = document.createElement("canvas"); cv.width = PW*k; cv.height = PH*k;
  const ctx = cv.getContext("2d"); ctx.scale(k, k);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, PW, PH);
  aplicarTema();
  const L = legenda();
  if (idx === 0){
    cabecalho(ctx, T1(), logoPrancha());
    // legenda
    const n = L.grupos.length, cols = n > 7 ? 2 : 1, linhas = Math.ceil(n / cols);
    let fs = 15; const lh = () => fs * 1.32;
    while (linhas * lh() + 30 > 230 && fs > 10) fs -= 0.5;
    const legH = n ? 30 + linhas * lh() : 0, legTop = PH - 26 - legH;
    if (n){
      ctx.fillStyle = P.texto; ctx.font = `bold 16px ${FONTE}`; ctx.textBaseline = "alphabetic"; ctx.fillText(S.prancha.legendaTitulo || "Descrição de materiais", 40, legTop + 16);
      ctx.font = `${fs}px ${FONTE}`; const colW = (PW - 80) / cols;
      L.grupos.forEach((g, i) => {
        const c = Math.floor(i / linhas), r = i % linhas; let t = `${n2(g.n)} – ${g.texto}`;
        while (ctx.measureText(t).width > colW - 14 && t.length > 4) t = t.slice(0, -2) + "…";
        ctx.fillText(t, 40 + c*colW, legTop + 30 + (r+1)*lh() - 4);
      });
    }
    // planta
    const top = 118, bot = (n ? legTop : PH) - 14, l = 40, rgt = 900;
    const b = bboxPlanta(0), w = Math.max(b.x1-b.x0, 0.5), h = Math.max(b.y1-b.y0, 0.5);
    const margem = 70;
    const s = Math.min((rgt - l - margem*2)/w, (bot - top - margem*2)/h, 200);
    const tx = (l + rgt)/2 - (b.x0+b.x1)/2*s, ty = (top + bot)/2 - (b.y0+b.y1)/2*s;
    _sAtual = s;
    const im = await svgParaImg(planSVG({ W:PW, H:PH, s, rot:0, tx, ty, cotas:true, badges:true, u:1.05 }));
    if (im) ctx.drawImage(im, 0, 0, PW, PH);
    norte(ctx, 940, 190, -S.mapa.rotacao, "seta");
    await desenharLogo(ctx);
  } else {
    cabecalho(ctx, idx === 1 ? (S.prancha.t2 || "Local do evento") : (S.prancha.t3 || "Local do evento – Disposição dos materiais"), logoPrancha());
    cabecalhoLocal(ctx);
    const z = idx === 1 ? S.prancha.zoomGeral : zoomDet();
    const [clat, clng] = idx === 1 ? [S.evento.lat, S.evento.lng] : centroCroquiLatLng();
    await desenharMapa(ctx, 0, MAPA_Y, PW, PH - MAPA_Y, clat, clng, z);
    const [cx, cy] = projetar(clat, clng, z), [ax, ay] = projetar(S.evento.lat, S.evento.lng, z);
    const px = PW/2 + (ax - cx), py = MAPA_Y + (PH - MAPA_Y)/2 + (ay - cy);
    const s = 1 / mPorPx(S.evento.lat, z);
    ctx.save(); ctx.beginPath(); ctx.rect(0, MAPA_Y, PW, PH - MAPA_Y); ctx.clip();
    if (idx === 1 || s < 3){
      const q = 26; ctx.fillStyle = P.ponto; ctx.strokeStyle = escurecer(P.ponto); ctx.lineWidth = 1.5;
      const [qx, qy] = idx === 1 ? [px, py] : [PW/2, MAPA_Y + (PH - MAPA_Y)/2];
      ctx.fillRect(qx - q/2, qy - q/2, q, q); ctx.strokeRect(qx - q/2, qy - q/2, q, q);
    } else {
      _sAtual = s;
      const im = await svgParaImg(planSVG({ W:PW, H:PH, s, rot:S.mapa.rotacao, tx:px, ty:py, cotas:false, badges:true, u:0.8 }));
      if (im) ctx.drawImage(im, 0, 0, PW, PH);
    }
    ctx.restore();
    escala(ctx, S.evento.lat, z); norte(ctx, 960, 212, 0, "selo"); atribuicao(ctx);
    await desenharLogo(ctx);
  }
  return cv;
}
const NOMES_PRANCHA = ["Croqui (planta com legenda)", "Localização do evento", "Disposição dos materiais no local"];
let geracao = 0;
async function renderPranchas(){
  if (aba !== "prancha") return;
  const box = $("#pranchas"); const minha = ++geracao;
  if (!box.children.length){
    box.innerHTML = NOMES_PRANCHA.map((t, i) => `<div class="slide-wrap" id="sw${i}"><div class="slide-cab"><label class="chk" style="margin:0"><input type="checkbox" data-inc="${i}"> <strong>${i+1}. ${t}</strong></label><span class="esp"></span>
      ${i ? `<span class="zoom-ctl">Aproximação <button class="btn peq" data-z="${i}" data-d="-0.5" aria-label="Afastar">−</button><output id="zo${i}"></output><button class="btn peq" data-z="${i}" data-d="0.5" aria-label="Aproximar">+</button>${i === 2 ? `<button class="btn peq" data-zauto="2">Auto</button>` : ""}</span>` : ""}</div><canvas width="1000" height="750"></canvas></div>`).join("");
    box.querySelectorAll("[data-inc]").forEach(c => c.onchange = () => { S.prancha.inc[+c.dataset.inc] = c.checked; c.closest(".slide-wrap").classList.toggle("fora", !c.checked); salvarLocal(); });
    box.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { const i = +b.dataset.z, d = +b.dataset.d; if (i === 1) S.prancha.zoomGeral = Math.max(12, Math.min(21.5, S.prancha.zoomGeral + d)); else S.prancha.zoomDetalhe = Math.max(14, Math.min(22, zoomDet() + d)); salvarLocal(); renderPranchas(); });
    box.querySelectorAll("[data-zauto]").forEach(b => b.onclick = () => { S.prancha.zoomDetalhe = null; salvarLocal(); renderPranchas(); });
  }
  box.querySelectorAll("[data-inc]").forEach(c => { c.checked = S.prancha.inc[+c.dataset.inc] !== false; c.closest(".slide-wrap").classList.toggle("fora", !c.checked); });
  const zo1 = $("#zo1"), zo2 = $("#zo2"); if (zo1) zo1.textContent = S.prancha.zoomGeral; if (zo2) zo2.textContent = zoomDet() + (S.prancha.zoomDetalhe == null ? " auto" : "");
  for (let i = 0; i < 3; i++){
    const cv = await desenharPrancha(i, 1); if (minha !== geracao) return;
    const alvo = box.querySelector(`#sw${i} canvas`); alvo.getContext("2d").drawImage(cv, 0, 0);
  }
}
function nomeArquivo(){ return "croqui-" + (S.evento.titulo || "evento").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }
function baixarBlob(blob, nome){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
async function baixarPDF(){
  if (!window.jspdf) return toast("A biblioteca de PDF não carregou. Verifique a internet e recarregue.");
  const inc = [0,1,2].filter(i => S.prancha.inc[i] !== false); if (!inc.length) return toast("Marque ao menos uma prancha.");
  toast("Gerando PDF…");
  try {
    const pdf = new window.jspdf.jsPDF({ orientation:"landscape", unit:"pt", format:[720, 540] });
    for (let j = 0; j < inc.length; j++){
      const cv = await desenharPrancha(inc[j], 2.2);
      if (j) pdf.addPage([720, 540], "landscape");
      pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 720, 540);
    }
    pdf.save(nomeArquivo() + ".pdf"); toast("PDF pronto.");
  } catch(e){ console.error(e); toast("Não foi possível gerar o PDF: o mapa bloqueou a exportação ou houve um erro. Tente de novo."); }
}
async function baixarPNGs(){
  const inc = [0,1,2].filter(i => S.prancha.inc[i] !== false); if (!inc.length) return toast("Marque ao menos uma prancha.");
  try {
    for (const i of inc){ const cv = await desenharPrancha(i, 2.2); const blob = await new Promise(r => cv.toBlob(r, "image/png")); baixarBlob(blob, `${nomeArquivo()}-${i+1}.png`); await new Promise(r => setTimeout(r, 400)); }
    toast("Imagens prontas.");
  } catch(e){ console.error(e); toast("Não foi possível gerar as imagens."); }
}

/* ---------- Projeto: novo, abrir, salvar ---------- */
let novoArmado = 0;
$("#b-novo").onclick = () => {
  const b = $("#b-novo");
  if (Date.now() - novoArmado > 4000){ novoArmado = Date.now(); b.textContent = "Clique de novo para apagar tudo"; b.classList.add("perigo"); setTimeout(() => { b.textContent = "Novo croqui"; b.classList.remove("perigo"); }, 4000); return; }
  marcar(); const e = S.evento;
  S = exemplo(); S.itens = []; S.evento = { titulo:"Novo evento", local:"Nome do local", lat:e.lat, lng:e.lng, logo:e.logo };
  selecionar([]); novoArmado = 0; b.textContent = "Novo croqui"; b.classList.remove("perigo"); tudo(); toast("Croqui em branco. O logotipo e o ponto do mapa foram mantidos.");
};
$("#b-salvar").onclick = () => { baixarBlob(new Blob([JSON.stringify(S, null, 2)], { type:"application/json" }), nomeArquivo() + ".json"); toast("Projeto salvo. Use “Abrir projeto” para continuar depois."); };
$("#b-abrir").onclick = () => $("#f-abrir").click();
$("#f-abrir").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const o = JSON.parse(t); if (!o.itens) throw 0; marcar(); S = normalizar(o); selecionar([]); tudo(); if (aba === "planta") ajustarVista(); toast("Projeto aberto."); } catch(_){ toast("Esse arquivo não é um projeto de croqui."); } }); e.target.value = ""; };
$("#b-desfazer").onclick = desfazer;

let tToast;
function toast(msg){ let t = $(".toast"); if (!t){ t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => t.hidden = true, 3200); }

/* ---------- Início ---------- */
try { if (window.self !== window.top) $("#aviso-iframe").hidden = false; } catch(e){ $("#aviso-iframe").hidden = false; }
aplicarTema(); renderLib(); renderProps();
requestAnimationFrame(() => { ajustarVista(); });
})();
