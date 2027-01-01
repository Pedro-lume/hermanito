// Tempo ativo: conta os segundos de treino em cada área, dentro ou fora do plano.
import { S, salva, gravaLocal, hoje } from './nucleo.js';

export const AREAS_T = { finais: 'Finais', tatica: 'Tática e cálculo', aberturas: 'Aberturas', partidas: 'Partidas', cegas: 'Às cegas' };
export const ORDEM_T = Object.keys(AREAS_T);
const OCIO = 150e3; // calcular em silêncio conta; largar o aparelho, não
let area = null, etapa = null, ultimo = 0, acum = 0, desde = 0; const ouvem = new Set();
const toque = () => { ultimo = Date.now(); };
['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => addEventListener(e, toque, { passive: true, capture: true }));
function descarrega(envia) {
  if (acum && area) { const d = S.dias[hoje()] ??= {}; for (const k of ['s:' + area, etapa].filter(Boolean)) d[k] = (d[k] || 0) + acum; acum = 0; gravaLocal(); desde ||= Date.now(); }
  if (desde && (envia || Date.now() - desde > 60e3)) { desde = 0; salva('dias'); }
}
// a: área que recebe o tempo (null nos menus); e: chave da etapa da sessão, quando houver
export function emArea(a, e = null) { if (a === area && e === etapa) return toque(); descarrega(!a); area = a; etapa = e; toque(); }
export const areaAgora = () => area;
export const segundos = (chave, dia = hoje()) => (S.dias[dia]?.[chave] || 0) + (dia === hoje() && (chave === 's:' + area || chave === etapa) ? acum : 0);
export const aoPassar = f => ouvem.add(f);
setInterval(() => { if (!area || document.hidden || Date.now() - ultimo > OCIO) return; acum++; if (acum >= 10) descarrega(); ouvem.forEach(f => f()); }, 1000);
addEventListener('visibilitychange', () => { if (document.hidden) descarrega(true); else toque(); });
addEventListener('pagehide', () => descarrega(true));

// Segundos por área nos últimos n dias
export function periodo(n) {
  const r = Object.fromEntries(ORDEM_T.map(a => [a, 0])); const d = new Date(); d.setHours(12);
  for (let i = 0; i < n; i++) { const k = hoje(d); for (const a of ORDEM_T) r[a] += segundos('s:' + a, k); d.setDate(d.getDate() - 1); }
  return r;
}
export const minutos = s => s < 60 ? (s ? 'menos de 1 min' : '0 min') : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;

/* ---------- tempo por problema ---------- */
// Quanto um problema costuma pedir: cresce com o número de lances e com a distância até a sua nota. O ritmo de cada um ajusta a conta.
const chave = m => 'r:' + m;
export const ritmo = m => S.notas[chave(m)] || { q: [], c: {} };
const mediana = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 1; };
export function esperado(modo, rating, lances, minha) {
  const base = (10 + 12 * lances) * 2 ** ((rating - minha) / 400) * ({ calculo: 1.7, cegas: 1.8, mates: .9 }[modo] || 1), q = ritmo(modo).q, f = q.length >= 15 ? Math.max(.5, Math.min(2.2, mediana(q))) : 1;
  return Math.round(Math.max(10, Math.min(420, base * f)));
}
// Guarda a relação entre o tempo gasto e o esperado, separando acertos e erros.
export function anotaTempo(modo, seg, esp, certo) {
  if (seg > 900) return null; const x = ritmo(modo), r = seg / esp, faixa = r < .5 ? 'r' : r > 1.6 ? 'l' : 'n', c = { ...x.c }, k = (certo ? 'o' : 'e') + faixa; c[k] = (c[k] || 0) + 1;
  S.notas[chave(modo)] = { q: certo ? [...x.q, Math.round(r * (x.q.length >= 15 ? Math.max(.5, Math.min(2.2, mediana(x.q))) : 1) * 100) / 100].slice(-40) : x.q, c, t: Date.now() }; salva('notas');
  return certo ? (faixa === 'l' ? 'Certo, mas devagar para este nível.' : faixa === 'r' ? 'Rápido.' : '') : faixa === 'r' ? 'Foi rápido demais: errou na metade do tempo que ele costuma pedir.' : faixa === 'l' ? 'Você pensou bastante e errou: aqui falta o padrão, não o tempo.' : '';
}
export const relogio = () => S.prefs.relogio?.v || 0; // 0 sem relógio, 1 mostra, 2 com limite
