// Partidas-modelo: jogue os lances do mestre, com o porquê de cada momento decisivo.
import { $, esc, fig, json, jogo, joga, uci, legais, completaLance, motor, S, salva, marca, conta, espera, aoTopo, INI_FEN } from './nucleo.js';
import { chance } from './partidas.js';
import { texto } from './teoria.js';
import { analisar } from './analise.js';

export const modelos = () => json('modelos');
export const feitaM = id => S.prefs['modelo:' + id]?.v || null;
export async function proximoModelo() { const l = await modelos(); return l.find(m => !feitaM(m.id)) || [...l].sort((a, b) => S.prefs['modelo:' + a.id].t - S.prefs['modelo:' + b.id].t)[0]; }
export async function abreModelo(m, tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), g = jogo(INI_FEN), us = [], sans = []; tab.livre = false; tab.pre = tab.semDicas = tab.aoMarcar = null; let ocupado = true, fase = 'intro', msg = '', cls = '', nota = '', pontos = 0, max = 0, iguais = 0, pre = null, aj = false; tab.bloq = () => ocupado && fase !== 'fim'; tab.aoJogar = null;
  const todos = (() => { const h = jogo(INI_FEN); return m.l.split(' ').map(s => { const x = h.move(s); return { san: x.san, u: uci(x) }; }); })(), ate = m.ate || todos.length, ult = () => { const h = g.history({ verbose: true }).at(-1); return h ? [h.from, h.to] : null; };
  const anda = () => { const t = todos[us.length]; joga(g, t.u); us.push(t.u); sans.push(t.san); return m.n[us.length] || ''; }; // m.n: comentário depois do lance de número (meio-lance) n
  while (us.length < m.de) anda(); tab.mostra(g.fen(), { modo: 'normal', lado: m.cor, ult: ult(), seco: true });
  const lista = () => sans.map((s, i) => `${i % 2 ? '' : `<b>${i / 2 + 1}.</b> `}${fig(esc(s))}`).join(' ');
  const des = () => {
    if (!vivo()) return; const nl = (us.length >> 1) + 1;
    painel.innerHTML = `<header><p class="sub">${esc(m.quem)} · ${esc(m.onde)}</p><h2>${esc(m.nome)}</h2></header>${fase === 'intro' ? `<p class="licao">${texto(m.intro)}</p><p class="mini">Você joga de ${m.cor === 'w' ? 'brancas' : 'pretas'}, no lugar de ${esc(m.heroi)}. O mesmo lance do mestre vale 3 pontos; um lance quase tão bom vale 2 ou 1.</p>` : ''}
      ${fase === 'joga' ? `<p class="pede"><b>${nl}${g.turn() === 'w' ? '.' : '...'} O que ${esc(m.heroi)} jogou?</b></p>` : ''}<div class="msg ${cls}" role="status">${msg}</div>${nota ? `<div class="bloco"><p class="licao">${texto(nota)}</p></div>` : ''}
      ${fase === 'fim' ? `<p class="ideia"><b>Para levar:</b> ${texto(m.regra)}</p>` : ''}<div><p class="lances corre">${lista()}</p></div>
      <div class="acoes">${fase === 'intro' ? '<button class="pri" id="mo-i">Começar</button><button id="mo-x">Sair</button>' : fase === 'joga' ? '<button id="mo-s">Mostrar</button><button id="mo-x">Sair</button>' : fase === 'viu' ? '<button class="pri" id="mo-p">Continuar</button><button id="mo-a">Analisar</button>' : fase === 'fim' ? '<button class="pri" id="mo-f">Concluir</button><button id="mo-a">Analisar</button><button id="mo-r">De novo</button>' : ''}</div>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#mo-i', () => { aoTopo(); turno(); }); c('#mo-p', segue); c('#mo-x', () => aoFim(false, true)); c('#mo-f', () => aoFim(true)); c('#mo-r', () => abreModelo(m, tela, aoFim)); c('#mo-s', () => revela(0, 'O lance foi')); c('#mo-a', () => analisar(tela, { fen: INI_FEN, lances: todos.map(t => t.u), k: us.length, lado: m.cor, titulo: `${m.nome}, ${m.quem}` })); const cx = $('.corre', painel); if (cx) cx.scrollTop = cx.scrollHeight;
  };
  const turno = () => { aj = false; fase = 'joga'; msg = nota = cls = ''; ocupado = false; pre = motor.analisa(g.fen(), { prof: 20, ms: 20000 }).catch(() => null); des(); tab.pinta(); };
  const revela = (p, t) => { if (fase !== 'joga') return; ocupado = true; if (aj) { p = 0; t = 'Com ajuda, não soma. O lance foi'; } pontos += p; max += 3; if (p === 3) iguais++; const n = anda(); tab.mostra(g.fen(), { lado: m.cor, ult: ult() }); msg = `${t} ${fig(esc(sans.at(-1)))}. ${p ? `+${p}` : ''}`; cls = p ? 'bom' : 'mau'; nota = n; fase = 'viu'; des(); };
  const segue = async () => {
    if (us.length >= ate) return acaba(); fase = 'rival'; msg = nota = ''; des(); await espera(250); if (!vivo()) return; const n = anda(); tab.mostra(g.fen(), { lado: m.cor, ult: ult() }); if (us.length >= ate) { nota = n; return acaba(); } turno(); if (n) { nota = n; des(); }
  };
  const acaba = () => { while (us.length < todos.length) anda(); fase = 'fim'; tab.aoJogar = null; const pc = Math.round(pontos / Math.max(1, max) * 100), v = feitaM(m.id)?.pc || 0; S.prefs['modelo:' + m.id] = { v: { pc: Math.max(pc, v) }, t: Date.now() }; salva('prefs'); marca('modelo'); conta(pc >= 50); tab.mostra(g.fen(), { lado: m.cor, ult: ult() }); msg = `${pontos} de ${max} pontos. ${iguais} lance${iguais === 1 ? '' : 's'} igua${iguais === 1 ? 'l' : 'is'} ao do mestre.${pc > v && v ? ' Melhor que da última vez.' : ''}`; cls = 'bom'; nota = m.fim || ''; des(); };
  tab.destinos = c => ocupado || fase !== 'joga' ? [] : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || fase !== 'joga') return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return; if (u === todos[us.length].u) return revela(3, 'Igual ao mestre:');
    ocupado = true; const f = g.fen(), h = jogo(f), x = joga(h, u); tab.mostra(h.fen(), { lado: m.cor, ult: [x.from, x.to], seco: true }); msg = 'O motor compara…'; cls = ''; des(); let q = 99;
    try { const o = await pre || await motor.analisa(f, { prof: 20, ms: 20000 }), r = h.isCheckmate() ? 10000 : h.isGameOver() ? 0 : -(await motor.analisa(h.fen(), { prof: 20, ms: 20000 })).cp; q = chance(o.cp) - chance(r); } catch { } if (!vivo() || fase !== 'joga') return; await espera(200);
    const p = q < 3 ? 2 : q < 7 ? 1 : 0; revela(p, `${fig(esc(x.san))} ${p === 2 ? 'também é forte. O mestre preferiu' : p ? 'serve, mas é menos preciso. O lance foi' : q > 90 ? '. O lance foi' : 'piora a posição. O lance foi'}`);
  };
  tela.motor?.({ livre: () => fase !== 'joga' || aj, pronto: () => fase !== 'rival' && (fase !== 'joga' || !ocupado), usa: () => { aj = true; }, onde: () => ({ fen: INI_FEN, lances: fase === 'fim' || fase === 'viu' ? todos.map(t => t.u) : us, k: us.length, lado: m.cor, titulo: `${m.nome}, ${m.quem}` }) });
  des();
}
