// Progresso: a nota de cada habilidade no tempo, o veredito (subiu ou não) e como a conta é feita.
import { S, esc, nota, margem, passoNota, maisDias, hoje, quem, $ } from './nucleo.js';
import { TEMAS } from './problemas.js';
import { partidas, noSite } from './partidas.js';
import { ritmo } from './tempo.js';

const dm = d => `${d.slice(8)}/${d.slice(5, 7)}`, sinal = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}`, dia = d => Math.floor(Date.parse(d + 'T12:00:00Z') / 864e5);
// Um registro por dia: i = nota antes do primeiro problema, r = nota no fim, n = problemas, s = pontos (certo 1, com espiada meio), o = soma das notas dos problemas.
export const historico = m => Object.keys(S.notas).filter(k => k.startsWith(`h:${m}:`)).sort().map(k => ({ d: k.slice(-10), ...S.notas[k] }));
export const variacao = (m, dias) => { const l = historico(m).filter(x => x.d > maisDias(-dias)); return l.length ? nota(m).r - l[0].i : 0; };
// Desempenho num bloco de problemas: a nota que explicaria aqueles acertos. Comparar blocos é mais honesto do que olhar a nota de um dia.
// Metade recente contra metade anterior, até 300 problemas. Em simulação, vê 6 a 8 de cada 10 melhoras de 170 pontos, com 1 alarme falso em 10; blocos fixos de 30 viam menos de 2.
const MINIMO = 30, JANELA = 300;
function desempenho(l) { const n = l.reduce((a, x) => a + x.n, 0), s = l.reduce((a, x) => a + x.s, 0), o = l.reduce((a, x) => a + x.o, 0) / n, p = (s + .5) / (n + 1); return { n, v: Math.round(o + 400 * Math.log10(p / (1 - p))), e: 173.7 / Math.sqrt(n * p * (1 - p)) }; }
export function veredito(m) {
  const l = []; let tot = 0; for (const x of historico(m).reverse()) { if (tot >= JANELA) break; l.push(x); tot += x.n; }
  let n = 0, k = 0; while (k < l.length && n + l[k].n / 2 < tot / 2) n += l[k++].n;
  if (n < MINIMO || tot - n < MINIMO) return { q: 'cedo', tit: 'Cedo para dizer', t: `${tot < 2 * MINIMO ? `Faltam uns ${2 * MINIMO - tot} problemas` : 'Falta treinar em mais dias'} para comparar duas metades do seu histórico. Antes disso, subir ou descer pode ser só sorte.` };
  const a = desempenho(l.slice(0, k)), b = desempenho(l.slice(k)), d = a.v - b.v, dp = Math.hypot(a.e, b.e), e = Math.round(1.3 * dp), t = `Nos seus ${a.n} problemas mais recentes, o desempenho foi ${a.v}. Nos ${b.n} anteriores, ${b.v}.`, f = Math.abs(d) >= e, talvez = Math.abs(d) >= .6 * dp;
  return !talvez ? { q: 'igual', tit: 'Estável', t: `${t} A diferença é pequena perto da margem, de ${e} pontos.` } : { q: f ? (d > 0 ? 'sobe' : 'desce') : 'igual', tit: d > 0 ? (f ? 'Você subiu' : 'Parece estar subindo') : f ? 'Você caiu' : 'Parece estar caindo', t: `${t} A diferença ${f ? 'passa da' : 'ainda cabe na'} margem de ${e} pontos.` };
}
// Gráfico de linha: eixo do tempo de verdade, uma escala só, e o valor de cada dia ao tocar ou passar o mouse.
function grafico(pts, larg) {
  const W = Math.max(280, Math.min(640, larg)), H = 190, E = 42, D = 14, T = 12, B = 26, v = pts.map(p => p.r), c = (Math.min(...v) + Math.max(...v)) / 2, amp = Math.max(100, Math.max(...v) - Math.min(...v)), passo = [20, 25, 50, 100, 200, 500].find(s => amp / s <= 4) || 1000;
  const lo = Math.floor((c - amp / 2) / passo) * passo, hi = Math.ceil((c + amp / 2) / passo) * passo, d0 = dia(pts[0].d), dn = Math.max(1, dia(pts.at(-1).d) - d0), x = p => E + (dia(p.d) - d0) / dn * (W - E - D), y = r => T + (hi - r) / (hi - lo) * (H - T - B), xy = pts.map(p => [x(p), y(p.r)]);
  const gr = []; for (let r = lo; r <= hi; r += passo) gr.push(`<path d="M${E} ${y(r).toFixed(1)}H${W - D}" class="gl"/><text x="${E - 8}" y="${(y(r) + 4).toFixed(1)}" text-anchor="end">${r}</text>`);
  const [ux, uy] = xy.at(-1), meio = dn >= 6 ? new Date((d0 + Math.round(dn / 2)) * 864e5).toISOString().slice(0, 10) : '';
  return { xy, pts, W, html: `<p class="mini" id="gt" aria-live="polite"></p><svg class="gnota" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Nota de ${pts[0].r}, em ${dm(pts[0].d)}, a ${pts.at(-1).r}, em ${dm(pts.at(-1).d)}">${gr.join('')}<text x="${E}" y="${H - 6}">${dm(pts[0].d)}</text>${meio ? `<text x="${(E + (W - E - D) / 2).toFixed(0)}" y="${H - 6}" text-anchor="middle">${dm(meio)}</text>` : ''}<text x="${W - D}" y="${H - 6}" text-anchor="end">${dm(pts.at(-1).d)}</text><polyline points="${xy.map(p => p.map(n => n.toFixed(1)).join()).join(' ')}"/><path id="gc" class="gc" d="M0 0"/><circle id="gp" cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="5"/></svg>` };
}
function ligaGrafico(painel, g, diz) {
  const s = $('.gnota', painel), t = $('#gt', painel), poe = i => { const [x, y] = g.xy[i]; $('#gp', s).setAttribute('cx', x); $('#gp', s).setAttribute('cy', y); $('#gc', s).setAttribute('d', `M${x} 12V164`); t.innerHTML = diz(g.pts[i]); };
  const em = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * g.W; let m = 0; g.xy.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(g.xy[m][0] - x)) m = i; }); poe(m); };
  s.addEventListener('pointermove', em); s.addEventListener('pointerdown', em); poe(g.pts.length - 1);
}
const tabela = (cab, l) => `<details><summary>Ver em tabela</summary><div class="rola"><table class="tb"><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
// Tempo: acerto quando responde rápido, no ritmo e devagar, em relação ao esperado de cada problema.
function tempo(m) {
  const c = ritmo(m).c, g = [['r', 'Menos da metade do esperado'], ['n', 'Perto do esperado'], ['l', 'Bem acima do esperado']].map(([k, t]) => { const o = c['o' + k] || 0, e = c['e' + k] || 0; return { k, t, n: o + e, p: o + e ? o / (o + e) : 0, e }; }), tot = g.reduce((a, x) => a + x.n, 0), er = g.reduce((a, x) => a + x.e, 0); if (tot < 12) return tot ? `<h3>Tempo</h3><p class="mini">Faltam uns ${12 - tot} problemas para comparar o seu acerto com o seu tempo.</p>` : '';
  const pr = g[0].e / Math.max(1, er), le = g[2].e / Math.max(1, er);
  return `<h3>Acerto conforme o tempo</h3><div class="barras largas2">${g.filter(x => x.n).map(x => `<div><span>${x.t} <small>${x.n}</small></span><i><u style="width:${Math.round(x.p * 100)}%"></u></i><b>${Math.round(x.p * 100)}%</b></div>`).join('')}</div><p class="mini">${er < 6 ? 'Ainda há poucos erros para tirar conclusão.' : pr >= .4 ? 'Boa parte dos seus erros sai rápido demais. Antes de jogar, confira a melhor resposta do rival.' : le >= .4 ? 'Boa parte dos erros vem depois de muito tempo. Falta reconhecer o padrão: vale repetir temas, e não pensar mais.' : 'Os erros não se concentram na pressa nem na demora.'} Em partidas de profissionais, decisões mais longas costumam sair piores, porque vêm nas posições mais difíceis: tempo alto é sinal de dificuldade, não de cuidado.</p>`;
}
function conta(m, nome) {
  const r = nota(m).r, ex = [-200, 0, 200].map(k => { const p = Math.round((r + k) / 50) * 50, c = passoNota(m, p, 1), e = passoNota(m, p, 0); return `<tr><td>${p}</td><td>${Math.round(c.esp * 100)}%</td><td class="sobe">${sinal(c.d)}</td><td class="desce">${sinal(e.d)}</td></tr>`; }).join('');
  return `<details open><summary>Como a nota é calculada</summary><p>Cada problema funciona como uma partida contra ele. O problema tem uma nota no Lichess, formada pelos acertos e erros de quem já tentou. Se você acerta um difícil, sobe bastante; se acerta um fácil, sobe pouco. No erro é o contrário.</p>
    <p>Hoje, com ${r} em ${esc(nome.toLowerCase())}:</p><table class="tb"><thead><tr><th>Problema</th><th>Chance</th><th>Acerto</th><th>Erro</th></tr></thead><tbody>${ex}</tbody></table>
    <ul class="lista"><li><b>Acerto</b> é de primeira e sem ajuda. ${m === 'calculo' || m === 'cegas' ? 'Com espiada, vale metade. ' : ''}Ver a solução ou abrir o Stockfish antes de terminar conta como erro.</li><li><b>A margem (±${margem(m)})</b> é a dúvida que resta. Começa em 120, cai até 60 conforme você treina e volta a crescer se você para. Com margem grande, cada problema mexe mais.</li><li><b>A escala</b> é a dos problemas do Lichess. Não compare com o seu rating de partidas: compare você com você mesmo.</li></ul><p class="mini">A conta é a do sistema Glicko, sem o ajuste de volatilidade da segunda versão.</p></details>`;
}
// Devolve o HTML e a função que liga os toques. sel: habilidade ou "partidas".
export async function telaProgresso(sel, nomes, larg) {
  if (sel === 'partidas') {
    const l = (await partidas()).filter(p => p.elo && p.tc >= 600 && p.tc < 86400), site = l.some(p => noSite(p.link) === 'chess.com') ? 'chess.com' : 'Lichess', q = l.filter(p => noSite(p.link) === site), por = {}; for (const p of q) (por[p.d] ??= { d: p.d, r: p.elo, n: 0, pts: 0 }).n++, por[p.d].pts += p.res; // a primeira do dia na lista é a mais recente
    const pts = Object.values(por).sort((a, b) => a.d < b.d ? -1 : 1); if (pts.length < 2) return { html: `<p>${quem()?.chess || quem()?.lichess ? 'Ainda não há partidas rápidas suficientes para o gráfico.' : 'Coloque o seu usuário do chess.com ou do Lichess no perfil para ver o seu rating aqui.'}</p>`, liga() { } };
    const g = grafico(pts, larg), v = pts.map(p => p.r), dif = v.at(-1) - v[0];
    return { html: `<p class="notona"><b>${v.at(-1)}</b> <span>rápidas no ${site}</span></p><p class="vered ${dif > 0 ? 'sobe' : dif < 0 ? 'desce' : ''}">${sinal(dif)} desde ${dm(pts[0].d)}</p>${g.html}<section class="painelzinho"><div><b>${q.length}</b><span>partidas</span></div><div><b>${Math.max(...v)}</b><span>maior no período</span></div><div><b>${Math.round(q.reduce((a, p) => a + p.res, 0) / q.length * 100)}%</b><span>dos pontos</span></div></section><p class="mini">Este é o teste de verdade: o treino serve para mexer nesta linha. Ela anda mais devagar que as notas de treino.</p>${tabela(['Dia', 'Rating', 'Partidas', 'Pontos'], [...pts].reverse().map(p => [dm(p.d), p.r, p.n, String(p.pts).replace('.', ',')]))}`, liga: painel => ligaGrafico(painel, g, p => `<b>${dm(p.d)}: ${p.r}</b>, ${p.n} partida${p.n > 1 ? 's' : ''}`) };
  }
  const x = nota(sel), h = historico(sel), ve = veredito(sel), mx = S.notas['m:' + sel], u = h.filter(d => d.d > maisDias(-30)), n30 = u.reduce((a, d) => a + d.n, 0), s30 = u.reduce((a, d) => a + d.s, 0), v30 = variacao(sel, 30);
  const antes = h.length && new Date((dia(h[0].d) - 1) * 864e5).toISOString().slice(0, 10), g = h.length ? grafico([{ d: antes, r: h[0].i, ini: 1 }, ...h], larg) : null;
  const temas = sel === 'tatica' ? Object.keys(TEMAS).map(t => ({ ...S.notas['t:' + t], t })).filter(t => t.n >= 3).sort((a, b) => b.r - a.r) : [];
  return {
    html: `<p class="notona"><b>${x.r}</b> <span>±${margem(sel)}${v30 ? ` · ${sinal(v30)} em 30 dias` : ''}</span></p>${x.n ? `<p class="vered ${ve.q === 'sobe' || ve.q === 'desce' ? ve.q : ''}">${ve.tit}</p><p>${ve.t}</p>` : '<p>É o ponto de partida, tirado da sua nota de partidas. O primeiro problema já mexe nela.</p>'}
      ${g ? g.html : x.n ? '<p class="mini">O histórico começa no próximo problema: até aqui, o app só guardava a última nota.</p>' : ''}
      <section class="painelzinho"><div><b>${x.n}</b><span>problemas no total</span></div><div><b>${n30 ? Math.round(s30 / n30 * 100) + '%' : '–'}</b><span>de acerto em 30 dias</span></div><div><b>${mx?.r || '–'}</b><span>o mais difícil que você acertou</span></div></section>
      ${temas.length ? `<h3>Por tema</h3><div class="barras">${temas.map(t => `<div><span>${TEMAS[t.t]} <small>${t.n}</small></span><i><u style="width:${Math.max(4, Math.min(100, (t.r - 1000) / 15))}%"></u></i><b>${t.r}</b></div>`).join('')}</div><p class="mini">Ao lado do tema, quantos problemas. Com poucos, a nota ainda oscila.</p>` : ''}
      ${tempo(sel)}
      ${conta(sel, nomes[sel])}${h.length ? tabela(['Dia', 'Nota', 'Mudou', 'Problemas', 'Acerto'], [...h].reverse().map(d => [dm(d.d), d.r, sinal(d.r - d.i) || '0', d.n, Math.round(d.s / d.n * 100) + '%'])) : ''}`,
    liga: painel => g && ligaGrafico(painel, g, p => p.ini ? `<b>Ponto de partida: ${p.r}</b>` : `<b>${dm(p.d)}: ${p.r}</b> (${sinal(p.r - p.i) || '0'}), ${p.n} problema${p.n > 1 ? 's' : ''}, ${Math.round(p.s / p.n * 100)}% de acerto`)
  };
}
