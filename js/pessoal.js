// Repertório de cada um: parte do que a pessoa joga e completa com o que os mestres respondem.
import { S, salva, Chess, jogo, joga, uci, motor, minhaNota } from './nucleo.js';
import { partidas, chance } from './partidas.js';

const chaveP = fen => fen.split(' ').slice(0, 4).join(' ');
/* A árvore de aberturas vem de 41 mil partidas de doze mestres: lance, número de partidas e, entre parênteses, as continuações. */
let arv = null;
const arvore = () => arv ??= fetch('dados/arvore.txt').then(r => { if (!r.ok) throw Error(r.status); return r.text(); }).then(t => {
  let i = 0; const le = () => { const f = new Map(); while (i < t.length && t[i] !== ')') { let j = t.indexOf(' ', i); const m = t.slice(i, j), a = ++j; while (t[j] >= '0' && t[j] <= '9') j++; const n = +t.slice(a, j); i = j; let s = null; if (t[i] === '(') { i++; s = le(); i++; } f.set(m, { n, f: s }); if (t[i] === ',') i++; } return f; };
  return le();
}).catch(e => { arv = null; throw e; });

const PLANO = {
  'Rui Lopes': ['c3 e d4 para o centro; depois cavalo por d2, f1 e g3.', 'Segure e5, faça ...d6 ou ...d5 e ganhe espaço na ala da dama.'], Italiana: ['c3, d3 e d4 no momento certo; o cavalo vai de d2 a f1.', 'Roque, ...d6 e ...a6 para guardar o bispo; ...d5 iguala quando sai.'], Siciliana: ['Espaço e ataque na ala do rei; d5 é a casa-chave.', 'Coluna c e pressão em e4; procure ...d5 ou ...b5.'],
  Francesa: ['Espaço no centro; ataque a base d5 e guarde o bispo bom.', 'Bata em d4 com ...c5 e depois em e5 com ...f6; resolva o bispo de c8.'], 'Caro-Kann': ['Espaço e desenvolvimento; não deixe o bispo de f5 em paz.', 'Bispo para fora antes de ...e6; depois ...c5 contra o centro.'], Escandinava: ['Ganhe tempos na dama e ocupe o centro.', 'Dama segura, ...c6 e bispo para f5 ou g4.'], Pirc: ['Centro e desenvolvimento; e5 na hora certa abre o rei.', 'Bata no centro com ...c5 ou ...e5.'], Alekhine: ['Segure o centro sem exagerar nos peões.', 'Provoque o avanço e ataque os peões por baixo.'],
  Petrov: ['Desenvolva rápido e use a coluna e.', 'Simetria com atividade; recupere e4 na ordem certa.'], Escocesa: ['Centro aberto e peças ativas.', 'Pressione d4 e e4 com o cavalo em f6 e o bispo em c5.'], 'Quatro cavalos': ['Peças ativas; d4 abre o jogo.', 'Desenvolva simples e responda no centro.'], Vienense: ['f4 dá ataque; o bispo vai a c4 ou g2.', 'Cavalo em f6 e ...d5 cedo tiram a graça do ataque.'], 'Gambito do rei': ['Coluna f e desenvolvimento valem o peão.', 'Devolva o peão se isso der desenvolvimento: ...d5 é o recurso.'], Philidor: ['Espaço e desenvolvimento fácil.', 'Posição sólida; procure ...c6 e ...b5, ou ...d5.'],
  'Gambito da dama': ['Pressão em d5; o ataque de minorias com b4-b5 é o plano clássico.', 'Desenvolva, faça ...c5 ou ...dxc4 e resolva o bispo de c8.'], Eslava: ['Recupere c4 e jogue e4 quando puder.', 'Bispo para f5 ou g4 antes de ...e6; depois ...c5 ou ...e5.'], 'Peão da dama': ['Desenvolva em torno de d4 e e5; o cavalo quer e5.', 'Bata com ...c5 e veja se b2 ficou fraco.'], 'Defesas índias': ['Espaço no centro; jogue na ala em que tem mais peões.', 'Bata no centro com ...c5, ...d5 ou ...e5, conforme a estrutura.'], Holandesa: ['Bispo em g2 e ruptura em e4.', 'Controle e4 e jogue na ala do rei.'], Inglesa: ['Controle d5 e avance na ala da dama.', '...e5 dá uma Siciliana invertida; ...d5 abre o jogo.'], Catalã: ['O bispo em g2 pressiona a diagonal longa inteira.', '...dxc4 e ...b5, ou devolva o peão por desenvolvimento.'], Réti: ['Bispo em g2 e pressão em d5.', 'Ocupe o centro com ...d5 e ...c6.']
};
export const planoDe = (fam, cor) => PLANO[fam]?.[cor === 'w' ? 0 : 1] || 'Desenvolva as peças, faça o roque e só depois escolha uma ruptura no centro.';

/* Família da abertura pelos primeiros lances, também quando a ordem muda. */
export function famDe(sans) {
  const W = new Set(sans.slice(0, 11).filter((_, i) => i % 2 === 0)), B = new Set(sans.slice(0, 11).filter((_, i) => i % 2)), [a, b, c] = sans;
  if (a === 'e4') {
    if (b !== 'e5') return { c5: 'Siciliana', e6: 'Francesa', c6: 'Caro-Kann', d5: 'Escandinava', Nf6: 'Alekhine', d6: 'Pirc', g6: 'Pirc' }[b] || 'Outras';
    if (c === 'f4') return 'Gambito do rei'; if (c === 'Nc3') return 'Vienense'; if (c === 'Bc4') return 'Italiana'; if (c !== 'Nf3') return 'Peão do rei'; if (sans[3] === 'Nf6') return 'Petrov'; if (sans[3] === 'd6') return 'Philidor'; return { Bb5: 'Rui Lopes', Bc4: 'Italiana', d4: 'Escocesa', Nc3: 'Quatro cavalos' }[sans[4]] || 'Peão do rei';
  }
  if (W.has('d4') && W.has('c4')) { if (B.has('f5')) return 'Holandesa'; if (B.has('g6') || B.has('b6') && !B.has('d5') || B.has('Bb4') || B.has('c5') && !B.has('d5')) return 'Defesas índias'; if (B.has('d5')) return B.has('c6') && !B.has('Be7') ? 'Eslava' : W.has('g3') ? 'Catalã' : 'Gambito da dama'; return W.has('g3') && B.has('e6') ? 'Catalã' : 'Defesas índias'; }
  if (a === 'd4') return b === 'f5' ? 'Holandesa' : 'Peão da dama'; return a === 'c4' ? 'Inglesa' : a === 'Nf3' ? 'Réti' : 'Outras';
}

const QTD = () => (n => n < 1200 ? 8 : n < 1600 ? 13 : n < 2000 ? 18 : n < 2300 ? 24 : 30)(minhaNota()), FUNDO = () => (n => n < 1200 ? 12 : n < 1600 ? 15 : n < 2000 ? 18 : 24)(minhaNota());
export async function gera(respostas = S.prefs.represp?.v || {}) {
  const [T, js] = [await arvore(), await partidas()], linhas = [], grupos = [];
  for (const cor of ['w', 'b']) {
    const meus = new Map(), deles = new Map(); let tot = 0;
    for (const p of js) if (p.cor === cor) { tot++; const g = new Chess(); for (const [k, u] of p.mv.split(' ').slice(0, 24).entries()) { const eu = g.turn() === cor, ch = chaveP(g.fen()), m = joga(g, u); if (!m) break; const M = eu ? meus : deles, x = M.get(ch) || M.set(ch, new Map()).get(ch), y = x.get(m.san) || { n: 0, pts: 0 }; y.n++; y.pts += p.res; x.set(m.san, y); } }
    // Melhor primeiro: abre sempre o ramo mais provável, até completar o número de linhas.
    const abertos = [{ sans: [], no: { f: T }, p: 1 }], prontas = [], q = QTD(), fundo = FUNDO(); let voltas = 0;
    while (abertos.length && voltas++ < 4000) {
      abertos.sort((a, b) => b.p - a.p); const x = abertos.shift(); if (prontas.length >= q && x.p < prontas.at(-1).p) continue; const g = new Chess(); x.sans.forEach(s => g.move(s)); const eu = g.turn() === cor, f = x.no?.f, d = x.sans.length, ch = chaveP(g.fen());
      const fecha = () => { let s = x.sans; if ((s.length % 2 === 1) !== (cor === 'w')) s = s.slice(0, -1); if (s.length >= 6) prontas.push({ ...x, sans: s }); };
      if (d >= fundo) { fecha(); continue; }
      if (eu) {
        const my = [...(meus.get(ch) || [])].sort((a, b) => b[1].n - a[1].n), tm = my.reduce((a, b) => a + b[1].n, 0), livro = f && [...f].sort((a, b) => b[1].n - a[1].n), esc = d === 0 ? respostas.w : d === 1 && cor === 'b' ? respostas[x.sans[0]] : null;
        let s = my[0] && (my[0][1].n >= 2 || !livro) && my[0][1].n / tm >= .4 ? my[0][0] : esc && f?.has(esc) ? esc : livro?.[0]?.[0]; const usa = my.find(m => m[0] === s)?.[1]; if (!s) { fecha(); continue; }
        abertos.push({ sans: [...x.sans, s], no: f?.get(s), p: x.p, fora: x.fora || (usa && !f?.has(s) ? { d, s } : null), tem: Math.max(x.tem || 0, usa ? d : 0) }); continue;
      }
      const dl = deles.get(ch) || new Map(), nt = [...dl.values()].reduce((a, b) => a + b.n, 0), nl = f ? [...f.values()].reduce((a, b) => a + b.n, 0) : 0, w = nl ? Math.min(.65, nt / 25) : 1, op = new Set([...dl.keys(), ...(f ? f.keys() : [])]); let abriu = 0;
      for (const s of op) { const p = w * (dl.get(s)?.n || 0) / (nt || 1) + (1 - w) * (f?.get(s)?.n || 0) / (nl || 1); if (p * x.p < .012 && abriu || (dl.get(s)?.n || 0) < 2 && !f?.has(s)) continue; abriu++; abertos.push({ ...x, sans: [...x.sans, s], no: f?.get(s), p: x.p * p }); }
      if (!abriu) fecha();
    }
    prontas.sort((a, b) => b.p - a.p); const vistas = new Set(), porG = {};
    for (const x of prontas.slice(0, q)) {
      const l = x.sans.join(' '); if (vistas.has(l)) continue; vistas.add(l); const fam = famDe(x.sans), gid = `x${cor}-${fam}`; (porG[gid] ??= { id: gid, cor, fam: [fam], nome: `${fam === 'Outras' ? 'Outras respostas' : fam}, de ${cor === 'w' ? 'brancas' : 'pretas'}`, ideia: planoDe(fam, cor), p: 0 }).p += x.p;
      const js2 = js.filter(p => p.cor === cor && p.fam === fam), pts = js2.reduce((a, p) => a + p.res, 0);
      linhas.push({ id: 'x' + cor + hash(l), g: gid, cor, l, p: x.p, fam, fora: x.fora, f: planoDe(fam, cor), n: Array(x.sans.length).fill(null), a: '', q: `${x.tem ? 'Parte do que você joga e segue com as respostas mais comuns entre os mestres.' : 'Linha mais jogada pelos mestres neste ponto.'}${js2.length ? ` Você tem ${pts.toLocaleString('pt-BR')} em ${js2.length} partidas aqui.` : ''}` });
    }
    grupos.push(...Object.values(porG).sort((a, b) => b.p - a.p));
  }
  // Título: a jogada que separa a linha das outras do grupo. Começo: um lance antes de ela se separar.
  for (const x of linhas) {
    const s = x.l.split(' '), irm = linhas.filter(y => y !== x && y.cor === x.cor), comum = Math.max(0, ...irm.map(y => { const t = y.l.split(' '); let i = 0; while (i < s.length && s[i] === t[i]) i++; return i; })), k = Math.min(s.length - 1, comum); x.nome = `${x.fam === 'Outras' ? 'Linha' : x.fam} com ${(k >> 1) + 1}${k % 2 ? '...' : '.'} ${s[k]}`; const ini = Math.max(0, k - 4); x.i = Math.min(Math.max(0, s.length - 4), ini % 2 === (x.cor === 'w' ? 0 : 1) ? ini : Math.max(x.cor === 'w' ? 0 : 1, ini - 1));
  }
  const ordem = linhas.sort((a, b) => b.p - a.p); ordem.forEach((x, i) => { x.p = i; }); const v = { em: Date.now(), n: js.length, resp: respostas, grupos: grupos.map(({ p, ...g }) => g), linhas: ordem.map(({ fam, n, ...x }) => x) };
  S.prefs.rep = { v, t: Date.now() }; salva('prefs'); return v;
}
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
/* Lances seus que não aparecem entre os mestres passam pelo motor, na profundidade 20. Se custam caro, a linha avisa. */
export async function confere(vivo = () => true) {
  const v = S.prefs.rep?.v; if (!v) return 0; let n = 0;
  for (const x of v.linhas) if (x.fora && !x.fora.ok) {
    const g = new Chess(), s = x.l.split(' '); s.slice(0, x.fora.d).forEach(m => g.move(m)); const f = g.fen(), m = g.move(x.fora.s); if (!m) continue;
    const a = await motor.analisa(f, { prof: 20, ms: 20000 }), b = -(await motor.analisa(g.fen(), { prof: 20, ms: 20000 })).cp; if (!vivo() || S.prefs.rep?.v !== v) return n; const q = Math.round(chance(a.cp) - chance(b)), h = jogo(f), mm = joga(h, a.best);
    x.fora.ok = 1; if (q >= 6) { x.a = `Você costuma jogar {${x.fora.s}} aqui, e isso custa ${q} pontos de chance. O Stockfish prefere {${mm.san}}.`; n++; } S.prefs.rep.t = Date.now(); salva('prefs');
  }
  return n;
}
