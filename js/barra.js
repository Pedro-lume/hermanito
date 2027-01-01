// A faixa do Stockfish no alto do tabuleiro: avaliação e as três melhores linhas. É a mesma em todos os exercícios e na análise.
import { $, esc, fig, jogo, joga, motor, S, salva, exata, nPecas } from './nucleo.js';

export const chanceB = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
export const vistas = new Map(), chaveF = f => f.split(' ').slice(0, 4).join(' '); // o que o motor já disse de cada posição
export const MINS = [20, 22, 24], minimo = () => Math.max(20, S.prefs.anprof?.v || 20); // abaixo disso a resposta ainda muda muito; não vale mostrar
export const boa = v => !!v && (v.prof >= minimo() || v.fim);
const num = cp => (cp < 0 ? '−' : cp > 0 ? '+' : '') + Math.abs(cp / 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const notaBr = cp => Math.abs(cp) > 9000 ? `${cp < 0 ? '−' : ''}M${10000 - Math.abs(cp)}` : num(cp); // sempre do ponto de vista das brancas
const numera = (fen, us, max) => { const h = jogo(fen); let n = +h.fen().split(' ')[5] || 1, b = h.turn() === 'b', t = ''; for (const [i, u] of us.slice(0, max).entries()) { const m = joga(h, u); if (!m) break; t += (!b ? `<i>${n}.</i> ` : i ? '' : `<i>${n}...</i> `) + fig(esc(m.san)) + ' '; if (b) n++; b = !b; } return t.trim(); };

let aberta = false, f = null, ant = null, para = null, linhas = null, prof = 0, indo = 0, acabou = false, ex = null, quadro = 0, ouve = null, toca = null, sai = null, tenta = 0;
const caixa = () => $('#mot'), br = cp => f.split(' ')[1] === 'w' ? cp : -cp;
const solta = () => { para?.(); para = null; clearTimeout(tenta); };
// Nada aparece antes da profundidade mínima. O motor vai em etapas: a melhor linha (bem mais rápido), a posição anterior, para julgar o lance feito, e as três linhas.
function pensa() {
  solta(); if (!aberta || !f) return; const eu = f, g = jogo(f), c = vistas.get(chaveF(f)), n = Math.min(3, g.moves().length); linhas = boa(c) ? c.L : null; prof = linhas ? c.prof : 0; indo = 0; acabou = g.isGameOver(); pinta(); if (acabou) return;
  const fila = []; if (!boa(c)) fila.push([f, 1, 0]); if (ant && !boa(vistas.get(chaveF(ant)))) fila.push([ant, 1, 0]); if (!(boa(c) && c.fim && c.L.length >= n)) fila.push([f, 3, 30000]);
  const segue = () => {
    const x = fila.shift(); if (!x) { acabou = true; return pinta(); } const [q, multi, ms] = x; indo = 0;
    para = motor.aoVivo(q, { multi, min: minimo(), ms, cortou: () => { clearTimeout(tenta); tenta = setTimeout(() => aberta && f === eu && pensa(), 250); }, aviso: (L, p, fim) => {
      if (!aberta || f !== eu) return solta(); if (q === f) indo = p; const v = vistas.get(chaveF(q));
      if ((p >= minimo() || fim) && (!v || p >= v.prof || (L.length > v.L.length && p >= minimo()))) { vistas.set(chaveF(q), { L, prof: p, fim: fim && (multi === 3 || n < 2) }); if (q === f) { linhas = L; prof = p; } }
      const t = Date.now(); if (fim || t - quadro > 180) { quadro = t; pinta(); } if (fim) segue();
    } });
  }; segue();
}
const PAL = { 1: 'ganha', 0: 'empata', '-1': 'perde' };
function pinta() {
  const x = caixa(); if (!aberta || !x || !f) return; const g = jogo(f), fim = g.isCheckmate() ? (g.turn() === 'w' ? -10000 : 10000) : g.isGameOver() ? 0 : null, certo = ex && fim === null ? br(ex.r) : null;
  const cp = fim ?? (linhas ? br(linhas[0].cp) : null), w = certo !== null ? 50 + 50 * certo : cp === null ? 50 : chanceB(cp), quem = v => v > 0 ? 'brancas ganham' : v < 0 ? 'pretas ganham' : 'empate';
  $('.aval', x).classList.toggle('pensa', cp === null && certo === null); $('.aval u', x).style.width = w + '%';
  $('#mo-n', x).textContent = fim !== null ? (g.isCheckmate() ? 'Mate' : 'Empate') : certo === 0 ? '0,0' : cp === null ? '' : notaBr(cp);
  $('#mo-t', x).innerHTML = fim !== null ? '' : certo !== null ? `<b>Tabela exata: ${quem(certo)}</b>${certo && ex.mate ? `, mate em ${ex.mate}` : ''}` : cp === null ? (indo ? `Calculando ${indo}/${minimo()}` : 'Abrindo…') : `Prof. ${prof}${acabou ? '' : '…'}`;
  x.querySelectorAll('[data-an]').forEach((b, i) => { const l = fim === null && linhas?.[i], us = l && l.pv.split(' '), t = l && ex?.lances?.[us[0]]; b.disabled = !l; b.innerHTML = l ? `<b>${t !== undefined && t !== null ? PAL[t] : notaBr(br(l.cp))}</b><span>${numera(f, us, 10)}</span>` : ''; });
  ouve?.({ linhas, cp, fim });
}
export const barra = {
  aberta: () => aberta,
  // aoTocar(uci): toque numa linha; aoOuvir: a cada atualização; aoFechar: botão de fechar
  abre({ aoTocar, aoOuvir, aoFechar } = {}) {
    toca = aoTocar || null; ouve = aoOuvir || null; sai = aoFechar || null; const x = caixa(); if (!aberta) { aberta = true; f = null; } document.body.classList.add('com-motor'); x.hidden = false;
    x.innerHTML = `<div class="mo-c"><div class="aval" role="img" aria-label="Chance das brancas"><u></u></div><b id="mo-n"></b><span id="mo-t"></span><button id="mo-x" aria-label="Fechar o Stockfish">×</button></div><div class="mo-l">${[0, 1, 2].map(i => `<button data-an="${i}" disabled></button>`).join('')}</div>`;
    x.querySelectorAll('[data-an]').forEach((b, i) => b.onclick = () => linhas?.[i] && toca?.(linhas[i].pv.split(' ')[0])); $('#mo-x', x).onclick = () => { const s = sai; barra.fecha(); s?.(); };
  },
  fecha() { solta(); aberta = false; f = null; ouve = toca = sai = null; document.body.classList.remove('com-motor'); const x = caixa(); if (x) { x.hidden = true; x.innerHTML = ''; } },
  poe(fen, anterior = null) { if (!aberta || !/k/.test(fen.split(' ')[0]) || !/K/.test(fen.split(' ')[0])) return; if (f === fen && ant === anterior) return pinta(); f = fen; ant = anterior; ex = null; if (nPecas(fen) <= 7) exata(fen).then(r => { if (f === fen && r) { ex = r; pinta(); } }); pensa(); },
  refaz: () => { if (f) pensa(); }, espera: solta, melhor: () => linhas?.[0]?.pv.split(' ')[0] || null, exato: () => ex
};
export const querBarra = v => { if (v !== undefined) { S.prefs.mot = { v, t: Date.now() }; salva('prefs'); } return S.prefs.mot?.v || 0; };
