// Partidas famosas de memória: ver um trecho, repetir sem olhar, juntar os trechos e rever espaçado. Trilha para quem já tem base.
import { $, esc, fig, json, jogo, joga, uci, legais, completaLance, S, salva, marca, conta, espera, aoTopo, PASSOS, hoje, maisDias, minhaNota, INI_FEN } from './nucleo.js';
import { abreRecria } from './recria.js';

export const lista = () => json('memoria');
const BLOCO = 10, est = id => S.aber['mem:' + id] || {};
export const memVencida = id => est(id).venc && est(id).venc <= hoje();
export const situacao = p => { const x = est(p.id), n = Math.ceil(p.l.split(' ').length / BLOCO); return x.passo >= 0 ? (memVencida(p.id) ? 'rever' : 'de cor') : x.ate ? `${x.ate} de ${n} trechos` : `nível ${p.nv}`; };
export const libera = () => minhaNota() >= 1900 || !!S.prefs.memoria?.v; // abaixo disso, só se a pessoa pedir
export async function proximaMem() { const l = await lista(); return l.find(p => memVencida(p.id)) || l.find(p => est(p.id).ate && !(est(p.id).passo >= 0)) || l.filter(p => !est(p.id).n).sort((a, b) => Math.abs(a.nv - minhaNota()) - Math.abs(b.nv - minhaNota()))[0] || l.sort((a, b) => est(a.id).t - est(b.id).t)[0]; }

export function abreMemoria(p, tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), h = jogo(INI_FEN), ms = p.l.split(' ').map(s => { const m = h.move(s); return { san: m.san, u: uci(m), fen: m.after, ult: [m.from, m.to] }; }), nb = Math.ceil(ms.length / BLOCO);
  let bloco = Math.min(nb - 1, est(p.id).passo >= 0 ? 0 : est(p.id).ate || 0), fase = 'intro', k = 0, de = 0, ate = 0, erros = 0, dica = 0, msg = '', cls = '', inteira = est(p.id).passo >= 0, g; tab.livre = false; tab.bloq = tab.pre = tab.semDicas = tab.aoMarcar = null; tab.aoJogar = null;
  const pos = n => n ? { fen: ms[n - 1].fen, ult: ms[n - 1].ult } : { fen: INI_FEN, ult: null }, mostra = (n, seco) => tab.mostra(pos(n).fen, { modo: 'normal', lado: 'w', ult: pos(n).ult, seco });
  const lances = (a, b, on) => ms.slice(a, b).map((m, i) => { const n = a + i; return `${n % 2 ? (i ? '' : `<b>${(n >> 1) + 1}...</b> `) : `<b>${(n >> 1) + 1}.</b> `}<button class="ln${n + 1 === on ? ' on' : ''}" data-k="${n + 1}">${fig(esc(m.san))}</button>`; }).join(' ');
  const des = () => {
    if (!vivo()) return; const cab = `<header><p class="sub">${esc(p.quem)}, ${p.ano} · ${inteira ? 'partida inteira' : `trecho ${bloco + 1} de ${nb}`}</p><h2>${esc(p.nome)}</h2></header>`, m = `<div class="msg ${cls}" role="status">${msg}</div>`;
    if (fase === 'intro') painel.innerHTML = `${cab}<p class="licao">${esc(p.txt)}</p><p class="ideia"><b>Para guardar:</b> ${esc(p.regra)}</p><p class="mini">Trechos de cinco lances. Você olha, repete os dois lados de memória e só depois passa ao seguinte. No fim, a partida inteira.</p><div class="acoes"><button class="pri" id="me-i">${inteira ? 'Jogar inteira de memória' : 'Ver o trecho'}</button><button id="me-x">Voltar</button></div>`;
    if (fase === 've') painel.innerHTML = `<div class="passos topo-p"><button data-k="${de}" aria-label="Início">|‹</button><button data-k="${Math.max(de, k - 1)}" aria-label="Anterior">‹</button><button data-k="${Math.min(ate, k + 1)}" aria-label="Seguinte">›</button><button data-k="${ate}" aria-label="Fim">›|</button></div>${cab}<p class="lances">${lances(de, ate, k)}</p><p class="mini">Diga o motivo de cada lance em voz baixa. Quem entende guarda.</p><div class="acoes"><button class="pri" id="me-r">Repetir de memória</button><button id="me-x">Sair</button></div>`;
    if (fase === 'joga') painel.innerHTML = `${cab}<p class="pede"><b>${(k >> 1) + 1}${k % 2 ? '...' : '.'} Qual foi o lance das ${k % 2 ? 'pretas' : 'brancas'}?</b></p>${m}<p class="lances">${lances(Math.max(de, k - 8), k)}</p><div class="acoes"><button id="me-d">Dica</button><button id="me-x">Sair</button></div>`;
    if (fase === 'fim') painel.innerHTML = `${cab}${m}<p class="lances">${lances(de, ate, k)}</p><div class="acoes">${bloco + 1 < nb && !inteira ? '<button class="pri" id="me-p">Próximo trecho</button>' : inteira ? '<button class="pri" id="me-f">Concluir</button><button id="me-k">Recriar a posição-chave</button>' : '<button class="pri" id="me-t">Agora a partida inteira</button>'}<button id="me-v">Rever o trecho</button><button id="me-x">Sair</button></div>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#me-i', () => inteira ? comeca(0, ms.length) : olha()); c('#me-r', () => comeca(de, ate)); c('#me-x', () => aoFim(false, true)); c('#me-f', () => aoFim(true)); c('#me-v', olha); c('#me-p', () => { bloco++; olha(); }); c('#me-t', () => { inteira = true; comeca(0, ms.length); });
    c('#me-k', () => abreRecria(tela, () => aoFim(true), { fen: ms[Math.min(ms.length, p.k) - 1].fen, txt: `${p.quem}, depois de ${p.k + 1 >> 1}${p.k % 2 ? '. ' : '... '}${ms[Math.min(ms.length, p.k) - 1].san}` })); c('#me-d', () => { dica++; erros++; const x = ms[k]; tab.setas([[x.ult[0], x.ult[1], 'ok']]); msg = `É ${fig(esc(x.san))}.`; cls = 'mau'; const d = $('.msg', painel); d.className = 'msg mau'; d.innerHTML = msg; });
    painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (fase === 'joga') return; k = +b.dataset.k; mostra(k); des(); });
  };
  const olha = () => { inteira = false; fase = 've'; de = bloco * BLOCO; ate = Math.min(ms.length, de + BLOCO); k = de; tab.aoJogar = null; aoTopo(); mostra(k, true); des(); };
  const comeca = (a, b) => { de = a; ate = b; k = a; erros = dica = 0; fase = 'joga'; msg = cls = ''; g = jogo(pos(a).fen); tab.destinos = c => fase === 'joga' ? legais(g)(c) : []; tab.aoJogar = tenta; aoTopo(); mostra(k, true); des(); };
  const tenta = async (x, y) => {
    if (fase !== 'joga') return; const u = await completaLance(tab, g, x, y); if (!u || !vivo()) return;
    if (u !== ms[k].u) { erros++; msg = `${fig(esc(joga(jogo(g.fen()), u).san))} não foi o lance.`; cls = 'mau'; tab.mostra(g.fen(), { lado: 'w', seco: true, marcas: { [y]: 'ruim' } }); return des(); }
    joga(g, u); k++; msg = ''; cls = ''; mostra(k, true); if (k >= ate) return acaba(); des();
  };
  const acaba = () => {
    fase = 'fim'; tab.aoJogar = null; const bom = erros <= Math.max(1, (ate - de) * .06 | 0), y = { ...est(p.id) }; y.n = (y.n || 0) + 1; y.t = Date.now(); conta(bom); marca('memoria');
    if (inteira) { y.passo = bom ? Math.min(PASSOS.length - 1, (y.passo ?? -1) + 1) : 0; y.venc = maisDias(bom ? PASSOS[y.passo] : 2); msg = bom ? `De cor. Volta em ${PASSOS[y.passo]} dias.` : `${erros} tropeços. Volta em 2 dias.`; } else if (bom) { y.ate = Math.max(y.ate || 0, bloco + 1); msg = erros ? 'Trecho guardado, com um tropeço.' : 'Trecho guardado.'; } else msg = `${erros} erros: veja o trecho mais uma vez antes de seguir.`;
    cls = bom ? 'bom' : 'mau'; S.aber['mem:' + p.id] = y; salva('aber'); des();
  };
  tela.motor?.({ fim: () => fase === 'fim', livre: () => fase !== 'joga', usa: () => { erros++; }, onde: () => ({ fen: INI_FEN, lances: ms.map(x => x.u).slice(0, fase === 'joga' ? k : ms.length), k, lado: 'w', titulo: p.nome }) }); mostra(0, true); des();
}
