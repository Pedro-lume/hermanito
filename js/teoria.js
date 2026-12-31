// Teoria: a lógica de cada final em telas curtas, com a demonstração jogada no tabuleiro.
import { $, esc, fig, jogo, json, S, salva, espera, aoTopo } from './nucleo.js';

export const texto = s => esc(s).replace(/\{([^}]+)\}/g, (_, m) => `<b>${fig(m)}</b>`);
export const lida = k => !!S.prefs['lida:' + k];
const PASSO = 620; // tempo entre os lances da demonstração, em ms

// info: { chave, licao, nome, sub, fen, lado, fim: [rótulo, função], sair: [rótulo, função] }
export async function abreLicao(info, tela) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), { licao } = info;
  const telas = [...(licao.porque ? [{ tit: 'A lógica', t: licao.porque }] : []), ...licao.passos.map((p, i) => ({ ...p, tit: p.tit ? p.tit : licao.porque ? 'Como funciona' : `Princípio ${i + 1}` })), ...(licao.erro ? [{ ...licao.erro, tit: 'O erro típico', mau: true }] : [])];
  let i = 0, rodada = 0; const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1', respondeu = new Set(); tab.aoMarcar = null; tab.aoJogar = null; tab.bloq = tab.pre = tab.semDicas = null; tab.livre = false;
  const linha = (g0, sans) => { const b = g0.turn() === 'b'; return sans.map((s, k) => { const n = k + (b ? 1 : 0); return (n % 2 === 0 ? `<b>${n / 2 + 1}.</b> ` : k === 0 ? '<b>1...</b> ' : '') + `<span data-l="${k}">${fig(esc(s))}</span>`; }).join(' '); };
  const mostra = async (replay) => {
    const p = telas[i], r = ++rodada, fen = p.f || info.fen || telas.slice(0, i).reverse().find(x => x.f)?.f || telas.find(x => x.f)?.f, falta = p.q && !respondeu.has(i), sans = p.l ? p.l.split(' ') : [], g = sans.length ? jogo(fen) : { fen: () => fen }, lado = p.o || info.lado || 'w', ult = i === telas.length - 1;
    const extra = { marcas: Object.fromEntries((p.c || '').split(' ').filter(Boolean).map(c => [c, p.mau ? 'ruim' : 'foco'])), setas: (p.s || '').split(' ').filter(Boolean).map(s => [s.slice(0, 2), s.slice(2), p.mau ? 'mal' : 'ok']) }, escuro = falta && p.oc;
    painel.innerHTML = `<header><p class="sub">${esc(info.sub)}</p><h2>${esc(info.nome)}</h2></header><div class="trilha" aria-hidden="true">${telas.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <h3 class="${p.mau ? 'mau' : ''}">${p.tit}</h3><p class="licao">${texto(p.t)}</p>${sans.length ? `<p class="lances">${linha(g, sans)}</p>` : ''}${p.q ? `<p class="pede"><b>${texto(p.q.p)}</b></p><div class="acoes opcoes">${p.q.o.map((o, k) => `<button data-q="${k}"${falta ? '' : ' disabled'}>${texto(o)}</button>`).join('')}</div><div class="msg" id="t-q" role="status"></div>` : ''}${ult && licao.regra && !falta ? `<p class="ideia"><b>Para guardar:</b> ${texto(licao.regra)}</p>` : ''}
      <div class="acoes">${i ? '<button id="t-ant">Voltar</button>' : ''}${ult ? `<button id="t-fim" class="pri"${falta ? ' hidden' : ''}>${esc(info.fim[0])}</button>` : `<button id="t-seg" class="pri"${falta ? ' hidden' : ''}>Continuar</button>`}${sans.length ? '<button id="t-rep">Repetir lances</button>' : ''}${!i && info.sair ? `<button id="t-sair">${esc(info.sair[0])}</button>` : ''}</div>`;
    aoTopo(); if (p.q) painel.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { if (respondeu.has(i)) return; respondeu.add(i); const certo = +b.dataset.q === p.q.r; mostra().then(() => { }); const m = $('#t-q', painel); m.className = 'msg ' + (certo ? 'bom' : 'mau'); m.innerHTML = `${certo ? 'Certo.' : `A resposta é: ${texto(p.q.o[p.q.r].toLowerCase())}.`} ${texto(p.q.ex)}`; }); const c = (q, f) => { const x = $(q, painel); if (x) x.onclick = f; };
    c('#t-ant', () => { i--; mostra(); }); c('#t-seg', () => { i++; mostra(); }); c('#t-rep', () => mostra(true)); c('#t-sair', () => info.sair[1]());
    c('#t-fim', () => { S.prefs['lida:' + info.chave] = { v: 1, t: Date.now() }; salva('prefs'); info.fim[1](); });
    // Se a tela anterior já mostrou o começo desta linha, a demonstração segue de onde parou.
    const ant = telas[i - 1], comum = !replay && !p.q && ant?.l && (ant.f || info.fen) === fen && p.l?.startsWith(ant.l + ' ') ? ant.l.split(' ').length : 0; let m = null;
    const acende = k => painel.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', +x.dataset.l === k));
    for (let k = 0; k < comum; k++) m = g.move(sans[k]);
    if (escuro) return tab.mostra(VAZIO, { modo: 'oculto', lado }); tab.mostra(g.fen(), { lado, modo: 'normal', seco: true, ult: m && [m.from, m.to], ...(sans.length > comum ? {} : extra) }); acende(comum - 1);
    for (let k = comum; k < sans.length; k++) { await espera(k === comum ? PASSO + 250 : PASSO); if (!vivo() || r !== rodada) return; m = g.move(sans[k]); tab.mostra(g.fen(), { lado, ult: [m.from, m.to], ...(k === sans.length - 1 ? extra : {}) }); acende(k); }
  };
  tela.motor?.({ livre: () => true }); // sem onde(): vale a posição que está no tabuleiro
  mostra();
}
export async function teoriaFinal(pos, tela, fim, sair) {
  const licao = (await json('teoria')).finais[pos.id]; if (!licao) return fim[1]();
  return abreLicao({ chave: pos.id, licao, nome: pos.nome, sub: `${pos.g} · teoria`, fen: pos.fen, lado: pos.fen.split(' ')[1], fim, sair }, tela);
}
export async function teoriaGrupo(grupo, tela, fim, sair) {
  const licao = (await json('teoria')).grupos[grupo];
  return abreLicao({ chave: 'g:' + grupo, licao, nome: licao.nome, sub: 'Teoria', fim, sair }, tela);
}
