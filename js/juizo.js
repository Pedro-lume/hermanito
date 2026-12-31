// "Ganha ou empata?": reconhecer o resultado antes de jogar. As respostas vêm das tabelas exatas.
import { $, esc, fig, csv, json, S, salva, marca, conta, tabelas, espelha, trocaCores, jogo, aoTopo } from './nucleo.js';
import { analisar } from './analise.js';
import { mantem } from './finais.js';
import { texto, lida, teoriaFinal } from './teoria.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const baralha = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
export const RODADA = 8;
export async function abreJuizo(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), [todas, finais, teoria] = await Promise.all([csv('juizo'), json('finais'), json('teoria')]); if (!vivo()) return;
  tabelas.carrega('base').catch(() => { }); tab.aoJogar = null; tab.bloq = tab.pre = tab.semDicas = null; tab.livre = false;
  // Primeiro os finais já estudados; metade ganha, metade empata, no máximo dois do mesmo final.
  const visto = id => S.finais[id]?.n || lida(id), conhec = todas.filter(p => visto(p.final)), base = baralha(conhec.length >= 24 ? conhec : [...conhec, ...todas.filter(p => !visto(p.final) && /^(p0[1-5]|t0[1356]|t1[12]|m01|d0[12])$/.test(p.final))]);
  const pega = (cond, n, usados) => { const r = []; for (const p of base) { if (r.length >= n) break; if (cond(p) && (usados[p.final] || 0) < 2) { usados[p.final] = (usados[p.final] || 0) + 1; r.push(p); } } return r; };
  const us = {}, g1 = 3 + (Math.random() * 3 | 0), pos = baralha([...pega(p => p.res !== '=', g1, us), ...pega(p => p.res === '=', RODADA - g1, us)]).map(p => {
    let { fen, res } = p; if (Math.random() < .5) fen = espelha(fen); if (Math.random() < .5) { fen = trocaCores(fen); res = res === 'w' ? 'b' : res === 'b' ? 'w' : '='; } return { ...p, fen, res };
  });
  let i = 0, certos = 0, aj = false, dito = false; const erradas = [], alvo = v => { dito = v; tela.motor?.({ livre: () => dito || aj, usa: () => { aj = true; }, onde: () => ({ fen: pos[i].fen, lado: 'w', titulo: 'Ganha ou empata?' }) }); };
  const pergunta = () => {
    aoTopo(); aj = false; const p = pos[i], g = jogo(p.fen), m = { w: 0, b: 0 }; g.board().flat().forEach(x => x && (m[x.color] += VAL[x.type])); const lados = m.w === m.b ? ['w', 'b'] : [m.w > m.b ? 'w' : 'b'], N = { w: 'Brancas ganham', b: 'Pretas ganham', '=': 'Empate' }, op = lados.length === 2 ? ['w', '=', 'b'] : [lados[0], '='];
    tab.mostra(p.fen, { lado: 'w', modo: 'normal', seco: true }); alvo(false);
    painel.innerHTML = `<header><p class="sub">Ganha ou empata? · ${i + 1} de ${pos.length}</p><p class="pede"><b>Jogam as ${g.turn() === 'w' ? 'brancas' : 'pretas'}.</b> Com o melhor jogo dos dois lados, qual é o resultado?</p></header><div class="acoes largas">${op.map(o => `<button data-o="${o}">${N[o]}</button>`).join('')}</div>`;
    painel.querySelectorAll('[data-o]').forEach(b => b.onclick = () => responde(p, b.dataset.o, N));
  };
  const responde = (p, o, N) => {
    const ok = o === p.res, f = finais.find(x => x.id === p.final), k = mantem(p.fen), vale = ok && !aj; dito = true; if (vale) certos++; else if (!ok) erradas.push(p); conta(vale);
    // Quando poucos lances seguram o resultado, mostra quais são.
    const chave = k && k.length <= 3 && k.length < jogo(p.fen).moves().length ? k : null; tab.mostra(p.fen, { seco: true, setas: (chave || []).map(m => [m.from, m.to, 'ok']) });
    painel.innerHTML = `<header><p class="sub">Ganha ou empata? · ${i + 1} de ${pos.length}</p><h2>${N[p.res]}</h2></header><div class="msg ${ok ? 'bom' : 'mau'}" role="status">${ok ? aj ? 'Certo, com ajuda: não soma.' : 'Certo.' : `Você disse: ${N[o].toLowerCase()}.`}${chave ? ` ${chave.length === 1 ? 'Só um lance mantém' : 'Só estes lances mantêm'}: ${chave.map(m => fig(esc(m.san))).join(', ')}.` : ''}</div>
      <p class="ideia"><b>${esc(f.nome)}.</b> ${texto(teoria.finais[p.final].regra)}</p><div class="acoes"><button class="pri" id="jp">${i + 1 < pos.length ? 'Próxima' : 'Ver resultado'}</button><button id="jt">Teoria</button><button id="jan">Analisar</button></div>`; $('#jan', painel).onclick = () => analisar(tela, { fen: p.fen, lado: 'w', titulo: f.nome });
    const segue = () => { i++; i < pos.length ? pergunta() : fecha(); };
    $('#jp', painel).onclick = segue; $('#jt', painel).onclick = () => teoriaFinal(f, sub, ['Voltar às posições', segue], ['Voltar às posições', segue]);
  };
  const sub = { tab, painel, vez: () => vez, vale: v => tela.vale(v) };
  const fecha = () => {
    const rec = S.prefs['rec:juizo']?.v || 0, novo = certos > rec; if (novo) { S.prefs['rec:juizo'] = { v: certos, t: Date.now() }; salva('prefs'); } marca('juizo');
    painel.innerHTML = `<header><p class="sub">Ganha ou empata?</p><h2>${certos} de ${pos.length}</h2></header><div class="msg ${novo ? 'bom' : ''}">${novo ? 'Novo recorde.' : `Seu recorde é ${rec}.`}</div>${erradas.length ? `<p>Para reler: ${[...new Set(erradas.map(p => finais.find(x => x.id === p.final).nome))].map(esc).join('; ')}.</p>` : ''}<div class="acoes"><button class="pri" id="jf">Continuar</button><button id="jd">Outra rodada</button></div>`;
    $('#jf', painel).onclick = () => aoFim(true); $('#jd', painel).onclick = () => abreJuizo(tela, aoFim);
  };
  pergunta();
}
