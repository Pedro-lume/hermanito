// Desafios contra o Stockfish: ganhar a posição ganha, segurar a ruim, partida livre e a escalada contra o relógio.
import { $, esc, fig, jogo, joga, uci, legais, completaLance, motor, json, csv, S, salva, marca, conta, nota, minhaNota, espera, aoTopo, quem, inicial, INI_FEN, pensaRival, exata, nPecas } from './nucleo.js';
import { partidas, chance } from './partidas.js';
import { abreProblema, lancesMeus } from './problemas.js';
import { analisar, julgaLance } from './analise.js';
import { respostaRival } from './finais.js';

export const FORCAS = [1320, 1500, 1700, 1900, 2100, 2300, 2600, 0]; // 0 = força total
export const nomeForca = i => FORCAS[i] ? String(FORCAS[i]) : 'força total';
const parte = () => FORCAS.slice(0, -1).reduce((m, f, i, l) => Math.abs(f - minhaNota()) < Math.abs(l[m] - minhaNota()) ? i : m, 0), VIDAS = 3;
// Segurar é treino de defesa: contra um rival que erra de propósito, qualquer coisa segura. Acima de 1400, o padrão é a força total; abaixo, dois degraus acima da sua nota.
const inicio = t => t !== 'segurar' ? parte() : minhaNota() >= 1400 ? FORCAS.length - 1 : Math.min(FORCAS.length - 2, parte() + 2);
const est = t => { const x = S.prefs['desafio:' + t]?.v; return x && (t !== 'segurar' || x.f) ? x : { nivel: inicio(t), v: x?.v || 0, seq: 0, f: 1 }; }; // f: a força do “segurar” foi refeita na versão 17
export const estado = est;
const grava = (t, v) => { S.prefs['desafio:' + t] = { v, t: Date.now() }; salva('prefs'); };
export const mudaForca = (t, d) => { const e = est(t); grava(t, { ...e, nivel: Math.max(0, Math.min(FORCAS.length - 1, e.nivel + d)), seq: 0 }); };
const TIPO = {
  ganhar: { nome: 'Ganhe a posição ganha', pede: 'Você está ganhando. Leve até o fim.' },
  segurar: { nome: 'Segure a posição', pede: 'Você está pior, mas dá para segurar.' }
};
const LANCES = 20, CORACAO = n => `<span class="vidas" role="img" aria-label="${n} vida${n === 1 ? '' : 's'}">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

/* ---------- posições: primeiro as das suas partidas, depois o banco conferido pelo motor ---------- */
async function lista(tipo, fam) {
  const jq = (await json('jogue').catch(() => ({})));
  if (fam) { const q = (jq[fam]?.[tipo] || []).map(x => ({ ...x, txt: `De ${x.txt}` })); if (q.length >= 4) return q; } // família com poucas posições usa o banco geral
  const r = [];
  for (const p of await partidas()) {
    if (p.res === 1) continue; const W = p.ev.map(c => p.cor === 'w' ? chance(c) : 100 - chance(c)), us = p.mv.split(' '); let k = -1;
    for (let i = 16; i < W.length - 1; i++) { if ((i % 2 === 0) !== (p.cor === 'w')) continue; if (tipo === 'ganhar' ? W[i] >= 80 && W[i] <= 98 : W[i] >= 24 && W[i] <= 38) { k = i; if (tipo === 'segurar') break; } }
    if (k < 0) continue; const g = jogo(INI_FEN); for (const u of us.slice(0, k)) if (!joga(g, u)) break; if (!g.isGameOver()) r.push({ id: `${p.id}:${k}`, fen: g.fen(), txt: `Da sua partida contra ${p.adv}, ${p.d.slice(8)}/${p.d.slice(5, 7)}, lance ${(k >> 1) + 1}`, meu: 1 });
  }
  const b = await json('desafios'), nv = quem()?.nivel; const banco = tipo === 'ganhar' ? (nv === 'ini' ? b.facil : [...b.ganhar, ...(nv === 'med' ? b.facil : []), ...Object.values(jq).flatMap(x => x.ganhar || [])]) : Object.values(jq).flatMap(x => x.segurar || []);
  return [...r, ...banco.map(x => ({ ...x, txt: x.txt ? (x.mate ? x.txt : `De ${x.txt}`) : 'De uma partida do Lichess' }))];
}
async function proxima(tipo, fam) { const l = await lista(tipo, fam), n = x => S.prefs['des:' + x.id]; const novas = l.filter(x => !n(x)); if (novas.length) { const m = novas.filter(x => x.meu), bs = quem()?.nivel === 'ini' && novas.find(x => x.mate); return bs || (m.length ? m[0] : novas[Math.random() * novas.length | 0]); } return l.sort((a, b) => (n(a).v - n(b).v) || (n(a).t - n(b).t))[0]; }
export async function quantos(tipo) { const l = await lista(tipo); return { meus: l.filter(x => x.meu && !S.prefs['des:' + x.id]).length, total: l.length }; }

/* ---------- o desafio ---------- */
export async function abreDesafio(tipo, tela, aoFim, pos, fam) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), T = TIPO[tipo]; painel.innerHTML = `<header><p class="sub">${T.nome}</p></header><p>Escolhendo a posição…</p>`; tab.aoJogar = null;
  let p = pos || await proxima(tipo, fam); if (!vivo()) return; const e0 = est(tipo), elo = FORCAS[e0.nivel], us = [], sans = []; let g = jogo(p.fen), cor = g.turn();
  let vidas = VIDAS, meus = 0, fim = false, ocupado = true, msg = '', cls = '', ult = null, antes = null, bons = 0, iguais = 0, w0 = null, w = null, comeco = false, ajuda = false, fundo = 0;
  tab.livre = false; tab.pre = tab.semDicas = tab.aoMarcar = null; tab.bloq = () => ocupado && !fim; tab.mostra(p.fen, { modo: 'normal', lado: cor, seco: true });
  const des = () => {
    if (!vivo()) return;
    painel.innerHTML = `<div class="topo-p placar2">${CORACAO(vidas)}<span>${tipo === 'segurar' ? `<b>${meus}</b> de ${LANCES} lances` : `Chance <b>${w === null ? '–' : Math.round(w) + '%'}</b>`}</span><span>Motor <b>${nomeForca(e0.nivel)}</b>${fundo ? ` <small>prof. ${fundo}</small>` : ''}</span></div>
      <header><p class="sub">${T.nome}</p>${fim ? `<h2>${fim}</h2>` : `<p class="pede"><b>Jogam as ${cor === 'w' ? 'brancas' : 'pretas'}: você.</b> ${comeco ? '' : T.pede}</p>`}</header><div class="msg ${cls}" role="status">${msg}</div>
      ${comeco ? '' : `<p class="mini">${esc(p.txt)}. Cada erro que custa caro tira uma vida e volta o lance. ${tipo === 'segurar' ? `Resista ${LANCES} lances, empate ou iguale.` : p.mate ? 'Leve até o mate.' : 'Dê mate ou chegue a uma vantagem decisiva.'}</p>`}
      ${sans.length ? `<p class="lances">${sans.map((s, i) => { const x = i + (cor === 'b' ? 1 : 0), n = +p.fen.split(' ')[5] || 1; return `${x % 2 ? (i ? '' : `<b>${n}...</b> `) : `<b>${n + (x >> 1)}.</b> `}${fig(esc(s))}`; }).join(' ')}</p>` : ''}
      <div class="acoes">${fim ? `<button class="pri" id="dp">Continuar</button><button id="dr">Tentar de novo</button><button id="dn">Outra</button>` : '<button id="dx">Desistir</button>'}</div>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#dp', () => aoFim(true)); c('#dn', () => { aoTopo(); abreDesafio(tipo, tela, aoFim, null, fam).catch(falha); }); c('#dr', () => { aoTopo(); abreDesafio(tipo, tela, aoFim, p, fam).catch(falha); }); c('#dx', () => acaba(false, 'Você desistiu', 'Analise onde a posição escapou, ou tente de novo.'));
  };
  const falha = () => { if (vivo()) { ocupado = false; msg = 'O motor não respondeu. Tente o lance de novo.'; cls = 'mau'; des(); } };
  const acaba = (ok, tit, m) => {
    if (fim) return; fim = tit; tab.aoJogar = null; msg = m; cls = ok ? 'bom' : 'mau'; conta(ok); marca('desafio'); S.prefs['des:' + p.id] = { v: ok ? vidas : 0, t: Date.now() };
    if (ajuda) { msg += ' Com ajuda: a força do motor não muda.'; salva('prefs'); return des(); }
    const e = est(tipo), seq = ok ? Math.max(0, e.seq) + 1 : Math.min(0, e.seq) - 1; let nivel = e.nivel; if (seq >= 2 && nivel < FORCAS.length - 1) { nivel++; msg += ` O motor sobe para ${nomeForca(nivel)}.`; } if (seq <= -2 && nivel > 0 && FORCAS[nivel]) { // força total é escolha sua: não desce sozinha
       nivel--; msg += ` O motor desce para ${nomeForca(nivel)}.`; } grava(tipo, { f: 1, v: e.v + (ok ? 1 : 0), nivel, seq: nivel !== e.nivel ? 0 : seq }); des();
  };
  const mede = async f => (await motor.analisa(f, { prof: 20, ms: 20000 }));
  const olha = async () => { antes = await mede(g.fen()); if (!vivo() || fim) return; w = chance(antes.cp); w0 ??= w; ocupado = false; des(); tab.pinta(); };
  tab.destinos = c => ocupado || fim ? [] : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || fim) return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return; ocupado = true; comeco = true; const ini = g.fen(), ant = ult, m = joga(g, u); ult = [m.from, m.to]; tab.mostra(g.fen(), { lado: cor, ult, seco: true }); msg = 'O motor confere…'; cls = ''; des();
    try {
      antes ??= await mede(ini); const dep = g.isCheckmate() ? 10000 : g.isGameOver() ? 0 : u === antes.best ? antes.cp : -(await mede(g.fen())).cp; if (!vivo() || fim) return; const j = julgaLance(antes.cp, dep), empate = g.isDraw();
      if ((j.q >= (tipo === 'segurar' ? 9 : 11) || (tipo === 'ganhar' && empate)) && u !== antes.best && !(tipo === 'segurar' && empate)) {
        vidas--; msg = `${fig(esc(m.san))} custa caro: a chance cai de ${Math.round(chance(antes.cp))}% para ${Math.round(chance(dep))}%.`; cls = 'mau';
        if (!vidas) { us.push(u); sans.push(m.san); w = chance(dep); return acaba(false, 'Acabaram as vidas', msg + ' Veja na análise o que havia de melhor.'); }
        msg += ' Volte e procure outro.'; g.undo(); ult = ant; des(); await espera(900); if (!vivo() || fim) return; tab.mostra(ini, { lado: cor, ult: ant, seco: true, marcas: { [para]: 'ruim' } }); ocupado = false; return;
      }
      us.push(u); sans.push(m.san); meus++; w = chance(dep); msg = j.q >= 6 ? `${fig(esc(m.san))} serve, mas havia melhor.` : ''; cls = '';
      if (g.isCheckmate()) return acaba(true, 'Mate', 'Posição ganha, partida ganha.'); if (empate) return acaba(tipo === 'segurar', tipo === 'segurar' ? 'Empate seguro' : 'Empatou', tipo === 'segurar' ? 'Era isso que a posição permitia.' : 'A vitória escapou.');
      bons = dep >= 850 ? bons + 1 : 0; iguais = dep >= -25 ? iguais + 1 : 0;
      if (tipo === 'ganhar') { if (!p.mate && bons >= 2 && meus >= 4) return acaba(true, 'Decidido', `A chance passou de ${Math.round(w0)}% para ${Math.round(w)}%. Dali em diante, é só não ter pressa.`); if (w < 58) return acaba(false, 'A vantagem sumiu', `A chance foi de ${Math.round(w0)}% para ${Math.round(w)}%, sem um erro único. Falta de plano também custa.`); if (meus >= 45) return acaba(w >= 85, w >= 85 ? 'Vantagem mantida' : 'Faltou concluir', 'Foram 45 lances. Procure trocar peças e criar um peão passado.'); }
      else { if (dep <= -420 || w < w0 - 20) return acaba(false, 'A posição caiu', 'Ela piorou aos poucos. Na análise, procure o momento em que faltou uma troca ou um contra-ataque.'); if (iguais >= 3 && meus >= 6) return acaba(true, 'Você igualou', `Em ${meus} lances a desvantagem sumiu.`); if (meus >= LANCES) return acaba(true, 'Você segurou', `${LANCES} lances de resistência com ${Math.round(w)}% de chance.`); }
      des(); const r = !elo && nPecas(g.fen()) <= 7 && await exata(g.fen()) ? { best: await respostaRival(g.fen(), null, g), prof: 0 } : await motor.analisa(g.fen(), pensaRival(elo)); if (!vivo() || fim) return; fundo = elo ? 0 : r.prof; const x = joga(g, r.best); us.push(uci(x)); sans.push(x.san); ult = [x.from, x.to]; tab.mostra(g.fen(), { lado: cor, ult });
      if (g.isCheckmate()) return acaba(false, 'Mate do motor', 'Na análise, volte alguns lances e use “Ver ameaça”.'); if (g.isDraw()) return acaba(tipo === 'segurar', 'Empate', tipo === 'segurar' ? 'Era isso que a posição permitia.' : 'A vitória escapou.'); des(); await olha();
    } catch (er) { console.error(er); if (!vivo() || fim) return; if (g.turn() !== cor) { g.undo(); if (us.at(-1) === u) { us.pop(); sans.pop(); meus--; } ult = ant; tab.mostra(ini, { lado: cor, ult: ant, seco: true }); } else antes = null; falha(); }
  };
  tela.motor?.({ fim: () => !!fim, livre: () => !!fim || ajuda, pronto: () => !!fim || !ocupado, usa: () => { ajuda = true; }, volta: () => { msg = 'Com ajuda: a força do motor não muda desta vez.'; cls = ''; des(); }, onde: () => ({ fen: p.fen, lances: us, k: fim ? 0 : us.length, lado: cor, titulo: T.nome }) });
  msg = 'O motor está avaliando…'; des(); try {
    // Confere a posição antes de começar: nem já perdida, nem já igual. As que não servem ficam de fora.
    for (let i = 0; i < 5 && !pos; i++) { antes = await mede(p.fen); if (!vivo()) return; const c = antes.cp, bom = tipo === 'ganhar' ? c >= 170 : c <= -40 && c >= -230; if (p.mate || bom) break; S.prefs['des:' + p.id] = { v: 9, t: Date.now() }; salva('prefs'); p = await proxima(tipo, fam); if (!vivo()) return; g = jogo(p.fen); cor = g.turn(); tab.mostra(p.fen, { modo: 'normal', lado: cor, seco: true }); }
    await olha(); msg = ''; des(); } catch { if (vivo()) { msg = 'O motor não abriu. Recarregue o app.'; cls = 'mau'; des(); } }
}

/* ---------- partida livre: da posição inicial ou do fim de uma linha do repertório ---------- */
export function abrePartidaLivre(tela, aoFim, { fen = INI_FEN, us: feitos = [], cor = 'w', nivel, titulo = 'Partida contra o motor' } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), g = jogo(fen), us = [], sans = []; for (const u of feitos) { const m = joga(g, u); if (!m) break; us.push(u); sans.push(m.san); }
  const nv = nivel ?? est('livre').nivel, elo = FORCAS[nv]; let fundo = 0, ocupado = false, fim = '', msg = '', cls = ''; tab.livre = false; tab.pre = tab.semDicas = tab.aoMarcar = null; tab.bloq = () => ocupado && !fim;
  const guarda = () => { S.prefs.livre = { v: fim ? null : { fen, us: [...us], cor, nivel: nv, titulo }, t: Date.now() }; salva('prefs'); };
  const ver = ani => { const h = g.history({ verbose: true }).at(-1); tab.mostra(g.fen(), { modo: 'normal', lado: cor, ult: h ? [h.from, h.to] : null, seco: !ani }); };
  const des = () => {
    if (!vivo()) return; painel.innerHTML = `<header><p class="sub">${esc(titulo)} · motor ${nomeForca(nv)}${fundo ? `, profundidade ${fundo}` : ''}</p>${fim ? `<h2>${fim}</h2>` : `<p class="pede"><b>${ocupado ? 'O motor pensa…' : g.inCheck() ? 'Xeque. Sua vez.' : 'Sua vez.'}</b></p>`}</header><div class="msg ${cls}" role="status">${msg}</div><p class="lances corre">${sans.map((s, i) => `${i % 2 ? '' : `<b>${i / 2 + 1}.</b> `}${fig(esc(s))}`).join(' ')}</p>
      <div class="acoes">${fim ? '<button class="pri" id="lp">Analisar a partida</button><button id="lc">Continuar</button><button id="ln">Nova</button>' : '<button id="lx">Abandonar</button><button id="ls">Sair e guardar</button>'}</div>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#lp', () => analisar(tela, { fen, lances: us, k: feitos.length, lado: cor, titulo })); c('#lc', () => aoFim(true)); c('#ln', () => abrePartidaLivre(tela, aoFim, { fen, us: feitos, cor, titulo })); c('#lx', () => acaba('Você abandonou', false)); c('#ls', () => aoFim(false)); const cx = $('.corre', painel); cx.scrollTop = cx.scrollHeight;
  };
  const acaba = (t, ok) => { fim = t; tab.aoJogar = null; marca('desafio'); cls = ok ? 'bom' : ''; msg = ok === null ? '' : ok ? 'Agora veja com o motor onde a partida virou.' : 'Antes de ligar o motor, tente dizer em que lance ela virou.'; guarda(); des(); };
  const checa = () => { if (!g.isGameOver()) return false; g.isCheckmate() ? acaba(g.turn() === cor ? 'Mate do motor' : 'Você deu mate', g.turn() !== cor) : acaba('Empate', null); return true; };
  const rival = async () => { ocupado = true; des(); try { const [a] = await Promise.all([motor.analisa(g.fen(), pensaRival(elo)), espera(450)]); if (!vivo() || fim) return; fundo = elo ? 0 : a.prof; const m = joga(g, a.best); us.push(uci(m)); sans.push(m.san); guarda(); ver(true); ocupado = false; if (!checa()) { des(); tab.pinta(); } } catch { if (vivo()) { ocupado = false; msg = 'O motor não respondeu. A partida está guardada: saia e volte.'; cls = 'mau'; des(); } } };
  tab.destinos = c => ocupado || fim || g.turn() !== cor ? [] : legais(g)(c); tab.aoJogar = async (a, b) => { if (ocupado || fim || g.turn() !== cor) return; const u = await completaLance(tab, g, a, b); if (!u || !vivo()) return; const m = joga(g, u); us.push(u); sans.push(m.san); msg = ''; cls = ''; guarda(); ver(); if (!checa()) rival(); };
  tela.motor?.({ fim: () => !!fim, livre: () => true, pronto: () => !!fim || !ocupado, onde: () => ({ fen, lances: us, k: us.length, lado: cor, titulo }) });
  aoTopo(); ver(); des(); if (!checa() && g.turn() !== cor) rival();
}
export const livrePendente = () => S.prefs.livre?.v || null;

/* ---------- escalada: um tempo por posição, cada acerto sobe a dificuldade ---------- */
export function abreEscalada(tela, aoFim) {
  const { tab, painel } = tela; tela.vez(); tab.aoJogar = null; tab.mostra('r1bqk2r/pppp1Bpp/2n2n2/2b1p1N1/4P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', { modo: 'normal', lado: 'w', seco: true }); const seg = S.prefs.escalada?.v || (inicial() ? 60 : 40), rec = S.prefs['rec:escalada:' + seg]?.v || 0;
  painel.innerHTML = `<header><p class="sub">Contra o relógio</p><h2>Escalada</h2></header><p>Cada posição tem o próprio relógio. Acertou, a próxima é mais difícil. Errou ou o tempo acabou, perde uma vida. São três.</p><div class="acoes"><button class="pri" id="ei">Começar</button><button id="ev">Voltar</button></div><h3>Tempo por posição</h3><div class="chips" role="group">${[20, 40, 60, 90].map(n => `<button data-s="${n}" aria-pressed="${n === seg}">${n} s</button>`).join('')}</div>${rec ? `<p class="mini">Seu recorde com ${seg} s: problema ${rec}.</p>` : ''}<p class="mini">Use o tempo todo: confira a resposta do rival antes de soltar a peça.</p>`;
  painel.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.prefs.escalada = { v: +b.dataset.s, t: Date.now() }; salva('prefs'); abreEscalada(tela, aoFim); }); $('#ev', painel).onclick = () => aoFim(false); $('#ei', painel).onclick = () => roda(tela, aoFim, seg).catch(() => { painel.innerHTML = '<div class="msg mau">Não carregou. Verifique a conexão.</div><div class="acoes"><button class="pri" id="er">Voltar</button></div>'; $('#er', painel).onclick = () => abreEscalada(tela, aoFim); });
}
async function roda(tela, aoFim, seg) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), l = [...await csv('taticas'), ...await csv('mates'), ...await csv('facil')].filter(p => lancesMeus(p) <= 4); if (!vivo()) return;
  let alvo = Math.max(500, nota('tatica').r - 350), vidas = VIDAS, certos = 0, topo = 0, fim = false, t0 = 0, rodada = 0; const falhas = [], usados = new Set(); aoTopo();
  painel.innerHTML = `<div class="topo-p placar2"><span id="es-v">${CORACAO(vidas)}</span><b id="es-t">${seg}</b><span id="es-c">0 certos</span></div><div class="tempo"><u id="es-b"></u></div><p class="pede" id="es-q"></p><p class="mini" id="es-r"></p><div class="acoes"><button id="es-x">Encerrar</button></div>`;
  const acaba = () => {
    if (fim) return; fim = true; clearInterval(rel); if (!vivo()) return; tela.vez(); tab.aoJogar = null; marca('escalada'); const k = 'rec:escalada:' + seg, nv = topo > (S.prefs[k]?.v || 0); if (nv) { S.prefs[k] = { v: topo, t: Date.now() }; salva('prefs'); }
    painel.innerHTML = `<header><p class="sub">Escalada, ${seg} s por posição</p><h2>${topo ? `Você chegou a ${topo}` : 'Nenhuma desta vez'}</h2></header><div class="msg ${nv ? 'bom' : ''}">${certos} ${certos === 1 ? 'acerto' : 'acertos'}. ${nv ? 'Novo recorde.' : ''}</div><div class="acoes"><button class="pri" id="ec">Continuar</button>${falhas.length ? `<button id="ef">Rever ${falhas.length === 1 ? 'o erro' : `os ${falhas.length} erros`}</button>` : ''}<button id="ed">De novo</button></div>`;
    $('#ec', painel).onclick = () => aoFim(true); $('#ed', painel).onclick = () => roda(tela, aoFim, seg); const f = $('#ef', painel); if (f) f.onclick = () => { let i = 0; const n = () => i < falhas.length ? abreProblema('tatica', falhas[i++], tela, { aoFim: n, titulo: `Escalada · erro ${i} de ${falhas.length}` }) : aoFim(true); n(); };
  };
  $('#es-x', painel).onclick = acaba; let responde = null;
  const rel = setInterval(() => { if (!vivo() || fim) return clearInterval(rel); if (!t0) return; const r = Math.max(0, seg - (Date.now() - t0) / 1000), x = $('#es-t', painel); if (!x) return; x.textContent = Math.ceil(r); $('#es-b', painel).style.width = r / seg * 100 + '%'; $('#es-b', painel).className = r < seg * .25 ? 'pouco' : ''; if (r <= 0) responde?.(false); }, 100);
  const prox = () => {
    if (fim || !vivo()) return; const eu = ++rodada, c = l.filter(p => !usados.has(p.id) && Math.abs(p.rating - alvo) <= 60), s = c.length ? c : l.filter(p => !usados.has(p.id)).sort((a, b) => Math.abs(a.rating - alvo) - Math.abs(b.rating - alvo)).slice(0, 12), p = s[Math.random() * s.length | 0]; usados.add(p.id);
    $('#es-q', painel).innerHTML = `<b>Jogam as ${p.fen.split(' ')[1] === 'w' ? 'pretas' : 'brancas'}.</b> Ache o melhor lance.`; $('#es-r', painel).textContent = `Problema ${p.rating}`; const sub = { tab, painel, vez: () => eu, vale: () => !fim && vivo() && rodada === eu };
    responde = async ok => { if (fim || rodada !== eu) return; responde = null; t0 = 0; rodada++; tab.aoJogar = null; if (ok) { certos++; topo = Math.max(topo, p.rating); alvo += 60; } else { vidas--; falhas.push(p); alvo = Math.max(500, alvo - 80); } $('#es-v', painel).innerHTML = CORACAO(vidas); $('#es-c', painel).textContent = `${certos} certo${certos === 1 ? '' : 's'}`; tab.el.classList.add(ok ? 'pisca-ok' : 'pisca-mau'); await espera(280); tab.el.classList.remove('pisca-ok', 'pisca-mau'); if (!vivo() || fim) return; vidas ? prox() : acaba(); };
    t0 = Date.now(); abreProblema('tatica', p, sub, { aoVivo: true, aoFim: ok => rodada === eu && responde?.(ok) });
  };
  prox();
}
