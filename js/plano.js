// O plano: quanto tempo cada área deve receber, quanto recebeu e o que vem hoje. Uma área por dia, um assunto por vez.
import { S, salva, hoje, minhaNota, nota, partida, FAMILIAS, leFoco } from './nucleo.js';
import { AREAS_T, ORDEM_T, periodo, segundos } from './tempo.js';

export const PERG = {
  obj: ['Qual é o seu objetivo?', [['rating', 'Subir de rating'], ['torneio', 'Jogar torneio'], ['base', 'Construir base'], ['prazer', 'Prazer']]],
  dias: ['Quantos dias por semana?', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [7, 'Todos']]],
  min: ['Quanto tempo por dia?', [[15, '15 min'], [30, '30 min'], [60, '60 min']]],
  gosta: ['O que você gosta de treinar?', Object.entries(AREAS_T)],
  evita: ['E o que costuma evitar?', Object.entries(AREAS_T).filter(([k]) => k !== 'cegas')]
};
const jaCegas = () => !!(S.notas.cegas?.n || Object.keys(S.cegas).length > 1);
export const respostas = () => ({ obj: 'rating', dias: 4, min: S.prefs.dur?.v || 30, gosta: jaCegas() ? ['cegas'] : [], evita: [], ...(S.prefs.plano?.v || {}) });
export const respondeu = () => !!S.prefs.plano?.v;
export const guardaPlano = v => { S.prefs.plano = { v: { ...respostas(), ...v }, t: Date.now() }; S.prefs.dur = { v: S.prefs.plano.v.min, t: Date.now() }; salva('prefs'); };

// Partes por nível. São escolha de método, não resultado de pesquisa: tática pesa mais no começo, e os finais entram cedo, pelos peões.
const BASE = [[1000, { tatica: 42, finais: 30, partidas: 18, aberturas: 10 }], [1400, { tatica: 36, finais: 26, partidas: 24, aberturas: 14 }], [1800, { tatica: 30, finais: 29, partidas: 26, aberturas: 15 }], [2300, { tatica: 26, finais: 28, partidas: 26, aberturas: 20 }]];
const base = n => { const i = Math.max(1, BASE.findIndex(x => x[0] >= n)), [a, A] = BASE[(BASE.at(-1)[0] < n ? BASE.length - 1 : i) - 1], [b, B] = BASE[BASE.at(-1)[0] < n ? BASE.length - 1 : i], f = Math.max(0, Math.min(1, (n - a) / (b - a))); return Object.fromEntries(Object.keys(A).map(k => [k, A[k] + (B[k] - A[k]) * f])); };

/* Nota de cada categoria: a média das habilidades que ela reúne, comparada com o que se espera da sua nota de partidas. */
const HAB = { finais: Object.keys(FAMILIAS).map(f => 'fin-' + f), tatica: ['tatica', 'calculo', 'mates', 'ameacas'], cegas: ['cegas'] };
export function categoria(a) {
  const l = (HAB[a] || []).filter(m => nota(m).n >= 3); if (!l.length) return null; const n = l.reduce((s, m) => s + Math.min(60, nota(m).n), 0);
  return { r: Math.round(l.reduce((s, m) => s + nota(m).r * Math.min(60, nota(m).n), 0) / n), esp: Math.round(l.reduce((s, m) => s + partida(m) * Math.min(60, nota(m).n), 0) / n), n: l.reduce((s, m) => s + nota(m).n, 0) };
}
const ERRO = { finais: ['finais'], aberturas: ['aberturas'], partidas: ['desafio'], tatica: ['ameacas', 'temtatica', 'tatica', 'calculo'] };
export function alvos() {
  const r = respostas(), b = base(minhaNota()), f = leFoco(), p = {}, porque = {};
  for (const a of ['finais', 'tatica', 'aberturas', 'partidas']) {
    let v = b[a]; porque[a] = [];
    if (f) { const e = ERRO[a].reduce((s, k) => s + (f.p[k] || 0), 0); v = v * .65 + e * .35 + (a === 'partidas' ? 5 : 0); if (e >= 25) porque[a].push(`${e}% do que você perde nas partidas`); }
    const c = categoria(a); if (c && c.n >= 10) { const d = c.esp - c.r; v *= 1 + Math.max(-.2, Math.min(.35, d / 400)); if (d >= 60) porque[a].push(`nota ${d} pontos abaixo do esperado`); if (d <= -80) porque[a].push('é um ponto forte seu'); }
    if (r.gosta.includes(a)) { v *= 1.15; porque[a].push('você gosta'); } if (r.evita.includes(a)) { v *= .9; porque[a].push('você evita, então fica em doses menores'); }
    if (r.obj === 'torneio' && (a === 'partidas' || a === 'aberturas')) v *= 1.15; if (r.obj === 'base' && a === 'finais') v *= 1.2; p[a] = Math.max(10, v); // nenhuma área cai abaixo de um mínimo
  }
  p.cegas = r.gosta.includes('cegas') ? (r.obj === 'prazer' ? 14 : 9) : 0; porque.cegas = p.cegas ? ['você gosta'] : ['só entra se você marcar que gosta'];
  const t = Object.values(p).reduce((a, b) => a + b, 0); for (const k in p) p[k] = Math.round(p[k] / t * 100); return { p, porque };
}

const JAN = 21; // dias que contam para o equilíbrio
const cod = a => ORDEM_T.indexOf(a) + 1, area = n => ORDEM_T[n - 1];
export const temaDe = (dia = hoje()) => area(S.dias[dia]?.tema) || null, tema2De = (dia = hoje()) => area(S.dias[dia]?.tema2) || null;
function ultimos(n) { const r = []; const d = new Date(); d.setHours(12); for (let i = 1; i <= 21 && r.length < n; i++) { d.setDate(d.getDate() - 1); const t = temaDe(hoje(d)); if (t && (S.dias[hoje(d)].ok || 0) > 0) r.push(t); } return r; }
// A área mais atrasada em relação ao plano, sem repetir a mesma mais de dois dias seguidos.
export function escolheTema(fora = [], real = periodo(JAN), ult = ultimos(2)) {
  const { p } = alvos(), tot = Object.values(real).reduce((a, b) => a + b, 0) + respostas().min * 60; const l = ORDEM_T.filter(a => p[a] > 0 && !fora.includes(a) && !(ult.length === 2 && ult[0] === a && ult[1] === a));
  return l.map(a => [a, p[a] / 100 * tot - real[a]]).sort((x, y) => y[1] - x[1])[0]?.[0] || 'tatica';
}
export function proximosTemas(n = 4) {
  const real = periodo(JAN), ult = ultimos(2), r = [], min = respostas().min * 60; const h = temaDe() || escolheTema([], real, ult); let atual = h; r.push(h);
  for (let i = 1; i < n; i++) { real[atual] += min; ult.unshift(atual); ult.length = Math.min(2, ult.length); atual = escolheTema([], real, ult); r.push(atual); } return r;
}
export const dur = () => S.dias[hoje()]?.dur ?? respostas().min;
export function comecaDia() {
  const d = S.dias[hoje()] ??= {}; if (d.tema) return false; const u = dur(), a = escolheTema(), b = u >= 60 ? escolheTema([a]) : null; d.dur = u; d.durT = Date.now(); d.tema = cod(a); if (b) d.tema2 = cod(b); salva('dias'); return true;
}
export const trocaTema = (a, qual = 'tema') => { const d = S.dias[hoje()] ??= {}; d[qual] = cod(a); d.troT = Date.now(); salva('dias'); };
// Etapas do dia, em minutos
export function etapas() {
  const u = dur(), a = temaDe() || escolheTema(), b = u >= 60 ? tema2De() || escolheTema([a]) : null, rev = u === 15 ? 3 : u === 30 ? 5 : 8, resto = u - rev;
  return [{ k: 'rev', nome: 'Revisão', min: rev }, ...(b && b !== a ? [{ k: 't1', area: a, min: Math.round(resto / 2) }, { k: 't2', area: b, min: resto - Math.round(resto / 2) }] : [{ k: 't1', area: a, min: resto }])].map(e => { const s = segundos('a:' + e.k); return { ...e, nome: e.nome || AREAS_T[e.area], chave: 'a:' + e.k, s, ok: s >= e.min * 60 || !!S.dias[hoje()]?.['ok:' + e.k] }; });
}
export const fechaEtapa = k => { (S.dias[hoje()] ??= {})['ok:' + k] = 1; salva('dias'); };

/* ---------- finais: que família treinar ---------- */
const PESO = { peoes: [[1000, 65], [1400, 35], [1900, 22]], torre: [[1000, 15], [1400, 30], [1900, 27]], torremenor: [[1000, 3], [1400, 10], [1900, 25]], menores: [[1000, 7], [1400, 14], [1900, 15]], dama: [[1000, 10], [1400, 11], [1900, 11]] };
const inter = (l, n) => { if (n <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (n <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (n - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l.at(-1)[1]; };
export const GRUPO = { peoes: 'Peões', torre: 'Torre', torremenor: 'Torre com peça menor', menores: 'Peças menores', dama: 'Dama' };
export function familiaDe(fen) { const c = fen.split(' ')[0].replace(/[^qrbn]/gi, '').toLowerCase(), n = l => [...c].filter(x => l.includes(x)).length; return n('q') ? 'dama' : n('r') ? (n('bn') ? 'torremenor' : 'torre') : n('bn') ? 'menores' : 'peoes'; }
export function pesosFinais(erros = {}) {
  const n = minhaNota(), te = Object.values(erros).reduce((a, b) => a + b, 0), r = {}; const corte = new Date(); corte.setDate(corte.getDate() - 21); const de = hoje(corte);
  for (const f in PESO) { const m = 'fin-' + f, x = nota(m), rec = Object.entries(S.notas).filter(([k]) => k.startsWith(`h:${m}:`) && k.slice(-10) >= de).reduce((s, [, v]) => s + v.n, 0); let v = inter(PESO[f], n) * (te >= 5 ? 1 + 1.5 * (erros[f] || 0) / te : 1); if (x.n >= 8) v *= 1 + Math.max(-.25, Math.min(.5, (partida(m) - x.r) / 300)); r[f] = { v, dev: v / (1 + rec / 12), rec }; }
  return r;
}
export const escolheFamilia = erros => Object.entries(pesosFinais(erros)).sort((a, b) => b[1].dev - a[1].dev)[0][0];
