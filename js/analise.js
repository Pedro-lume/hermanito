// Tabuleiro de análise: o Stockfish ao vivo dentro do app, a partir de qualquer posição, exercício ou partida.
import { $, esc, fig, jogo, joga, uci, legais, completaLance, completa, passaVez, motor, S, salva, aoTopo, INI_FEN, Chess } from './nucleo.js';
import { chance, linkAnalise, lePGN } from './partidas.js';
import { barra, vistas, chaveF, minimo, MINS, boa, notaBr } from './barra.js';
export { notaBr };

const ligado = () => S.prefs.anmotor?.v ?? 1;

// Julga um lance pela chance perdida, a mesma régua usada nos seus erros.
export function julgaLance(antes, depois) { // cp de quem jogou, antes (melhor lance) e depois
  const q = chance(antes) - chance(depois); return { q, nome: q < 3 ? 'bom lance' : q < 6 ? 'aceitável' : q < 12 ? 'imprecisão' : q < 22 ? 'erro' : 'erro grave', cls: q < 6 ? 'bom' : 'mau' };
}
let ultima = null; // a análise avulsa continua de onde parou
export function abreAnalise(tela, { fen = INI_FEN, lances = [], k, lado = 'w', titulo = 'Tabuleiro de análise', sair, avulsa, jogar } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez); let base = null, erroPos = '';
  let e = avulsa && ultima ? ultima : { ini: completa(fen), us: [...lances], lado, titulo }; if (avulsa && !ultima) ultima = e; if (e.k === undefined) e.k = k ?? 0;
  let pos = [], sans = [], ameaca = null;
  const monta = () => { const g = jogo(e.ini); pos = [{ fen: g.fen() }]; sans = []; e.us = e.us.filter(u => { const m = joga(g, u); if (!m) return false; sans.push(m.san); pos.push({ fen: g.fen(), ult: [m.from, m.to] }); return true; }); e.k = Math.max(0, Math.min(e.k, e.us.length)); };
  const atual = () => pos[e.k].fen, g0 = () => jogo(atual()), br = (cp, f = atual()) => f.split(' ')[1] === 'w' ? cp : -cp;
  const cp1 = f => vistas.get(chaveF(f))?.L[0].cp;
  // Avaliação de um lance da lista: compara a posição anterior com a atual, quando o motor já viu as duas.
  const juiz = i => { const a = vistas.get(chaveF(pos[i - 1].fen)), d = vistas.get(chaveF(pos[i].fen)), h = jogo(pos[i].fen); if (!boa(a)) return null; const dep = h.isCheckmate() ? 10000 : h.isGameOver() ? 0 : boa(d) ? -d.L[0].cp : null; if (dep === null) return null; const u = e.us[i - 1], m = a.L[0].pv.split(' ')[0]; return { ...julgaLance(a.L[0].cp, u === m ? a.L[0].cp : dep), melhor: u === m, u: m, antes: a.L[0].cp, dep }; };
  const pensa = () => { if (!ligado()) return pinta(); if (!barra.aberta()) barra.abre({ aoTocar: lance, aoOuvir: pinta, aoFechar: () => { S.prefs.anmotor = { v: 0, t: Date.now() }; salva('prefs'); des(); pinta(); } }); barra.poe(atual(), e.k ? pos[e.k - 1].fen : null); pinta(); };
  // Só o veredito e a seta mudam a cada profundidade; os botões ficam no lugar.
  const pinta = () => {
    if (!vivo() || !$('#anj', painel)) return; const g = g0(), on = ligado(), u = on && !g.isGameOver() ? barra.melhor() : null, j = on && e.k ? juiz(e.k) : null, ms = $('#anj', painel); ms.className = 'msg ' + (ameaca || erroPos ? 'mau' : j ? j.cls : '');
    ms.innerHTML = ameaca ? ameaca.txt : erroPos ? esc(erroPos) : j ? `${fig(esc(sans[e.k - 1]))}: ${j.melhor ? 'o melhor lance.' : `${j.nome}.${j.q >= 3 ? ` A chance cai de ${Math.round(chance(j.antes))}% para ${Math.round(chance(j.dep))}%. Melhor era ${fig(esc(joga(jogo(pos[e.k - 1].fen), j.u)?.san || ''))}.` : ''}`}` : '';
    painel.querySelectorAll('.ln[data-k]').forEach(x => { const q = on && +x.dataset.k ? juiz(+x.dataset.k) : null; x.classList.toggle('err', !!q && !q.melhor && q.q >= 12); });
    tab.setas(ameaca ? [[ameaca.u.slice(0, 2), ameaca.u.slice(2, 4), 'mal']] : u ? [[u.slice(0, 2), u.slice(2, 4), 'ok']] : []);
  };
  const vai = n => { e.k = Math.max(0, Math.min(pos.length - 1, n)); ameaca = null; erroPos = ''; const p = pos[e.k]; tab.mostra(p.fen, { modo: 'normal', lado: e.lado, ult: p.ult }); des(); pensa(); };
  const des = () => {
    const n0 = +e.ini.split(' ')[5] || 1, b0 = e.ini.split(' ')[1] === 'b' ? 1 : 0, aberto = $('#ano', painel)?.open;
    painel.innerHTML = `<div class="topo-p"><div class="passos p5"><button id="ans">${esc(sair[0])}</button><button data-k="0" aria-label="Início">|‹</button><button data-k="${e.k - 1}" aria-label="Anterior">‹</button><button data-k="${e.k + 1}" aria-label="Seguinte">›</button><button data-k="999" aria-label="Fim">›|</button></div></div>
      <div class="msg" id="anj" role="status"></div>
      ${sans.length ? `<div><p class="lances corre">${sans.map((s, i) => { const x = i + b0; return `${x % 2 ? (i ? '' : `<b>${n0}...</b> `) : `<b>${n0 + (x >> 1)}.</b> `}<button class="ln${i + 1 === e.k ? ' on' : ''}" data-k="${i + 1}">${fig(esc(s))}</button>`; }).join(' ')}</p></div>` : '<p class="mini">Mova as peças dos dois lados. Toque numa linha do Stockfish, no alto, para jogar o primeiro lance dela.</p>'}
      ${base ? '<div class="linha-b"><button id="anv">Voltar à linha original</button></div>' : ''}
      <div class="chips">${ligado() ? '' : '<button id="anm">Ligar o Stockfish</button>'}<button id="anp" aria-label="Profundidade mínima: ${minimo()}. Toque para mudar">Mínimo ${minimo()}</button><button id="ana">Ver ameaça</button><button id="ang">Girar</button><button id="ant">Como ler</button><a class="bt" target="_blank" rel="noopener" href="${linkAnalise(atual(), e.lado)}">Lichess</a></div>
      <header><p class="sub">${esc(e.titulo)}</p></header>
      <details id="ano" ${aberto ? 'open' : ''}><summary>Abrir outra posição</summary><label class="campo">Cole uma posição (FEN) ou uma partida (PGN)<textarea id="anx" rows="3"></textarea></label><div class="linha-b lado"><button id="anc">Abrir</button><button id="ani">Posição inicial</button></div></details>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => vai(+b.dataset.k));
    c('#ans', () => { fecha(); sair[1](); }); c('#anm', () => { S.prefs.anmotor = { v: 1, t: Date.now() }; salva('prefs'); des(); pensa(); }); c('#anp', () => { S.prefs.anprof = { v: MINS[(MINS.indexOf(minimo()) + 1) % MINS.length], t: Date.now() }; salva('prefs'); des(); barra.refaz(); pinta(); }); c('#ang', () => { e.lado = e.lado === 'w' ? 'b' : 'w'; tab.mostra(atual(), { lado: e.lado, ult: pos[e.k].ult, seco: true }); pinta(); });
    c('#anv', () => { e.us = base.us; const n = base.k; base = null; monta(); vai(n); }); c('#ana', veAmeaca); c('#ant', () => { fecha(); tela.desvio(volta => tela.tutorial('analise', ['Voltar à análise', volta]), () => { liga(); pensa(); }); });
    c('#ani', () => troca({ ini: INI_FEN, us: [], k: 0 })); c('#anc', () => { try { troca(leTexto($('#anx', painel).value)); aoTopo(); } catch { erroPos = 'Não reconheci esse texto. Cole uma FEN ou os lances da partida.'; pinta(); } });
    const on = $('.ln.on', painel), cx = $('.corre', painel); if (on) cx.scrollTop = on.offsetTop - cx.offsetTop - 40;
  };
  const troca = n => { Object.assign(e, n, { titulo: 'Tabuleiro de análise' }); base = null; erroPos = ''; monta(); vai(e.k); };
  async function veAmeaca() {
    const g = g0(); if (g.isGameOver()) return; if (g.inCheck()) { ameaca = null; erroPos = 'Há xeque: a ameaça já está no tabuleiro.'; return pinta(); } erroPos = ''; const f = atual(); $('#anj', painel).textContent = 'Procurando a ameaça…';
    try { const p = passaVez(f), a = await motor.analisa(p, { prof: minimo(), ms: 30000 }); if (!vivo() || f !== atual()) return; const h = jogo(p), m = joga(h, a.best), quem = m.color === 'w' ? 'brancas' : 'pretas', antes = cp1(f), ganho = antes === undefined ? null : chance(a.cp) - (100 - chance(antes)); ameaca = { u: a.best, txt: `Se você passasse a vez, as ${quem} jogariam ${fig(esc(m.san))}.${ganho !== null && ganho < 6 ? ' Não é uma ameaça séria.' : ''}` }; pensa(); } catch { if (vivo()) { erroPos = 'O motor não respondeu.'; pinta(); } }
  }
  const lance = u => { ameaca = null; erroPos = ''; if (e.us[e.k] === u) return vai(e.k + 1); if (e.k < e.us.length && !base && !avulsa) base = { us: [...e.us], k: e.k }; e.us = [...e.us.slice(0, e.k), u]; monta(); vai(e.us.length); };
  const tecla = v => { if (!vivo()) return removeEventListener('keydown', tecla); if (/TEXTAREA|INPUT/.test(v.target.tagName)) return; if (v.key === 'ArrowLeft') { v.preventDefault(); vai(e.k - 1); } if (v.key === 'ArrowRight') { v.preventDefault(); vai(e.k + 1); } };
  const fecha = () => { barra.fecha(); removeEventListener('keydown', tecla); };
  const liga = () => { tab.livre = false; tab.bloq = tab.pre = tab.semDicas = tab.aoMarcar = null; tab.destinos = c => legais(g0())(c); tab.aoJogar = async (a, b) => { const u = await completaLance(tab, g0(), a, b); if (u && vivo()) lance(u); }; removeEventListener('keydown', tecla); addEventListener('keydown', tecla); };
  liga(); aoTopo(); monta(); vai(e.k); if (jogar) lance(jogar);
}
// Aceita FEN, PGN completo ou só os lances.
export function leTexto(t) {
  t = t.trim(); if (/^[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}/.test(t)) return { ini: jogo(t.split(/\s+/).slice(0, 6).join(' ')).fen(), us: [], k: 0 };
  const l = /\[Event /.test(t) ? lePGN(t)[0] : null; if (l) return { ini: INI_FEN, us: l.ms, k: 0 };
  const g = new Chess(); g.loadPgn(t); const h = g.history({ verbose: true }); if (!h.length) throw Error('vazio'); return { ini: completa(h[0].before), us: h.map(uci), k: 0 };
}
// Usada pela faixa do Stockfish e pelo fim dos exercícios: abre por cima e devolve a tela como estava.
export const analisar = (tela, o, depois) => tela.desvio(volta => abreAnalise(tela, { ...o, sair: ['Voltar', volta] }), depois);
