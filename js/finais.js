// Finais: joga contra o motor; o juiz é a tabela exata (até 5 peças) ou o próprio motor.
import { $, esc, fig, jogo, uci, joga, legais, completaLance, json, motor, tabelas, S, salva, marca, hoje, maisDias, PASSOS, espera, aoTopo, conta, espelha, trocaCores, casaEspelhada, exata, nPecas } from './nucleo.js';
import { teoriaFinal, lida, texto } from './teoria.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const pecas = g => g.board().flat().filter(Boolean);
// Firme não é para sempre: depois de três acertos o final volta mais espaçado, até de seis em seis meses, e um erro o tira daqui.
export const firme = id => (S.finais[id]?.acertos || 0) >= 3 && !vencido(id);
export const vencido = id => { const x = S.finais[id]; return x && x.venc && x.venc <= hoje(); };

export async function julga(fen, lado, missao) {
  const v = tabelas.consulta(fen), g = jogo(fen), meu = g.turn() === lado ? 1 : -1;
  if (g.isCheckmate()) return { r: g.turn() === lado ? -1 : 1, exato: true }; if (g.isStalemate() || g.isInsufficientMaterial()) return { r: 0, exato: true };
  if (v !== null) return { r: v * meu, exato: true };
  const x = nPecas(fen) <= 7 ? await exata(fen) : null; if (x) return { r: x.r * meu || 0, exato: true };
  const a = await motor.analisa(fen, { prof: 20, ms: 20000 }), cp = a.cp * meu;
  return { r: missao === 'ganhe' ? (cp >= 110 ? 1 : 0) : (cp <= -200 ? -1 : 0), cp, exato: false, best: a.best };
}
// Lances que mantêm o resultado da posição (só com tabela exata)
export function mantem(fen) {
  const v = tabelas.consulta(fen); if (v === null) return null; const g = jogo(fen), l = [];
  for (const m of g.moves({ verbose: true })) { const h = jogo(m.after); const w = h.isCheckmate() ? -1 : h.isStalemate() || h.isInsufficientMaterial() ? 0 : tabelas.consulta(m.after); if (w === null) return null; if (-w === v) l.push(m); }
  return l;
}
export async function respostaRival(fen, pos, g, best) {
  // Nos estudos famosos, o rival segue a linha clássica enquanto você também segue.
  if (pos?.linha) { const l = pos.linha.split(' '), h = g.history({ verbose: true }).map(uci); if (h.every((u, i) => u === l[i]) && l[h.length]) return l[h.length]; }
  let k = mantem(fen); if (k?.length === 1) return uci(k[0]);
  // Entre os lances que não mudam o resultado, o rival escolhe os que deixam menos respostas certas: é aí que se erra.
  if (k) { const n = k.map(m => jogo(m.after).isGameOver() ? 99 : mantem(m.after)?.length ?? 50), min = Math.min(...n); k = k.filter((_, i) => n[i] <= min + 1); if (k.length === 1) return uci(k[0]); }
  if (!k && nPecas(fen) <= 7) { const x = await exata(fen), l = x && Object.keys(x.lances).filter(u => x.lances[u] === x.r); if (l?.length) { const a = await motor.analisa(fen, { prof: 20, ms: 20000, so: l }); return a.best; } }
  if (!k && best) return best; // o juiz já pensou nesta posição
  const a = await motor.analisa(fen, { prof: 20, ms: 20000, so: k ? k.map(uci) : null }); return a.best;
}
// Terminou com sucesso? Mate, promoção assegurada ou só reis contra dama/torre; na defesa, empate ou lances suficientes.
export function cumprida(g, pos, lado, meus, promoveu) {
  if (pos.m === 'empate') return g.isDraw() || meus >= (pos.n || 12);
  if (g.isCheckmate()) return g.turn() !== lado; if (pos.mate) return false;
  const p = pecas(g), eu = p.filter(x => x.color === lado), ele = p.filter(x => x.color !== lado);
  const dt = eu.some(x => 'qr'.includes(x.type)), s = l => l.reduce((a, x) => a + VAL[x.type], 0);
  if (ele.length === 1 && dt) return true;
  return !!promoveu && eu.some(x => x.type === 'q') && !ele.some(x => x.type === 'q') && s(eu) - s(ele) >= 4;
}

// Depois do primeiro acerto limpo, o final volta em outra posição com a mesma ideia.
async function varia(pos) {
  const v = (await json('variacoes'))[pos.id] || [], base = v.length ? v[Math.random() * v.length | 0] : pos.fen; let esp = Math.random() < .5, cor = Math.random() < .5; if (!v.length && !esp && !cor) esp = true;
  let fen = base; if (esp) fen = espelha(fen); if (cor) fen = trocaCores(fen);
  const linha = !v.length && pos.linha ? pos.linha.split(' ').map(u => casaEspelhada(u.slice(0, 2), esp, cor) + casaEspelhada(u.slice(2, 4), esp, cor) + u.slice(4)).join(' ') : undefined;
  return { fen, linha };
}
// como: direto = pula a teoria; ajuda = a teoria foi consultada no meio, então o acerto não conta como limpo;
// posicao = repete esta posição; exame = variação, uma tentativa e sem ajuda
export async function abreFinal(id, tela, aoFim, como = {}) {
  const lista = await json('finais'), orig = lista.find(p => p.id === id), { tab, painel } = tela, exame = como.exame;
  const outra = como.posicao || (exame || S.finais[id]?.acertos >= 1 ? await varia(orig) : null), pos = outra ? { ...orig, linha: undefined, ...outra } : orig, regra = outra ? (await json('teoria')).finais[id]?.regra : '';
  const treinar = extra => abreFinal(id, tela, aoFim, { direto: true, posicao: outra, ...extra });
  if (!como.direto && !exame && !S.finais[id]?.n && !lida(id)) return teoriaFinal(orig, tela, ['Treinar agora', () => treinar()], ['Já sei: testar sem ajuda', () => treinar({ prova: true })]);
  aoTopo(); const vez = tela.vez();
  let g = jogo(pos.fen); const lado = g.turn(); let limpo = !como.ajuda, meus = 0, acabou = false, ocupado = true, falhou = null; const prog = S.finais[id] || {};
  const mostraIdeia = !prog.n && !exame && !como.prova; let certo = false, ideia = mostraIdeia, ult = null, linha = [];
  const vivo = () => tela.vale(vez);
  const desenha = (msg = '', cls = '') => {
    if (!vivo()) return;
    tab.mostra(g.fen(), { lado, ult, modo: 'normal', marcas: falhou ? { [falhou.para]: 'ruim' } : {}, setas: falhou?.setas || [] });
    painel.innerHTML = `<header><p class="sub">${exame ? esc(exame) : esc(pos.g) + (firme(id) ? ' · firme' : prog.acertos ? ` · ${prog.acertos} de 3` : '') + (outra ? ' · variação' : '')}</p><h2>${exame && !acabou ? 'Qual é o plano?' : esc(pos.nome)}</h2></header>
      <p class="missao ${pos.m}">${lado === 'w' ? 'Brancas' : 'Pretas'}: ${pos.m === 'ganhe' ? (pos.mate ? 'dê mate' : 'ganhe') : 'segure o empate'}</p>
      ${ideia ? `<p class="ideia">${outra ? `<b>Mesma ideia, outra posição.</b> ${texto(regra)}` : texto(pos.ideia)}</p>` : ''}
      <div class="msg ${cls}" role="status">${msg}</div>
      <p class="lances">${linha.map((s, i) => (i % 2 === 0 ? `<b>${i / 2 + 1 | 0}${i === 0 && lado === 'b' ? '...' : '.'}</b> ` : '') + fig(esc(s))).join(' ')}</p>
      <div class="acoes">${falhou && !acabou ? '<button id="volta" class="pri">Voltar o lance</button>' : ''}${acabou ? '<button id="prox" class="pri">Continuar</button>' : ''}
      ${exame && !acabou ? '' : `${!ideia && !acabou ? '<button id="ver">Ver a ideia</button>' : ''}<button id="teo">Teoria</button>${exame ? '' : '<button id="denovo">Recomeçar</button>'}`}</div>`;
    const c = (i, f) => { const x = $('#' + i, painel); if (x) x.onclick = f; };
    c('ver', () => { ideia = true; limpo = false; desenha(msg, cls); }); c('denovo', () => treinar({ ajuda: como.ajuda, prova: como.prova && limpo })); c('teo', () => { if (exame) return teoriaFinal(orig, tela, ['Continuar o exame', () => aoFim(certo)], ['Continuar o exame', () => aoFim(certo)]); const ajuda = !acabou; teoriaFinal(orig, tela, ['Treinar agora', () => treinar({ ajuda })], ['Voltar ao treino', () => treinar({ ajuda })]); }); c('prox', () => aoFim(certo));
    c('volta', volta);
  };
  const volta = () => { g.undo(); linha.pop(); meus--; falhou = null; ocupado = false; const h = g.history({ verbose: true }).at(-1); ult = h ? [h.from, h.to] : null; desenha('Tente outro lance.'); };
  const registra = ok => {
    if (limpo || !ok) conta(ok); const x = { ...(S.finais[id] || {}) }, dia = hoje(); x.n = (x.n || 0) + 1; x.t = Date.now();
    if (ok && limpo) { if (x.ult !== dia) { const salto = como.prova && x.n === 1; x.acertos = salto ? 2 : Math.min(9, (x.acertos || 0) + 1); x.passo = salto ? 2 : Math.min(PASSOS.length - 1, (x.passo ?? -1) + 1); x.venc = maisDias(PASSOS[x.passo]); } x.ult = dia; }
    else { x.passo = -1; x.venc = maisDias(1); x.erros = (x.erros || 0) + (ok ? 0 : 1); if (!ok) x.acertos = Math.max(0, (x.acertos || 0) - 1); }
    S.finais[id] = x; salva('finais');
  };
  const vitoria = txt => { acabou = certo = true; registra(true); marca('finais'); const x = S.finais[id]; desenha(`<b>${txt}</b> ${limpo ? (x.acertos >= 3 ? `Final firme. Volta em ${PASSOS[x.passo]} dias, para não enferrujar.` : `Acerto limpo: ${x.acertos} de 3.${x.n === 1 && x.acertos === 2 ? ' Você já sabia: ele só volta em 15 dias, com outra posição.' : x.acertos === 1 ? ' Da próxima vez, a posição muda.' : ''}`) : 'Valeu como treino; amanhã este final volta.'}`, 'bom'); };
  const falha = async (m, antes, j) => {
    if (limpo) { limpo = false; registra(false); }
    const k = mantem(antes); let certos = k ? k.map(x => [x.from, x.to, x.san]) : [];
    if (!k) { const a = await motor.analisa(antes, { prof: 20, ms: 20000 }); const h = jogo(antes), y = a.best && joga(h, a.best); if (y) certos = [[y.from, y.to, y.san]]; }
    if (!vivo()) return; if (exame) acabou = true; falhou = { para: m.to, setas: certos.slice(0, 3).map(([a, b]) => [a, b, 'ok']) };
    desenha(`<b>${pos.m === 'ganhe' ? (j.r < 0 ? 'Esse lance perde.' : 'Esse lance deixa escapar a vitória.') : 'Esse lance perde.'}</b> ${certos.length ? `${certos.length === 1 ? 'O caminho era' : k ? 'Mantinham o resultado:' : 'O caminho era'} ${certos.slice(0, 4).map(x => fig(esc(x[2]))).join(', ')}${certos.length > 4 ? ` e mais ${certos.length - 4}` : ''}.` : ''}`, 'mau');
  };
  tab.livre = false; tab.semDicas = tab.pre = null; tab.bloq = () => { if (falhou && !acabou) volta(); return ocupado && !acabou; };
  // Depois de um erro, tocar no tabuleiro já volta o lance.
  tab.destinos = c => ocupado || acabou ? [] : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || acabou) return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return;
    ocupado = true; const antes = g.fen(), m = joga(g, u); linha.push(m.san); ult = [m.from, m.to]; meus++; desenha('Conferindo…');
    try {
      const j = await julga(g.fen(), lado, pos.m); if (!vivo()) return;
      if (pos.m === 'ganhe' ? j.r < 1 : j.r < 0) return falha(m, antes, j);
      if (cumprida(g, pos, lado, meus, false) && (g.isGameOver() || pos.m === 'empate')) return vitoria(pos.m === 'ganhe' ? 'Ganho.' : 'Empate garantido.');
      if (pos.m === 'ganhe' && (g.isDraw() || meus >= (pos.max || 60))) { if (limpo) { limpo = false; registra(false); } acabou = true; return desenha('<b>A posição continua ganha, mas você deu voltas demais.</b> Recomece com um plano mais direto.', 'mau'); }
      const r = await respostaRival(g.fen(), pos, g, j.best); if (!vivo()) return; await espera(60); const x = joga(g, r); linha.push(x.san); ult = [x.from, x.to];
      if (cumprida(g, pos, lado, meus, g.history({ verbose: true }).some(h => h.color === lado && h.promotion))) return vitoria(pos.m === 'ganhe' ? 'Ganho.' : 'Empate garantido.');
      if (pos.m === 'ganhe' && g.isDraw()) { if (limpo) { limpo = false; registra(false); } acabou = true; return desenha('<b>Empate por repetição.</b> A vitória exigia progresso.', 'mau'); }
      ocupado = false; desenha();
    } catch (e) { console.error(e); if (vivo()) { g.undo(); linha.pop(); meus--; ocupado = false; desenha('O motor não respondeu. Tente o lance de novo.', 'mau'); } }
  };
  const daqui = () => { const h = g.history({ verbose: true }).map(uci); return { fen: pos.fen, lances: h, k: h.length, lado, titulo: pos.nome }; };
  if (!exame) tela.motor?.({ fim: () => acabou, livre: () => acabou || !limpo, pronto: () => acabou || !ocupado, usa: () => { limpo = false; }, volta: () => desenha('Com o Stockfish, este não conta como acerto limpo.'), onde: daqui });
  desenha('Preparando a posição…');
  try { await tabelas.carrega('base'); for (const a of pos.tab || []) await tabelas.carrega(a, n => { const x = $('.msg', painel); if (vivo() && x) x.textContent = `Carregando a tabela exata deste final… ${(n / 1e6).toFixed(1).replace('.', ',')} MB`; }); } catch (e) { console.error(e); }
  try { await motor.liga(); } catch { if (vivo()) desenha('O motor não abriu neste navegador. Recarregue a página.', 'mau'); return; }
  if (!vivo()) return; ocupado = false; desenha(tabelas.consulta(g.fen()) !== null ? 'Sua vez. O juiz deste final é uma tabela exata.' : nPecas(g.fen()) <= 7 ? 'Sua vez. O juiz é a tabela exata, com internet, ou o motor.' : 'Sua vez. O juiz deste final é o motor.');
}
