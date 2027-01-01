// Aberturas: o seu repertório em linhas curtas. Primeiro com a explicação de cada lance, depois de memória.
import { $, esc, fig, json, jogo, joga, uci, legais, completaLance, S, salva, marca, conta, hoje, maisDias, espera, aoTopo, sobePassos, PASSOS, basico, INI_FEN, Chess } from './nucleo.js';
import { texto } from './teoria.js';
import { partidas, temJogos } from './partidas.js';
import { gera } from './pessoal.js';

export const nomeL = s => esc(s).replace(/[KQRBN](?=[a-h]{0,2}[1-8])/g, c => fig(c)); // letras de peça só em lances
// Dois repertórios: o modelo, com cada lance explicado, e o seu, montado a partir do que você joga.
const curado = () => Object.keys(S.aber).some(k => !/^(x[wb]|mem:)/.test(k)); // quem já treinou o modelo continua nele até trocar
export const modoRep = () => S.prefs.repmodo?.v || (curado() || (basico() && !temJogos()) ? 'modelo' : 'meu');
export async function repertorio() {
  if (modoRep() === 'modelo') return json(basico() ? 'repertorio-base' : 'repertorio');
  let v = S.prefs.rep?.v; const n = (await partidas()).length; if (!v || (n >= 5 && n >= (v.n || 0) * 1.5 + 5)) v = await gera(); return { grupos: v.grupos, linhas: v.linhas.map(l => ({ ...l, n: Array(l.l.split(' ').length).fill(null) })) }; // com muitas partidas novas, ele se refaz; as linhas iguais guardam o progresso
}
const est = id => S.aber[id] || {};
export const linhaVencida = id => est(id).n && (!est(id).venc || est(id).venc <= hoje());
export const sabida = id => (est(id).passo ?? -1) >= 2;
export async function proximaLinha(grupo) {
  const r = await repertorio(), so = grupo ? r.linhas.filter(l => l.g === grupo) : [], linhas = so.length ? so : r.linhas, v = linhas.filter(l => linhaVencida(l.id)).sort((a, b) => est(a.id).venc < est(b.id).venc ? -1 : 1), novas = linhas.filter(l => !est(l.id).n).sort((a, b) => a.p - b.p);
  return v.length > 2 || !novas.length ? v[0] || linhas.filter(l => est(l.id).n).sort((a, b) => est(a.id).t - est(b.id).t)[0] : novas[0];
}
const chaveP = g => g.fen().split(' ').slice(0, 4).join(' ');

/* Onde cada partida saiu do repertório: primeira posição conhecida em que o seu lance foi outro. */
export async function desvios() {
  const { linhas } = await repertorio(), liv = { w: new Map(), b: new Map() };
  for (const l of linhas) { const g = new Chess(); for (const s of l.l.split(' ')) { const k = chaveP(g), meu = g.turn() === l.cor, m = g.move(s); if (meu) { const x = liv[l.cor].get(k) || []; x.push({ s: m.san, u: uci(m), id: l.id }); liv[l.cor].set(k, x); } } }
  const r = [];
  for (const p of await partidas()) {
    const g = new Chess(), pos = p.mv.split(' ').slice(0, 24).map((u, k) => { const o = g.turn() === p.cor && liv[p.cor].get(chaveP(g)), m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return { k, u, o, san: m.san }; });
    // Trocar a ordem dos lances não é desvio: só conta quem não volta ao repertório logo depois.
    const x = pos.find(q => q.o && !q.o.some(z => z.u === q.u) && !pos.slice(q.k + 1, q.k + 9).some(z => z.o)); if (x) r.push({ p, n: (x.k >> 1) + 1, jogou: x.san, livro: x.o[0].s, id: x.o[0].id });
  }
  return r;
}

export async function abreLinha(l, tela, aoFim, { modo, sub } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), us = l.l.split(' '), aprende = (modo || (est(l.id).n ? 'lembrar' : 'aprender')) === 'aprender', g = new Chess(), sans = [], gr = (await repertorio()).grupos.find(x => x.id === l.g); if (!vivo()) return;
  let k = 0, limpo = true, ocupado = true, msg = '', cls = '', fim = false, ajuda = aprende, ver = null; const fens = [{ fen: g.fen() }]; tab.aoJogar = null; tab.livre = false; tab.pre = tab.semDicas = null; tab.bloq = () => ocupado && !fim; tab.mostra(g.fen(), { modo: 'normal', lado: l.cor, seco: true });
  const meu = () => g.turn() === l.cor, prox = () => { const h = jogo(g.fen()); return h.move(us[k]); };
  const lista = () => sans.map((s, i) => `${i % 2 ? '' : `<b>${i / 2 + 1}.</b> `}${fim ? `<button class="ln${i + 1 === ver ? ' on' : ''}" data-k="${i + 1}">${fig(esc(s))}</button>` : fig(esc(s))}`).join(' ');
  const des = () => {
    if (!vivo()) return; const nota = fim ? (ver ? l.n[ver - 1] : '') : l.n[k];
    painel.innerHTML = `<header><p class="sub">${esc(sub || gr.nome)} · ${aprende ? 'com explicação' : 'de memória'}</p><h2>${nomeL(l.nome)}</h2></header>${!fim && k <= l.i ? `<p>${texto(l.q)}</p>` : ''}
      ${fim ? '' : `<p class="pede">${ocupado ? 'O rival joga…' : aprende ? `<b>Jogue {S}.</b>`.replace('{S}', fig(esc(prox().san))) : '<b>Sua vez.</b> Qual é o lance do repertório?'}</p>`}
      ${aprende && !fim && !ocupado && nota ? `<p class="licao">${texto(nota)}</p>` : ''}<div class="msg ${cls}" role="status">${msg}</div>
      ${fim && ver && nota ? `<p class="licao">${texto(nota)}</p>` : ''}${fim ? `<div class="bloco"><p class="ideia"><b>Plano a partir daqui:</b> ${texto(l.f)}</p>${l.a ? `<p><b>Cuidado:</b> ${texto(l.a)}</p>` : ''}</div>` : ''}<div><p class="lances">${lista()}</p></div>
      <div class="acoes">${fim ? (aprende ? '<button class="pri" id="lm">Agora de memória</button>' : '<button class="pri" id="lf">Continuar</button><button id="lr">Repetir</button>') + `${tela.sparring && !tela.emSessao() ? '<button id="ljd">Jogar daqui</button>' : ''}` : (!aprende ? '<button id="ld">Mostrar o lance</button>' : '')}<button id="lx">Sair</button></div>${fim ? `<div class="passos so-cel"><button data-k="0" aria-label="Início">|‹</button><button data-k="${Math.max(0, (ver ?? us.length) - 1)}" aria-label="Anterior">‹</button><button data-k="${Math.min(us.length, (ver ?? us.length) + 1)}" aria-label="Seguinte">›</button><button data-k="${us.length}" aria-label="Fim">›|</button></div>` : ''}`; sobePassos(painel);
    const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; }; c('#lm', () => { aoTopo(); abreLinha(l, tela, aoFim, { modo: 'lembrar', sub }); }); c('#lr', () => { aoTopo(); abreLinha(l, tela, aoFim, { modo: 'lembrar', sub }); }); c('#lf', () => aoFim(limpo)); c('#lx', () => aoFim(false, true)); const feitos = () => { const h = jogo(INI_FEN); return us.map(s => uci(h.move(s))); }; c('#ljd', () => tela.sparring({ us: feitos(), cor: l.cor, titulo: `A partir de: ${l.nome}` }, () => aoFim(false, true)));
    c('#ld', () => { if (ocupado || k >= us.length) return; limpo = false; seta(); msg = l.n[k] ? texto(l.n[k]) : 'Jogue o lance da seta.'; cls = 'mau'; des(); });
    painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { ver = +b.dataset.k; tab.mostra(fens[ver].fen, { lado: l.cor, ult: fens[ver].ult, seco: true }); des(); });
  };
  const seta = () => { const m = prox(); tab.setas([[m.from, m.to, 'ok']]); };
  const anda = m => { sans.push(m.san); k++; fens.push({ fen: g.fen(), ult: [m.from, m.to] }); };
  const segue = async () => {
    while (vivo() && k < us.length && (!meu() || k < l.i)) { ocupado = true; const m = g.move(us[k]); anda(m); if (k > l.i) des(); await espera(k <= l.i ? 260 : 380); if (!vivo()) return; tab.mostra(g.fen(), { lado: l.cor, ult: [m.from, m.to] }); }
    if (!vivo()) return; if (k >= us.length) return encerra(); ocupado = false; await espera(30); if (ajuda) seta(); des(); tab.pinta();
  };
  const encerra = () => {
    fim = true; tab.aoJogar = null; ver = null; if (!aprende) { conta(limpo); const x = est(l.id), passo = limpo ? (x.passo ?? -1) + 1 : 0; S.aber[l.id] = { n: (x.n || 0) + 1, passo, venc: maisDias(limpo ? PASSOS[Math.min(passo, 4)] : 1), t: Date.now() }; salva('aber'); marca('aberturas'); msg = limpo ? `Certo do começo ao fim. Volta em ${PASSOS[Math.min(passo, 4)]} dias.` : 'Volta amanhã.'; cls = limpo ? 'bom' : 'mau'; } else { msg = 'Você viu a lógica. Agora sem as setas.'; cls = 'bom'; } des();
  };
  tab.destinos = c => ocupado || fim ? [] : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || fim) return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return; const certo = prox();
    if (u !== uci(certo)) { const h = jogo(g.fen()), m = joga(h, u); if (!aprende) limpo = false; msg = `${fig(esc(m.san))} não é o do repertório. ${aprende ? 'Siga a seta.' : texto(l.n[k] || '')}`; cls = 'mau'; tab.mostra(g.fen(), { lado: l.cor, seco: true, marcas: { [para]: 'ruim' } }); seta(); return des(); }
    const nota = l.n[k]; const m = joga(g, u); anda(m); tab.mostra(g.fen(), { lado: l.cor, ult: [m.from, m.to], seco: true }); msg = !aprende && nota ? texto(nota) : ''; cls = msg ? 'bom' : ''; ocupado = true; des(); await espera(aprende ? 420 : 520); segue();
  };
  tela.motor?.({ fim: () => fim, livre: () => aprende || fim || !limpo, pronto: () => fim || !ocupado, usa: () => { limpo = false; }, volta: () => { msg = 'Com o Stockfish, a linha volta amanhã.'; cls = 'mau'; des(); }, onde: () => { const h = jogo(INI_FEN), l1 = us.map(s => uci(h.move(s))); return { fen: INI_FEN, lances: fim ? l1 : l1.slice(0, k), k: fim ? ver ?? us.length : k, lado: l.cor, titulo: l.nome }; } });
  des(); await espera(300); segue();
}
