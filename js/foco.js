// O que mais custa pontos a quem treina, medido nos erros das próprias partidas. É isso que decide os blocos que variam na semana.
import { S, salva, quem, nivelDe, leFoco, guardaFoco } from './nucleo.js';
import { partidas, analisaErro, noSite, contas } from './partidas.js';

// Cada erro cai numa área só. O nome da área é o do bloco que a treina.
export const AREAS = { desafio: 'posições já ganhas', finais: 'finais', aberturas: 'os dez primeiros lances', ameacas: 'mates que você permitiu', temtatica: 'ganhos que você deixou passar', tatica: 'material perdido', calculo: 'lances cujo dano só aparece depois' };
export const CODIGO = [, 'finais', 'desafio', 'aberturas', 'ameacas', 'temtatica', 'tatica', 'calculo'];
const pecas = fen => fen.split(' ')[0].replace(/[^qrbn]/gi, '').length;
const area = (m, cor) => m.k < 20 ? 'aberturas' : pecas(m.fen) <= 6 ? 'finais' : m.w >= 80 ? 'desafio' : { mate: 'ameacas', ganho: 'temtatica', material: 'tatica', posicao: 'calculo' }[analisaErro(m, cor).tipo];
const MAX = 60;
export async function mede() {
  const l = (await partidas()).slice(0, MAX), p = {}; let n = 0, tot = 0;
  l.forEach((j, i) => j.mom.forEach(m => { const a = area(m, j.cor), v = m.q * .985 ** i * (j.tc < 180 ? .5 : 1); p[a] = (p[a] || 0) + v; tot += v; n++; })); // partida recente pesa mais; bullet, metade
  const v = l.length >= 5 && n >= 12 ? { j: l.length, n, p: Object.fromEntries(Object.entries(p).map(([k, x]) => [k, Math.round(x / tot * 100)]).sort((a, b) => b[1] - a[1])) } : null;
  const mudou = JSON.stringify(v) !== JSON.stringify(leFoco()); if (mudou) guardaFoco(v); return mudou;
}
// Quatro vagas por semana, divididas na proporção do que cada área custou; nenhuma área leva mais de duas.
export function vagas() {
  const f = leFoco(); if (!f) return null; const k = Object.keys(f.p), q = {}, r = [];
  while (r.length < 4) { const a = k.filter(x => (q[x] || 0) < 2).sort((a, b) => f.p[b] / ((q[b] || 0) + 1) - f.p[a] / ((q[a] || 0) + 1))[0]; if (!a) return null; q[a] = (q[a] || 0) + 1; r.push(a); }
  const s = r.findIndex(x => x !== r[0]); if (s > 1) r.splice(1, 0, r.splice(s, 1)[0]); return r;
}
// A nota acompanha a partida rápida mais recente (ou blitz). Só troca se a partida for mais nova que a última usada.
export async function acompanhaNota() {
  const q = quem(); if (!q || q.auto === false || !contas().length) return false; const l = (await partidas()).filter(p => p.elo && p.tc < 86400), p = l.find(p => p.tc >= 600) || l.find(p => p.tc >= 180); if (!p) return false;
  const em = `${p.d} ${String(p.o || 0).padStart(6, '0')}`, n = Math.max(100, p.elo - (noSite(p.link) === 'Lichess' ? 250 : 0)); if (q.nota && (q.notaD || '') >= em) return false;
  S.prefs.perfil = { v: { ...S.prefs.perfil.v, nota: n, notaD: em, auto: true, nivel: nivelDe(n, q.nivel) }, t: Date.now() }; salva('prefs'); return n !== q.nota;
}
