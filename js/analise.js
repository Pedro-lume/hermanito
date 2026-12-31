// Tabuleiro de análise: o Stockfish ao vivo dentro do app, a partir de qualquer posição, exercício ou partida.
import { $, esc, fig, jogo, joga, uci, legais, completaLance, completa, passaVez, motor, S, salva, aoTopo, INI_FEN, Chess } from './nucleo.js';
import { chance, linkAnalise, lePGN } from './partidas.js';

const chaveF = f => f.split(' ').slice(0, 4).join(' '), vistas = new Map(); // o que o motor já disse de cada posição
const ligado = () => S.prefs.anmotor?.v ?? 1;
const MINS = [20, 22, 24], minimo = () => Math.max(20, S.prefs.anprof?.v || 20); // abaixo disso a resposta ainda muda muito; não vale mostrar
const num = (cp, casas = 1) => (cp < 0 ? '−' : cp > 0 ? '+' : '') + Math.abs(cp / 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const notaBr = cp => Math.abs(cp) > 9000 ? `${cp < 0 ? '−' : ''}M${10000 - Math.abs(cp)}` : num(cp); // sempre do ponto de vista das brancas
const fala = cp => { const a = Math.abs(cp), q = cp > 0 ? 'Brancas' : 'Pretas'; return a > 9000 ? `Mate em ${10000 - a} para as ${q.toLowerCase()}` : a < 40 ? 'Posição equilibrada' : a < 100 ? `${q} um pouco melhor` : a < 250 ? `${q} claramente melhor` : `${q} ganhando`; };
const numera = (g, us, max) => { let n = +g.fen().split(' ')[5] || 1, b = g.turn() === 'b', t = ''; const h = jogo(g.fen()); for (const [i, u] of us.slice(0, max).entries()) { const m = joga(h, u); if (!m) break; t += (!b ? `<i>${n}.</i> ` : i ? '' : `<i>${n}...</i> `) + fig(esc(m.san)) + ' '; if (b) n++; b = !b; } return t.trim(); };
// Julga um lance pela chance perdida, a mesma régua usada nos seus erros.
export function julgaLance(antes, depois) { // cp de quem jogou, antes (melhor lance) e depois
  const q = chance(antes) - chance(depois); return { q, nome: q < 3 ? 'bom lance' : q < 6 ? 'aceitável' : q < 12 ? 'imprecisão' : q < 22 ? 'erro' : 'erro grave', cls: q < 6 ? 'bom' : 'mau' };
}
let ultima = null; // a análise avulsa continua de onde parou
export function abreAnalise(tela, { fen = INI_FEN, lances = [], k, lado = 'w', titulo = 'Tabuleiro de análise', sair, avulsa } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez); let base = null, erroPos = '';
  let e = avulsa && ultima ? ultima : { ini: completa(fen), us: [...lances], lado, titulo }; if (avulsa && !ultima) ultima = e; if (e.k === undefined) e.k = k ?? 0;
  let pos = [], sans = [], para = null, ameaca = null, linhas = null, prof = 0, acabou = false, quadro = 0, indo = 0, espera = false, seg = 0;
  const monta = () => { const g = jogo(e.ini); pos = [{ fen: g.fen() }]; sans = []; e.us = e.us.filter(u => { const m = joga(g, u); if (!m) return false; sans.push(m.san); pos.push({ fen: g.fen(), ult: [m.from, m.to] }); return true; }); e.k = Math.max(0, Math.min(e.k, e.us.length)); };
  const atual = () => pos[e.k].fen, g0 = () => jogo(atual()), br = (cp, f = atual()) => f.split(' ')[1] === 'w' ? cp : -cp;
  const cp1 = f => vistas.get(chaveF(f))?.L[0].cp;
  // Avaliação de um lance da lista: compara a posição anterior com a atual, quando o motor já viu as duas.
  const juiz = i => { const a = vistas.get(chaveF(pos[i - 1].fen)), d = vistas.get(chaveF(pos[i].fen)), h = jogo(pos[i].fen); const min = minimo(), boa = v => !!v && (v.prof >= min || v.fim); if (!boa(a)) return null; const dep = h.isCheckmate() ? 10000 : h.isGameOver() ? 0 : boa(d) ? -d.L[0].cp : null; if (dep === null) return null; const u = e.us[i - 1], m = a.L[0].pv.split(' ')[0]; return { ...julgaLance(a.L[0].cp, u === m ? a.L[0].cp : dep), melhor: u === m, u: m, antes: a.L[0].cp, dep }; };
  const motorPara = () => { para?.(); para = null; };
  // Nada aparece antes da profundidade mínima. Para não esperar à toa, o motor vai em etapas: primeiro só a melhor linha (cerca de quatro vezes mais rápido),
  // depois a posição anterior, para julgar o lance que você fez, e por fim as três linhas, que seguem aprofundando.
  const pensa = () => {
    motorPara(); const f = atual(), g = g0(), c = vistas.get(chaveF(f)), min = minimo(), boa = v => !!v && (v.prof >= min || v.fim), ant = e.k ? pos[e.k - 1].fen : null, n = Math.min(3, g.moves().length), t0 = Date.now();
    linhas = boa(c) ? c.L : null; prof = linhas ? c.prof : 0; indo = 0; espera = !linhas; seg = 0; acabou = g.isGameOver(); pinta(); if (acabou || !ligado()) return;
    const fila = []; if (!boa(c)) fila.push([f, 1, 0]); if (ant && !boa(vistas.get(chaveF(ant)))) fila.push([ant, 1, 0]); if (!(boa(c) && c.fim && c.L.length >= n)) fila.push([f, 3, 30000]);
    const segue = () => {
      const x = fila.shift(); if (!x) { acabou = true; return pinta(); } const [q, multi, ms] = x; indo = 0;
      para = motor.aoVivo(q, { multi, min, ms, aviso: (L, p, fim) => {
        if (!vivo() || f !== atual()) return motorPara(); if (q === f) indo = p; const v = vistas.get(chaveF(q));
        if ((p >= min || fim) && (!v || p >= v.prof || (L.length > v.L.length && p >= min))) { vistas.set(chaveF(q), { L, prof: p, fim: fim && (multi === 3 || n < 2) }); if (q === f) { linhas = L; prof = p; if (espera) { espera = false; seg = (Date.now() - t0) / 1000; } } }
        const t = Date.now(); if (fim || t - quadro > 180) { quadro = t; pinta(); } if (fim) segue();
      } });
    }; segue();
  };
  // Só os números mudam a cada profundidade; os botões ficam no lugar.
  const pinta = () => {
    if (!vivo() || !$('#anb', painel)) return; const g = g0(), on = ligado(), fim = g.isCheckmate() ? (g.turn() === 'w' ? -10000 : 10000) : g.isGameOver() ? 0 : null, cp = fim ?? (linhas ? br(linhas[0].cp) : null);
    const b = $('#anb', painel); b.hidden = !on; b.classList.toggle('pensa', cp === null); if (cp === null) $('#ann', painel).textContent = ''; if (cp !== null) { $('u', b).style.width = chance(cp) + '%'; $('#ann', painel).textContent = fim !== null ? (g.isCheckmate() ? 'Mate' : 'Empate') : notaBr(cp); }
    $('#anf', painel).innerHTML = fim !== null ? (g.isCheckmate() ? `Mate. As ${g.turn() === 'w' ? 'pretas' : 'brancas'} ganharam.` : 'Empate.') : !on ? 'Motor desligado. Escolha o seu lance e ligue para conferir.' : cp === null ? (indo ? `Calculando: profundidade ${indo} de ${minimo()}…` : 'O motor está abrindo…') : `<b>${fala(cp)}.</b> Brancas com ${Math.round(chance(cp))}% de chance. <small>Profundidade ${prof}${prof < minimo() && acabou ? ', no limite de tempo' : ''}${seg >= .1 && linhas.length < 3 && !acabou ? `, em ${seg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : ''}${acabou ? '' : linhas.length < Math.min(3, g.moves().length) ? '. Buscando outras linhas…' : '…'}</small>`;
    painel.querySelectorAll('[data-an]').forEach((x, i) => { const l = on && fim === null && linhas?.[i]; x.disabled = !l; x.innerHTML = l ? `<b>${notaBr(br(l.cp))}</b><span>${numera(g, l.pv.split(' '), 9)}</span>` : '<b></b><span></span>'; });
    const j = on && e.k ? juiz(e.k) : null, ms = $('#anj', painel); ms.className = 'msg ' + (ameaca ? 'mau' : erroPos ? 'mau' : j ? j.cls : '');
    ms.innerHTML = ameaca ? ameaca.txt : erroPos ? esc(erroPos) : j ? `${fig(esc(sans[e.k - 1]))}: ${j.melhor ? 'o melhor lance.' : `${j.nome}.${j.q >= 3 ? ` A chance cai de ${Math.round(chance(j.antes))}% para ${Math.round(chance(j.dep))}%. Melhor era ${fig(esc(joga(jogo(pos[e.k - 1].fen), j.u)?.san || ''))}.` : ''}`}` : '';
    painel.querySelectorAll('.ln[data-k]').forEach(x => { const q = on && +x.dataset.k ? juiz(+x.dataset.k) : null; x.classList.toggle('err', !!q && !q.melhor && q.q >= 12); });
    tab.setas(ameaca ? [[ameaca.u.slice(0, 2), ameaca.u.slice(2, 4), 'mal']] : on && fim === null && linhas ? [[linhas[0].pv.slice(0, 2), linhas[0].pv.slice(2, 4), 'ok']] : []);
  };
  const vai = n => { e.k = Math.max(0, Math.min(pos.length - 1, n)); ameaca = null; erroPos = ''; const p = pos[e.k]; tab.mostra(p.fen, { modo: 'normal', lado: e.lado, ult: p.ult }); des(); pensa(); };
  const des = () => {
    const n0 = +e.ini.split(' ')[5] || 1, b0 = e.ini.split(' ')[1] === 'b' ? 1 : 0, aberto = $('#ano', painel)?.open;
    painel.innerHTML = `<div class="topo-p"><div class="aval" id="anb" role="img" aria-label="Chance das brancas"><u></u><b id="ann"></b></div><div class="passos p5"><button id="ans">${esc(sair[0])}</button><button data-k="0" aria-label="Início">|‹</button><button data-k="${e.k - 1}" aria-label="Anterior">‹</button><button data-k="${e.k + 1}" aria-label="Seguinte">›</button><button data-k="999" aria-label="Fim">›|</button></div></div>
      <p id="anf" class="anf"></p><div class="anl">${[0, 1, 2].map(i => `<button data-an="${i}" disabled><b></b><span></span></button>`).join('')}</div><div class="msg" id="anj" role="status"></div>
      ${sans.length ? `<div><p class="lances corre">${sans.map((s, i) => { const x = i + b0; return `${x % 2 ? (i ? '' : `<b>${n0}...</b> `) : `<b>${n0 + (x >> 1)}.</b> `}<button class="ln${i + 1 === e.k ? ' on' : ''}" data-k="${i + 1}">${fig(esc(s))}</button>`; }).join(' ')}</p></div>` : '<p class="mini">Mova as peças dos dois lados. Toque numa linha do motor para jogar o primeiro lance dela.</p>'}
      ${base ? '<div class="linha-b"><button id="anv">Voltar à linha original</button></div>' : ''}
      <div class="chips"><button id="anm" aria-pressed="${!!ligado()}">Motor ${ligado() ? 'ligado' : 'desligado'}</button><button id="anp" aria-label="Profundidade mínima: ${minimo()}. Toque para mudar">Mínimo ${minimo()}</button><button id="ana">Ver ameaça</button><button id="ang">Girar</button><button id="ant">Como ler</button><a class="bt" target="_blank" rel="noopener" href="${linkAnalise(atual(), e.lado)}">Lichess</a></div>
      <header><p class="sub">${esc(e.titulo)}</p></header>
      <details id="ano" ${aberto ? 'open' : ''}><summary>Abrir outra posição</summary><label class="campo">Cole uma posição (FEN) ou uma partida (PGN)<textarea id="anx" rows="3"></textarea></label><div class="linha-b lado"><button id="anc">Abrir</button><button id="ani">Posição inicial</button></div></details>`;
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => vai(+b.dataset.k));
    painel.querySelectorAll('[data-an]').forEach((b, i) => b.onclick = () => linhas?.[i] && lance(linhas[i].pv.split(' ')[0]));
    c('#ans', () => { fecha(); sair[1](); }); c('#anm', () => { S.prefs.anmotor = { v: ligado() ? 0 : 1, t: Date.now() }; salva('prefs'); des(); pensa(); }); c('#anp', () => { S.prefs.anprof = { v: MINS[(MINS.indexOf(minimo()) + 1) % MINS.length], t: Date.now() }; salva('prefs'); des(); pensa(); }); c('#ang', () => { e.lado = e.lado === 'w' ? 'b' : 'w'; tab.mostra(atual(), { lado: e.lado, ult: pos[e.k].ult, seco: true }); pinta(); });
    c('#anv', () => { e.us = base.us; const n = base.k; base = null; monta(); vai(n); }); c('#ana', veAmeaca); c('#ant', () => { fecha(); tela.desvio(volta => tela.tutorial('analise', ['Voltar à análise', volta]), () => { liga(); pensa(); }); });
    c('#ani', () => troca({ ini: INI_FEN, us: [], k: 0 })); c('#anc', () => { try { troca(leTexto($('#anx', painel).value)); aoTopo(); } catch { erroPos = 'Não reconheci esse texto. Cole uma FEN ou os lances da partida.'; pinta(); } });
    const on = $('.ln.on', painel), cx = $('.corre', painel); if (on) cx.scrollTop = on.offsetTop - cx.offsetTop - 40;
  };
  const troca = n => { Object.assign(e, n, { titulo: 'Tabuleiro de análise' }); base = null; erroPos = ''; monta(); vai(e.k); };
  async function veAmeaca() {
    const g = g0(); if (g.isGameOver()) return; if (g.inCheck()) { ameaca = null; erroPos = 'Há xeque: a ameaça já está no tabuleiro.'; return pinta(); } motorPara(); erroPos = ''; const f = atual(); $('#anj', painel).textContent = 'Procurando a ameaça…';
    try { const p = passaVez(f), a = await motor.analisa(p, { prof: minimo(), ms: 30000 }); if (!vivo() || f !== atual()) return; const h = jogo(p), m = joga(h, a.best), quem = m.color === 'w' ? 'brancas' : 'pretas', antes = cp1(f), ganho = antes === undefined ? null : chance(a.cp) - (100 - chance(antes)); ameaca = { u: a.best, txt: `Se você passasse a vez, as ${quem} jogariam ${fig(esc(m.san))}.${ganho !== null && ganho < 6 ? ' Não é uma ameaça séria.' : ''}` }; pensa(); } catch { if (vivo()) { erroPos = 'O motor não respondeu.'; pinta(); } }
  }
  const lance = u => { ameaca = null; erroPos = ''; if (e.us[e.k] === u) return vai(e.k + 1); if (e.k < e.us.length && !base && !avulsa) base = { us: [...e.us], k: e.k }; e.us = [...e.us.slice(0, e.k), u]; monta(); vai(e.us.length); };
  const tecla = v => { if (!vivo()) return removeEventListener('keydown', tecla); if (/TEXTAREA|INPUT/.test(v.target.tagName)) return; if (v.key === 'ArrowLeft') { v.preventDefault(); vai(e.k - 1); } if (v.key === 'ArrowRight') { v.preventDefault(); vai(e.k + 1); } };
  const fecha = () => { motorPara(); removeEventListener('keydown', tecla); };
  const liga = () => { tab.livre = false; tab.bloq = tab.pre = tab.semDicas = tab.aoMarcar = null; tab.destinos = c => legais(g0())(c); tab.aoJogar = async (a, b) => { const u = await completaLance(tab, g0(), a, b); if (u && vivo()) lance(u); }; removeEventListener('keydown', tecla); addEventListener('keydown', tecla); };
  liga(); aoTopo(); monta(); vai(e.k);
}
// Aceita FEN, PGN completo ou só os lances.
export function leTexto(t) {
  t = t.trim(); if (/^[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}/.test(t)) return { ini: jogo(t.split(/\s+/).slice(0, 6).join(' ')).fen(), us: [], k: 0 };
  const l = /\[Event /.test(t) ? lePGN(t)[0] : null; if (l) return { ini: INI_FEN, us: l.ms, k: 0 };
  const g = new Chess(); g.loadPgn(t); const h = g.history({ verbose: true }); if (!h.length) throw Error('vazio'); return { ini: completa(h[0].before), us: h.map(uci), k: 0 };
}
// Botão "Analisar" no fim dos exercícios: abre por cima e devolve a tela como estava.
export const analisar = (tela, o, depois) => tela.desvio(volta => abreAnalise(tela, { ...o, sair: ['Voltar', volta] }), depois);
