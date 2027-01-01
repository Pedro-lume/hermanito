// Minhas partidas: os seus erros viram exercícios, cada um com a refutação e a melhor linha.
import { $, esc, fig, json, jogo, joga, uci, legais, completaLance, motor, S, salva, marca, conta, hoje, maisDias, espera, aoTopo, APP, Chess, sobePassos, quem, jogosNuvem, INI_FEN } from './nucleo.js';
import { chanceB as chance } from './barra.js';
import { texto } from './teoria.js';

/* ---------- avaliação ---------- */
// Chance prática de ganhar, em %, pela fórmula pública do Lichess (cp de quem interessa).
export { chance };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const saldo = (g, cor) => g.board().flat().reduce((s, p) => p ? s + (p.color === cor ? 1 : -1) * VAL[p.type] : s, 0);
// Joga uma linha e devolve os lances em notação, o saldo de material na última pausa e se acaba em mate.
function linha(fen, us, cor) {
  const g = jogo(fen), sans = [], ini = saldo(g, cor); let fim = 0;
  us.forEach((u, i) => { const m = joga(g, u); if (!m) return; sans.push(m.san); const prox = us[i + 1]; if (!prox || !g.get(prox.slice(2, 4))) fim = saldo(g, cor) - ini; });
  return { sans, dif: fim, mate: g.isCheckmate(), g };
}
const numera = (fen, sans) => { const p = fen.split(' '); let n = +p[5] || 1, b = p[1] === 'b'; return sans.map((s, i) => { const t = (!b ? `${n}. ` : i ? '' : `${n}... `) + s; if (b) n++; b = !b; return t; }).join(' '); };
const depois = (fen, u) => { const g = jogo(fen); joga(g, u); return g.fen(); };
const oQue = d => d >= 8 ? 'a dama' : d >= 5 ? 'uma torre' : d >= 3 ? 'uma peça' : d >= 2 ? 'dois pontos de material' : 'um peão';
// Tipo do erro e explicação automática, usada quando não há comentário escrito.
export function analisaErro(m, cor) {
  const r = linha(m.fen, [m.u, ...m.ref], cor), b = linha(m.fen, m.pv, cor), jog = `{${r.sans[0]}}`, curta = s => numera(m.fen, s.map(x => `{${x}}`));
  if (r.mate) return { tipo: 'mate', t: `${jog} permite mate: ${curta(r.sans)}.` };
  if (b.mate) return { tipo: 'ganho', t: `Havia mate: ${curta(b.sans)}.` };
  if (r.dif <= -2 && r.dif <= b.dif - 2) return { tipo: 'material', t: `${jog} perde ${oQue(-r.dif)}: ${curta(r.sans.slice(0, 5))}.` };
  if (b.dif >= 2 && b.dif >= r.dif + 2) return { tipo: 'ganho', t: `Dava para ganhar ${oQue(b.dif)}: ${curta(b.sans.slice(0, 5))}.` };
  return { tipo: 'posicao', t: `${jog} derruba a sua chance de ${m.w}% para ${Math.max(0, m.w - m.q)}%, sem perda na hora. O rival responde ${numera(depois(m.fen, m.u), r.sans.slice(1, 4).map(x => `{${x}}`))}. Mais forte era ${curta(b.sans.slice(0, 5))}.` };
}
export const TIPOS_ERRO = { material: 'Perder material', ganho: 'Deixar passar um ganho', mate: 'Permitir mate', posicao: 'Dano que só aparece depois' };
const REGRA = { material: 'Antes de soltar a peça: o que o rival captura ou ataca depois deste lance?', ganho: 'Faça a ronda antes de cada lance: xeques, capturas, ameaças.', mate: 'A segurança do rei vem antes de qualquer plano.', posicao: 'Compare dois candidatos: qual é a melhor resposta do rival a cada um?' };

/* ---------- dados: as partidas que vieram com a página e as importadas ---------- */
const FAMILIA = [['Alekhine', 'Alekhine'], ['Ruy-Lopez', 'Rui Lopes'], ['Scandinavian', 'Escandinava'], ['Caro-Kann', 'Caro-Kann'], ['Sicilian', 'Siciliana'], ['French', 'Francesa'], ['Slav', 'Eslava'], ['Semi-Slav', 'Eslava'], ['Pirc', 'Pirc'], ['Owens', 'Owen'], ['Queens-Pawn', 'Peão da dama'], ['Indian-Game', 'Peão da dama'], ['Italian', 'Italiana'], ['Petrov', 'Petrov'], ['Kings-Pawn', 'Peão do rei'], ['Philidor', 'Philidor'], ['Russian-Game', 'Petrov'], ['Scotch', 'Escocesa'], ['Four-Knights', 'Quatro cavalos'], ['Vienna', 'Vienense'], ['English', 'Inglesa'], ['Dutch', 'Holandesa'], ['Indian', 'Defesas índias'], ['Queens-Gambit', 'Gambito da dama'], ['Catalan', 'Catalã'], ['Grünfeld', 'Defesas índias'], ['Grunfeld', 'Defesas índias'], ['Benoni', 'Defesas índias'], ['Modern-Defense', 'Pirc'], ['Kings-Gambit', 'Gambito do rei'], ['Reti', 'Réti'], ['Réti', 'Réti'], ['Zukertort', 'Réti'], ['Kings-Knight', 'Peão do rei'], ['London', 'Peão da dama']];
export const familia = url => (FAMILIA.find(([k]) => String(url).split('/').pop().replace(/['’]/g, '').replace(/\s+/g, '-').includes(k)) || [0, 'Outras'])[1];
let base = null;
export const SITES = { chess: { nome: 'chess.com', url: u => `https://www.chess.com/member/${u}` }, lichess: { nome: 'Lichess', url: u => `https://lichess.org/@/${u}` } };
export const contas = () => Object.keys(SITES).map(s => ({ site: s, user: quem()?.[s] })).filter(c => c.user); // usuários que o app acompanha
export const temJogos = () => !APP || !!jogosNuvem().partidas?.length || Object.values(S.jogos).some(x => x?.mv);
export const noSite = link => /lichess\.org/.test(link || '') ? 'Lichess' : 'chess.com';
export const perfil = { estado: '' };
// As que o robô do usuário analisou (repositório privado) e as que este aparelho buscou ou importou, sem repetir.
export async function partidas() {
  if (!APP) base ??= json('partidas').catch(e => { base = null; throw e; }); // dentro do Claude, as partidas vêm com a página, que é privada
  const v = new Set(); return [...(APP ? jogosNuvem().partidas || [] : await base), ...Object.values(S.jogos).filter(x => x?.mv)].filter(p => !v.has(p.id) && v.add(p.id)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.o || 0) - (a.o || 0));
}
export const linkAnalise = (fen, cor) => `https://lichess.org/analysis/standard/${fen.replace(/ /g, '_')}?color=${cor === 'b' ? 'black' : 'white'}`;
export const chaveErro = (p, m) => `${p.id}:${m.k}`;
export async function acharErro(k) { const [id, n] = k.split(':'), p = (await partidas()).find(x => x.id === id), m = p?.mom.find(x => x.k === +n); return m ? { p, m } : null; }
// Erro novo: o mais caro das partidas mais recentes, de qualquer ritmo.
export async function proximoErro() {
  const l = await partidas(), novos = l.flatMap((p, i) => p.mom.filter(m => !S.erros[chaveErro(p, m)]).map(m => ({ p, m, v: m.q - i * .6 + (p.d > maisDias(-8) ? 30 : 0) }))); // partida da última semana passa na frente
  return novos.sort((a, b) => b.v - a.v)[0] || null;
}
const PASSOS_E = [3, 14, 45];
export const errosVencidos = () => Object.entries(S.erros).filter(([, x]) => x.venc && x.venc <= hoje()).map(([k]) => k);
function anota(k, limpo) { const x = S.erros[k], passo = limpo ? (x?.passo ?? 0) + 1 : 0; S.erros[k] = { n: (x?.n || 0) + 1, passo, venc: passo < PASSOS_E.length ? maisDias(PASSOS_E[passo]) : '', t: Date.now() }; salva('erros'); }

/* ---------- um erro como exercício ---------- */
const situacao = c => c >= 80 ? 'Você estava ganhando' : c >= 60 ? 'Você estava melhor' : c > 40 ? 'Estava equilibrado' : c > 20 ? 'Você estava pior, mas vivo' : 'Você estava em apuros';
const ritmo = tc => tc >= 86400 ? 'por correspondência' : tc >= 600 ? 'rápida' : tc >= 180 ? 'blitz' : 'bullet';
export async function abreErro(p, m, tela, { aoFim, revisao, sub } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), g = jogo(m.fen), cor = g.turn(), a = analisaErro(m, cor), k = chaveErro(p, m);
  let tent = 0, fim = false, ocupado = false, msg = '', cls = '', aba = 'pv', passo = 0; const jogado = jogo(m.fen), sanJ = joga(jogado, m.u).san, melhor = jogo(m.fen), sanM = joga(melhor, m.pv[0]).san;
  tab.livre = false; tab.pre = tab.semDicas = null; tab.bloq = () => ocupado; tab.mostra(m.fen, { modo: 'normal', lado: cor, seco: true, ult: m.a ? [m.a.slice(0, 2), m.a.slice(2, 4)] : null });
  const pos = () => { const us = aba === 'pv' ? m.pv : [m.u, ...m.ref], h = jogo(m.fen), sans = [], f = [{ fen: m.fen }]; us.forEach(u => { const x = joga(h, u); if (x) { sans.push(x.san); f.push({ fen: h.fen(), ult: [x.from, x.to] }); } }); return { sans, f }; };
  const vai = n => { const { f } = pos(); passo = Math.max(0, Math.min(f.length - 1, n)); tab.mostra(f[passo].fen, { lado: cor, ult: f[passo].ult }); des(); };
  const des = () => {
    const { sans } = pos(), n0 = +m.fen.split(' ')[5], b0 = cor === 'b';
    painel.innerHTML = `<header><p class="sub">${esc(sub || (revisao ? 'Seu erro · revisão' : 'Seu erro'))} · contra ${esc(p.adv)}, ${ritmo(p.tc)}, lance ${n0}</p>${fim ? `<h2>${tent <= 1 && cls === 'bom' ? 'Certo' : 'Para rever'}</h2>` : `<p class="pede"><b>Jogam as ${cor === 'w' ? 'brancas' : 'pretas'}: você.</b> ${situacao(m.w)}. O lance da partida custou caro.${relTxt(relogioDe(p, m.k))} O que é melhor?</p>`}</header>
      <div class="msg ${cls}" role="status">${msg}</div>
      ${fim ? `<div class="bloco"><p class="licao">${texto(m.t || a.t)}</p><p class="ideia"><b>Para levar:</b> ${texto(m.r || REGRA[a.tipo])}</p><div class="chips" role="group"><button data-aba="pv" aria-pressed="${aba === 'pv'}">Melhor: ${fig(esc(sanM))}</button><button data-aba="ref" aria-pressed="${aba === 'ref'}">Na partida: ${fig(esc(sanJ))}</button></div>
      <p class="lances">${sans.map((s, i) => { const nn = n0 + ((i + (b0 ? 1 : 0)) >> 1), br = (i + (b0 ? 1 : 0)) % 2 === 0; return `${br ? `<b>${nn}.</b> ` : i ? '' : `<b>${nn}...</b> `}<button class="ln${i + 1 === passo ? ' on' : ''}" data-k="${i + 1}">${fig(esc(s))}</button>`; }).join(' ')}</p><div class="passos"><button data-k="0" aria-label="Início">|‹</button><button data-k="${passo - 1}" aria-label="Anterior">‹</button><button data-k="${passo + 1}" aria-label="Seguinte">›</button><button data-k="99" aria-label="Fim">›|</button></div></div>` : ''}
      <div class="acoes">${fim ? '<button class="pri" id="ep">Próximo</button>' : '<button id="es">Ver solução</button>'}${p.link && fim ? `<a class="bt" target="_blank" rel="noopener" href="${esc(p.link)}">Partida no ${noSite(p.link)}</a>` : ''}</div>`; sobePassos(painel);
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#ep', () => aoFim(cls === 'bom')); c('#es', () => { tent = 9; msg = 'Siga a linha abaixo, lance a lance.'; cls = 'mau'; fecha(); });
    painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => vai(+b.dataset.k)); painel.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; vai(1); });
  };
  const fecha = () => { fim = true; tab.aoJogar = null; const limpo = cls === 'bom' && tent <= 1; conta(limpo); anota(k, limpo); marca('erros_meus'); if (cls !== 'bom') { aba = 'pv'; vai(1); } else des(); };
  tab.destinos = c => ocupado || fim ? [] : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || fim) return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return; tent++; const h = jogo(m.fen), x = joga(h, u); tab.mostra(h.fen(), { lado: cor, ult: [x.from, x.to] });
    let bom = m.ok.includes(u) || h.isCheckmate();
    if (!bom && u !== m.u) { // lance fora da lista: o motor julga na hora
      ocupado = true; msg = 'O motor confere…'; cls = ''; des();
      try { const [r, o] = [await motor.analisa(m.fen, { prof: 20, ms: 20000, so: [u] }), await motor.analisa(m.fen, { prof: 20, ms: 20000 })]; bom = chance(o.cp) - chance(r.cp) <= 5; } catch { } if (!vivo()) return; ocupado = false;
    }
    if (bom) { msg = u === m.pv[0] ? `${fig(esc(x.san))} é o lance do motor.` : `${fig(esc(x.san))} também serve.`; cls = 'bom'; await espera(150); return vivo() && fecha(); }
    msg = u === m.u ? `${fig(esc(x.san))} foi o que você jogou na partida.` : `${fig(esc(x.san))} não resolve.`; cls = 'mau'; des();
    if (tent >= 2) return fecha(); msg += ' Mais uma tentativa: comece pelas ameaças do rival.'; des(); ocupado = true; await espera(650); if (!vivo()) return; ocupado = false; tab.mostra(m.fen, { lado: cor, seco: true, marcas: { [para]: 'ruim' } });
  };
  tela.motor?.({ fim: () => fim, livre: () => fim || tent > 0, pronto: () => fim || !ocupado, usa: () => { tent = 1; }, volta: () => { msg = 'Com o Stockfish, este volta em 3 dias.'; cls = 'mau'; des(); }, onde: () => ({ fen: m.fen, lances: fim ? (aba === 'pv' ? m.pv : [m.u, ...m.ref]) : [], k: fim ? passo : 0, lado: cor, titulo: `Contra ${p.adv}, lance ${+m.fen.split(' ')[5]}` }) });
  des(); tab.pinta();
}

/* ---------- a partida inteira ---------- */
export async function abrePartida(p, tela, sair, { palpite } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), us = p.mv.split(' '), g = new Chess(), f = [{ fen: g.fen() }], sans = []; tab.aoJogar = null; tab.livre = false;
  for (const u of us) { const m = joga(g, u); if (!m) break; sans.push(m.san); f.push({ fen: g.fen(), ult: [m.from, m.to] }); }
  let i = 0, fase = palpite ? 'palpite' : 'livre', msg = '', aj = false; const mom = new Set(p.mom.map(m => m.k)), W = p.ev.map(cp => p.cor === 'w' ? chance(cp) : 100 - chance(cp));
  let pior = 0, queda = 0; for (let k = 0; k < sans.length; k++) if ((k % 2 === 0) === (p.cor === 'w') && W[k] - W[k + 1] > queda) { queda = W[k] - W[k + 1]; pior = k; }
  const nl = k => `${(k >> 1) + 1}${k % 2 ? '...' : '.'} ${fig(esc(sans[k]))}`;
  const des = () => {
    const pts = W.map((w, k) => `${(k / Math.max(1, W.length - 1) * 100).toFixed(1)},${(40 - w * .4).toFixed(1)}`).join(' ');
    painel.innerHTML = `<div class="passos topo-p"><button data-k="0" aria-label="Início">|‹</button><button data-k="${i - 1}" aria-label="Anterior">‹</button><button data-k="${i + 1}" aria-label="Seguinte">›</button><button data-k="999" aria-label="Fim">›|</button></div>${fase === 'palpite' ? '<p class="pede"><b>Em que lance seu a partida virou?</b> Pare no lance e confirme. Só depois o motor responde.</p>' : ''}<header><p class="sub">${p.d.split('-').reverse().join('/')} · ${ritmo(p.tc)} · ${p.cor === 'w' ? 'brancas' : 'pretas'} · ${esc(p.fam)}</p><h2>${p.res === 1 ? 'Vitória' : p.res ? 'Empate' : 'Derrota'} contra ${esc(p.adv)}</h2></header>
      ${fase === 'palpite' ? '' : `<svg class="graf" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Sua chance de ganhar ao longo da partida"><path d="M0 20H100" class="meio"/><polyline points="${pts}"/><path d="M${(i / Math.max(1, W.length - 1) * 100).toFixed(1)} 0V40" class="cur"/></svg><p class="mini">Sua chance de ganhar${i < W.length ? `: ${Math.round(W[i])}%` : ''}. Os lances marcados viraram exercício.</p>`}
      <div class="msg ${msg ? 'bom' : ''}" role="status">${msg}</div>
      <div><p class="lances corre">${sans.map((s, k) => `${k % 2 ? '' : `<b>${k / 2 + 1}.</b> `}<button class="ln${k + 1 === i ? ' on' : ''}${fase === 'livre' && mom.has(k) ? ' err' : ''}" data-k="${k + 1}">${fig(esc(s))}</button>`).join(' ')}</p></div>
      <div class="acoes">${fase === 'palpite' ? `<button class="pri" id="pv" ${i && ((i - 1) % 2 === 0) === (p.cor === 'w') ? '' : 'disabled'}>${i && ((i - 1) % 2 === 0) === (p.cor === 'w') ? `Virou em ${nl(i - 1)}` : 'Pare num lance seu'}</button>` : `<button class="pri" id="ptr" ${p.mom.length ? '' : 'disabled'}>${p.mom.length ? `Treinar ${p.mom.length === 1 ? 'o erro' : `os ${p.mom.length} erros`} desta partida` : 'Nenhum erro grave'}</button>`}<button id="px">${sair[0]}</button></div>`;
    painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => vai(+b.dataset.k)); const c = (q, h) => { const x = $(q, painel); if (x) x.onclick = h; }; c('#px', () => sair[1](false));
    c('#pv', () => { const k = i - 1, perto = Math.abs(k - pior) <= 3; conta(perto && !aj); fase = 'livre'; msg = queda < 10 ? 'Nenhum lance seu foi decisivo sozinho: a posição piorou aos poucos.' : k === pior ? `Na mosca: ${nl(pior)} custou ${Math.round(queda)} pontos de chance.` : `O lance mais caro foi ${nl(pior)}: ${Math.round(queda)} pontos de chance. ${perto ? 'Você chegou perto.' : `O seu palpite, ${nl(k)}, custou ${Math.max(0, Math.round(W[k] - W[k + 1]))}.`}`; vai(pior + 1); });
    c('#ptr', () => { let n = 0; const roda = () => { if (n >= p.mom.length) return sair[1](true); const m = p.mom[n++]; aoTopo(); abreErro(p, m, tela, { aoFim: roda, sub: `Erro ${n} de ${p.mom.length}` }); }; roda(); });
    const on = $('.ln.on', painel), cx = $('.corre', painel); if (on) cx.scrollTop = on.offsetTop - cx.offsetTop - 40;
  };
  const vai = k => { i = Math.max(0, Math.min(sans.length, k)); tab.mostra(f[i].fen, { modo: 'normal', lado: p.cor, ult: f[i].ult }); des(); };
  tela.motor?.({ fim: () => fase === 'livre', livre: () => fase === 'livre' || aj, usa: () => { aj = true; }, onde: () => ({ fen: INI_FEN, lances: us, k: i, lado: p.cor, titulo: `Contra ${p.adv}` }) });
  vai(palpite ? 0 : i);
}
// A derrota mais recente ainda não revista
export async function derrotaPendente() { const l = (await partidas()).filter(p => p.res === 0 && p.mv.split(' ').length > 30); return l.find(p => !S.prefs['revi:' + p.id]) || l[0] || null; }
export const marcaRevista = id => { S.prefs['revi:' + id] = { v: 1, t: Date.now() }; salva('prefs'); };

/* ---------- importar PGN ---------- */
const eu = l => { const n = {}; l.forEach(h => ['White', 'Black'].forEach(c => n[h[c]] = (n[h[c]] || 0) + 1)); return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]; };
export const lePGN = txt => txt.replace(/\r/g, '').split(/\n(?=\[Event )/).filter(b => /\[White /.test(b)).map(b => { const h = Object.fromEntries([...b.matchAll(/^\[(\w+) "(.*)"\]$/gm)].map(x => [x[1], x[2]])), g = new Chess(); try { g.loadPgn(b); } catch { return null; } return (h.Variant && h.Variant !== 'Standard') || h.Rules || h.Result === '*' || (h.SetUp && h.FEN) ? null : { h, ms: g.history({ verbose: true }).map(uci), clk: [...b.matchAll(/%clk (\d+):(\d+):([\d.]+)/g)].map(x => +x[1] * 3600 + +x[2] * 60 + +x[3]) }; }).filter(Boolean);
// Segundos que você gastou em cada lance seu, a partir do relógio que vem no arquivo.
export function temposDe({ h, ms, clk }, cor) {
  const [b, inc = 0] = String(h.TimeControl || '').split('/').pop().split('+').map(Number); if (!b || !clk?.length || Math.abs(clk.length - ms.length) > 1 || b >= 86400) return {}; const r = []; let ant = b;
  for (let i = cor === 'w' ? 0 : 1; i < clk.length; i += 2) { r.push(Math.max(0, Math.round(ant - clk[i] + inc))); ant = clk[i]; } return { tp: r.join(','), ...(inc ? { inc } : {}) };
}
const medianaT = l => [...l].sort((a, b) => a - b)[l.length >> 1] || 0;
// Como estava o relógio naquele erro: pressa, apuro de tempo ou erro com tempo de sobra.
export function relogioDe(p, k) {
  if (!p.tp) return null; const t = p.tp.split(',').map(Number), i = k >> 1, s = t[i]; if (s === undefined) return null; const resta = Math.round(p.tc + (p.inc || 0) * i - t.slice(0, i).reduce((a, b) => a + b, 0)), med = medianaT(t.slice(5)) || 5; if (resta < 0) return null;
  return { s, resta, tipo: resta < Math.max(15, p.tc * .08) ? 'apuro' : s <= Math.max(2, med * .6) ? 'pressa' : s >= med * 2.5 ? 'pensou' : 'normal' };
}
export const TIPOS_REL = { pressa: 'Com pressa, tendo tempo', apuro: 'Já no apuro do relógio', normal: 'No ritmo normal', pensou: 'Depois de pensar bastante' };
const relTxt = r => r ? ` Você gastou ${r.s} s neste lance, com ${r.resta >= 60 ? `${r.resta / 60 | 0} min` : `${r.resta} s`} no relógio.` : '';
// Analisa uma partida e devolve o registro pronto. mot: qualquer motor com analisa(fen, {ms, so}). Devolve null se interrompida.
export async function analisaPartida({ h, ms, clk }, nome, mot, { rapido = 110, fundo = 20000, aviso = () => { }, vivo = () => true } = {}) {
  const cor = h.White === nome ? 'w' : 'b', g = new Chess(), ev = [], an = [];
  for (let k = 0; k <= ms.length; k++) {
    aviso((k >> 1) + 1); if (g.isGameOver()) { ev.push(g.isCheckmate() ? (g.turn() === 'w' ? -10000 : 10000) : 0); break; }
    const a = await mot.analisa(g.fen(), { ms: rapido }); if (!vivo()) return null; ev.push(g.turn() === 'w' ? a.cp : -a.cp); an.push({ fen: g.fen(), pv: (a.pv || a.best).split(' ').slice(0, 8) }); if (ms[k]) joga(g, ms[k]);
  }
  const W = ev.map(c => cor === 'w' ? chance(c) : 100 - chance(c)), mom = [], top = [];
  for (let k = 0; k + 1 < W.length; k++) if ((k % 2 === 0) === (cor === 'w') && W[k] - W[k + 1] >= 12 && W[k] >= 15 && an[k].pv[0] !== ms[k]) mom.push({ k, q: W[k] - W[k + 1] });
  for (const x of mom.sort((a, b) => b.q - a.q).slice(0, 5)) { // confere com mais tempo antes de virar exercício
    const f = an[x.k].fen, r = await mot.analisa(f, { prof: 20, ms: fundo }), j = await mot.analisa(f, { prof: 20, ms: fundo, so: [ms[x.k]] }); if (!vivo()) return null; const d = chance(r.cp) - chance(j.cp); if (d < 10) continue;
    top.push({ k: x.k, fen: f, a: ms[x.k - 1], u: ms[x.k], ok: [r.best], pv: (r.pv || r.best).split(' ').slice(0, 8), ref: (j.pv || '').split(' ').filter(Boolean).slice(1, 9), q: Math.round(d), w: Math.round(chance(r.cp)) });
  }
  return { ...temposDe({ h, ms, clk }, cor), id: idDe(h), d: (h.UTCDate || h.Date || '').replace(/\./g, '-'), o: +(h.UTCTime || '').replace(/:/g, '') || 0, tc: h.TimeControl === '-' ? 86400 : +String(h.TimeControl).split('/').pop().split('+')[0] || 600, cor, adv: cor === 'w' ? h.Black : h.White, res: h.Result === '1/2-1/2' ? .5 : (h.Result === '1-0') === (cor === 'w') ? 1 : 0, fam: familia(h.ECOUrl || h.Opening), link: linkDe(h), elo: +(cor === 'w' ? h.WhiteElo : h.BlackElo) || 0, mv: ms.join(' '), ev: ev.map(c => Math.max(-1500, Math.min(1500, c))), mom: top.sort((a, b) => a.k - b.k) };
}
const guardaJogo = p => { S.jogos[p.id] = { ...p, t: Date.now() }; const v = Object.values(S.jogos).filter(x => x.mv).sort((a, b) => a.t - b.t); for (const x of v.slice(0, Math.max(0, v.length - 150))) S.jogos[x.id] = { t: Date.now() }; salva('jogos'); };
export async function importa(txt, aviso, vivo, max = 25) {
  const lidas = lePGN(txt); if (!lidas.length) throw Error('Não encontrei partidas nesse texto. Ele precisa começar com [Event "..."].');
  const nome = lidas.flatMap(x => [x.h.White, x.h.Black]).find(n => contas().some(c => c.user === n.toLowerCase())) || (lidas.length > 1 ? eu(lidas.map(x => x.h)) : lidas[0].h.White), ja = new Set((await partidas()).map(p => p.id)), novas = lidas.filter(x => x.ms.length > 7 && !ja.has(idDe(x.h)) && ja.add(idDe(x.h))).sort((a, b) => (b.h.UTCDate + b.h.UTCTime > a.h.UTCDate + a.h.UTCTime ? 1 : -1)).slice(0, max); let n = 0;
  let achou = 0; for (const x of lidas) { const k = idDe(x.h), y = S.jogos[k]; if (y?.mv && !y.tp) { const t = temposDe(x, y.cor); if (t.tp) { S.jogos[k] = { ...y, ...t, t: y.t + 1 }; achou++; } } } if (achou) salva('jogos'); // completa as antigas com o tempo por lance, sem analisar de novo
  for (const p of novas) { const r = await analisaPartida(p, nome, motor, { aviso: l => aviso(`Partida ${n + 1} de ${novas.length}: lance ${l}`), vivo }); if (!r) break; guardaJogo(r); n++; }
  return { n, nome };
}
/* Busca nos perfis ao abrir o app. No chess.com, um arquivo por mês; no Lichess, as últimas partidas. */
export const mesPGN = (user, i = 0) => { const d = new Date(), x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); return `https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/${x.getUTCFullYear()}/${String(x.getUTCMonth() + 1).padStart(2, '0')}/pgn`; };
export const lichessPGN = (user, max = 12) => `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&perfType=bullet,blitz,rapid,classical,correspondence&opening=true&clocks=true&evals=false`;
const texto1 = async (url, opts, vazio404) => { const r = await fetch(url, opts); if (r.status === 404 && vazio404) return ''; if (!r.ok) throw Error(r.status); return r.text(); };
async function baixa({ site, user }) {
  if (site === 'lichess') return texto1(lichessPGN(user), { headers: { Accept: 'application/x-chess-pgn' } });
  const primeira = !(await partidas()).some(p => noSite(p.link) === 'chess.com'); let t = await texto1(mesPGN(user), {}, true); if (primeira) t += '\n\n' + await texto1(mesPGN(user, 1), {}, true); return t; // na primeira vez traz também o mês passado; um pedido por vez
}
export async function buscaPerfil(avisa = () => { }) {
  const l = contas(); if (!APP || !l.length || perfil.estado === 'buscando') return 0; perfil.estado = 'buscando'; perfil.passo = ''; avisa(); let n = 0; const falhas = [];
  for (const c of l) try { const t = await baixa(c); if (/\[Event /.test(t)) n += (await importa(t, s => { perfil.passo = `${SITES[c.site].nome}: ${s[0].toLowerCase()}${s.slice(1)}`; avisa(); }, () => true, 8)).n; } catch (e) { falhas.push(SITES[c.site].nome); }
  perfil.estado = falhas.length ? 'falha' : 'ok'; perfil.falhas = falhas; perfil.passo = ''; perfil.agora = Date.now(); avisa(n); return n;
}
// Confere se o usuário existe e estima o nível pela nota de rápidas (ou blitz). A nota do Lichess costuma ficar acima, daí o desconto.
export async function consulta({ chess, lichess }) {
  let nota = 0; const pega = async (url, nome) => { let r; try { r = await fetch(url); } catch { throw Error(`Não consegui falar com o ${nome}. Você pode informar a nota.`); } if (r.status === 404) throw Error(`Não encontrei esse usuário no ${nome}.`); if (!r.ok) throw Error(`O ${nome} não respondeu. Você pode informar a nota.`); return r.json(); };
  if (chess) { const s = await pega(`https://api.chess.com/pub/player/${encodeURIComponent(chess)}/stats`, 'chess.com'); nota = s.chess_rapid?.last?.rating || s.chess_blitz?.last?.rating || s.chess_bullet?.last?.rating || 0; }
  if (lichess) { const p = (await pega(`https://lichess.org/api/user/${encodeURIComponent(lichess)}`, 'Lichess')).perfs || {}, x = [p.rapid, p.blitz, p.classical, p.bullet].find(y => y?.games > 5); nota ||= x ? x.rating - 250 : 0; }
  return { nota };
}
export const linkDe = h => h.Link || (/lichess\.org\/\w{8}/.test(h.Site || '') ? h.Site : '');
export const idDe = h => /lichess\.org/.test(linkDe(h)) ? 'li' + linkDe(h).match(/lichess\.org\/(\w{8})/)[1] : (String(h.Link || '').match(/([0-9a-f-]+)$/)?.[1] || `${h.Date}${h.White}${h.Black}`).slice(0, 13).replace(/:/g, '');
