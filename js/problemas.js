// Problemas do Lichess: tática, mates, ameaças, cálculo sem mover peças e relâmpago.
import { esperado, anotaTempo, relogio } from './tempo.js';
import { $, esc, fig, jogo, uci, joga, legais, completaLance, passaVez, csv, S, salva, marca, nota, pontua, placarNota, agenda, pendentes, espera, COLS, sobePassos, basico, inicial, FAMILIAS, PASSOS, maisDias } from './nucleo.js';

export const TEMAS = { fork: 'Garfo', pin: 'Cravada', skewer: 'Espeto', discoveredAttack: 'Ataque descoberto', doubleCheck: 'Xeque duplo', deflection: 'Desvio', attraction: 'Atração', interference: 'Interferência', intermezzo: 'Lance intermediário', capturingDefender: 'Eliminar o defensor', trappedPiece: 'Peça presa', xRayAttack: 'Raio X', clearance: 'Desobstrução', sacrifice: 'Sacrifício', hangingPiece: 'Peça solta', advancedPawn: 'Peão avançado', promotion: 'Promoção', underPromotion: 'Subpromoção', exposedKing: 'Rei exposto', kingsideAttack: 'Ataque ao roque', quietMove: 'Lance quieto', zugzwang: 'Zugzwang' };
export const PADROES = { backRankMate: 'Última fila', smotheredMate: 'Sufocado', anastasiaMate: 'Anastasia', arabianMate: 'Árabe', bodenMate: 'Boden', operaMate: 'Ópera', hookMate: 'Gancho', doubleBishopMate: 'Dois bispos', cornerMate: 'Canto', dovetailMate: 'Cauda de andorinha (Cozio)', swallowstailMate: 'Guéridon', epauletteMate: 'Dragonas', morphysMate: 'Morphy', pillsburysMate: 'Pillsbury', vukovicMate: 'Vukovic', killBoxMate: 'Caixa', triangleMate: 'Triângulo', blindSwineMate: 'Torres na sétima', balestraMate: 'Balestra' };
// O que é cada tema e o sinal que o anuncia: explicar vale mais do que dizer só "certo" ou "errado".
const SINAL = {
  fork: 'Garfo: uma peça ataca duas ao mesmo tempo. Sinal: duas peças rivais sem defesa ou o rei alinhado com outra peça.',
  pin: 'Cravada: a peça não pode sair porque atrás dela há algo mais valioso. Sinal: peças rivais na mesma linha ou diagonal. Ataque a cravada de novo.',
  skewer: 'Espeto: a peça valiosa da frente sai e a de trás cai. Sinal: rei ou dama alinhados com outra peça.',
  discoveredAttack: 'Ataque descoberto: a peça da frente sai com ameaça e libera a de trás. Sinal: uma peça sua tapando a linha da sua torre, bispo ou dama.',
  doubleCheck: 'Xeque duplo: só o rei pode se mover, então capturar e bloquear não servem. Sinal: descoberta em que as duas peças dão xeque.',
  deflection: 'Desvio: o defensor é obrigado a largar a tarefa. Sinal: uma peça rival guardando duas coisas.',
  attraction: 'Atração: você força uma peça, em geral o rei, a pisar na casa ruim. Sinal: um golpe que funcionaria se o rei estivesse uma casa ao lado.',
  interference: 'Interferência: uma peça sua corta a linha entre o defensor e o que ele defende.',
  intermezzo: 'Lance intermediário: antes de recapturar, uma ameaça maior. Sinal: numa troca, pergunte se há xeque antes da recaptura.',
  capturingDefender: 'Eliminar o defensor: tire a peça que segura tudo e colha o resto. Sinal: um alvo protegido por uma única peça.',
  trappedPiece: 'Peça presa: ela não tem casa segura. Sinal: dama ou bispo rival longe de casa, com poucas saídas.',
  xRayAttack: 'Raio X: a sua peça age através de outra. Sinal: torres ou damas alinhadas na mesma coluna.',
  clearance: 'Desobstrução: a sua própria peça atrapalha, então ela sai com ganho de tempo.',
  sacrifice: 'Sacrifício: material em troca de algo forçado. Só vale se cada resposta do rival for respondida; conte até o fim.',
  hangingPiece: 'Peça solta: estava sem defesa. Sinal: a cada lance do rival, veja o que ele deixou de proteger.',
  advancedPawn: 'Peão avançado: perto da promoção, ele vale como peça. Sinal: peão na sexta ou sétima fila.',
  promotion: 'Promoção: a ameaça de fazer dama desvia as peças rivais.',
  underPromotion: 'Subpromoção: a dama não serve aqui; outra peça dá xeque ou evita o afogamento.',
  exposedKing: 'Rei exposto: com poucos defensores por perto, xeques seguidos decidem.',
  kingsideAttack: 'Ataque ao roque: conte atacantes e defensores perto do rei. Com um atacante a mais, procure o sacrifício.',
  quietMove: 'Lance quieto: sem xeque nem captura, cria uma ameaça que não tem resposta.',
  zugzwang: 'Zugzwang: qualquer lance do rival piora a posição dele.',
  defensiveMove: 'Defesa: o melhor lance aqui evita uma perda e só depois conta vantagem.',
  backRankMate: 'Mate na última fila: o rei está preso pelos próprios peões. Sinal: nenhuma casa de fuga e poucos defensores na fila.',
  smotheredMate: 'Mate sufocado: o rei está cercado pelas próprias peças e só o cavalo alcança.'
};
// As ideias de cada família de finais: nome e o sinal que as anuncia.
export const IDEIAS = {
  quadrado: ['Regra do quadrado', 'Quadrado: se o rei rival não entra no quadrado do peão, ele passa sozinho.'], rei: ['Rei ativo', 'Rei ativo: no final, o rei é peça de ataque. Veja primeiro para onde ele pode ir.'], corrida: ['Corrida de peões', 'Corrida: conte os lances dos dois até a promoção e veja quem promove com xeque.'],
  afastado: ['Passado afastado', 'Passado afastado: ele atrai o rei rival, e o seu rei come os peões do outro lado.'], defesa: ['Defesa', 'Defesa: aqui se trata de não perder. Procure o único lance que segura.'], ruptura: ['Ruptura', 'Ruptura: um peão se entrega para outro passar.'], zugzwang: ['Zugzwang', 'Zugzwang: quem tem de jogar piora. Procure passar a vez.'],
  tecnica: ['Técnica', 'Técnica: a vantagem existe; o trabalho é não a devolver.'], mate: ['Mate no final', 'Mesmo com poucas peças há mate: rei na borda e uma peça que corta.'], troca: ['Qual troca fazer', 'Troca: antes de trocar, avalie o final que sobra.'], passado: ['Peão passado', 'Peão passado: apoie, empurre e obrigue o rival a parar tudo para detê-lo.'], setima: ['Sétima fila', 'Sétima: a torre ali prende o rei e ataca os peões por trás.'],
  espeto: ['Espeto', SINAL.skewer], garfo: ['Garfo', SINAL.fork], presa: ['Peça presa', SINAL.trappedPiece], bxn: ['Bispo contra cavalo', 'Bispo contra cavalo: o bispo gosta de peões dos dois lados; o cavalo, de alvos fixos de um lado só.'], bispos: ['Bispos da mesma cor', 'Bispos da mesma cor: ataque os peões que estão na cor deles.'], cavalos: ['Cavalos', 'Final de cavalos lembra o de peões: passado afastado e rei ativo decidem.'], opostos: ['Bispos opostos', 'Bispos opostos: quem ataca precisa de dois alvos; quem defende bloqueia na cor do próprio bispo.'],
  igual: ['Mesma peça menor', 'Torre e peça iguais dos dois lados: manda quem tem a torre mais ativa.'], desigual: ['Torre e bispo contra torre e cavalo', 'Peças diferentes: procure a estrutura que ajuda a sua e atrapalha a do rival.'], txp: ['Torre contra peça', 'Torre contra peça menor: abra linhas para a torre, ou faça uma barreira contra ela.']
};
const ideiaDe = p => p.temas.split(' ').filter(t => IDEIAS[t]);
const ORD = ['underPromotion', 'zugzwang', 'smotheredMate', 'backRankMate', 'doubleCheck', 'interference', 'intermezzo', 'xRayAttack', 'clearance', 'trappedPiece', 'capturingDefender', 'attraction', 'deflection', 'discoveredAttack', 'skewer', 'pin', 'fork', 'hangingPiece', 'quietMove', 'defensiveMove', 'promotion', 'advancedPawn', 'sacrifice', 'exposedKing', 'kingsideAttack'];
export const explicaTema = temas => { const t = temas.split(' '), i = t.filter(x => IDEIAS[x]).sort((a, b) => (a === 'tecnica') - (b === 'tecnica')); if (i.length) return IDEIAS[i[0]][1]; return SINAL[ORD.find(x => t.includes(x))] || (/mate/i.test(temas) ? 'Mate: comece pelos xeques e veja quais casas de fuga sobram para o rei.' : 'Sem tema único: o ganho vem de calcular cada resposta até o fim.'); };
const nomes = t => t.split(' ').map(x => IDEIAS[x] ? ['', IDEIAS[x][0]] : TEMAS[x] ? ['t:' + x, TEMAS[x]] : PADROES[x] ? ['m:' + x, PADROES[x]] : /^mateIn/.test(x) ? ['', 'Mate em ' + x.slice(6)] : null).filter(Boolean);
export const lancesMeus = p => p.lances.split(' ').length / 2 | 0;
const ARQ = { tatica: 'taticas', calculo: 'calculo', mates: 'mates', ameacas: 'ameacas', cegas: 'cegas', ...Object.fromEntries(Object.keys(FAMILIAS).map(f => ['fin-' + f, 'fin-' + f])) };
/* Problemas ao vivo do Lichess (no aplicativo). A posição vem como partida até o lance do rival. */
export const ANGULOS = [['mix', 'Misto'], ['Ruy_Lopez', 'Rui Lopes'], ['Sicilian_Defense_Alapin_Variation', 'Siciliana com c3'], ['Caro-Kann_Defense', 'Caro-Kann'], ['French_Defense', 'Francesa'], ['Queens_Pawn_Game', 'Peão da dama'], ['endgame', 'Finais'], ['middlegame', 'Meio-jogo'], ['defensiveMove', 'Defesa']];
export function leVivo(d) {
  const g = jogo('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), sans = d.game.pgn.replace(/\d+\.+/g, ' ').trim().split(/\s+/).slice(0, d.puzzle.initialPly + 1); let ant = g.fen(), ult = null;
  for (const s of sans) { ant = g.fen(); ult = g.move(s); } const lances = [uci(ult), ...d.puzzle.solution], t = jogo(ant); if (lances.length % 2 || !lances.every(u => joga(t, u))) throw Error('formato');
  return { id: d.puzzle.id, fen: ant, lances: lances.join(' '), rating: d.puzzle.rating, temas: d.puzzle.themes.join(' '), vivo: 1 };
}
export async function vivoLichess(ang) {
  const r = nota('tatica').r, dif = r > 1950 ? 'hardest' : r > 1650 ? 'harder' : 'normal'; const x = await fetch(`https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(ang)}&difficulty=${dif}`, { headers: { Accept: 'application/json' } }); if (!x.ok) throw Error(x.status); return leVivo(await x.json());
}
// Problemas mais fáceis, só para quem escolheu um nível abaixo; a revisão procura nos dois.
const FACIL = { tatica: p => !/mate/.test(p.temas), calculo: p => !/mate/.test(p.temas) && p.lances.split(' ').length > 2, mates: p => /mate/.test(p.temas) };
const fonte = async (modo, tudo) => { const a = await csv(ARQ[modo]); return FACIL[modo] && (tudo || basico()) ? [...a, ...(await csv('facil')).filter(FACIL[modo])] : a; };
export const achar = async (modo, id) => (await csv(ARQ[modo])).find(p => p.id === id) || (await fonte(modo, true)).find(p => p.id === id);

// Dificuldade escolhida: desloca o alvo. Pela conta da nota, dá uns 3 acertos em 4, 1 em 2 ou 1 em 3.
export const DIF = { leve: -190, justa: 0, puxada: 110 };
// Nota por tema de tática: cada problema mexe em todos os temas que ele tem.
function pontuaTemas(p, acerto, base) { for (const t of p.temas.split(' ')) if (TEMAS[t]) { const x = S.notas['t:' + t] || { r: base, n: 0 }, d = (x.n < 15 ? 32 : 16) * (acerto - 1 / (1 + 10 ** ((p.rating - x.r) / 400))); S.notas['t:' + t] = { r: Math.round(x.r + d), n: x.n + 1, t: Date.now() }; } salva('notas'); }
function pontuaIdeias(p, modo, acerto, base) { for (const t of ideiaDe(p)) { const k = `t:${modo.slice(4)}.${t}`, x = S.notas[k] || { r: base, n: 0 }; S.notas[k] = { r: Math.round(x.r + (x.n < 15 ? 32 : 16) * (acerto - 1 / (1 + 10 ** ((p.rating - x.r) / 400)))), n: x.n + 1, t: Date.now() }; } salva('notas'); }
export const notaIdeia = (fam, t) => S.notas[`t:${fam}.${t}`] || null;
export const temasNota = () => Object.keys(TEMAS).map(t => ({ ...S.notas['t:' + t], t })).filter(x => x.n >= 3).sort((a, b) => a.r - b.r);
export const temasFracos = () => temasNota().filter(x => x.r < nota('tatica').r - 25).slice(0, 3);
// Escolhe perto da sua nota, sem repetir os últimos vistos.
export async function escolhe(modo, filtro = () => true, ajuste = 0) {
  const l = (await fonte(modo)).filter(filtro), v = new Set(S.vistos[modo] || []), alvo = nota(modo).r + ajuste + (DIF[S.prefs.dif?.v] || 0);
  let c = l.filter(p => !v.has(p.id)); if (!c.length) c = l; if (!c.length) return null;
  for (let r = 75; r < 1600; r += 75) { const q = c.filter(p => Math.abs(p.rating - alvo) <= r); if (q.length >= 6 || (r > 1500 && q.length)) return q[Math.random() * q.length | 0]; }
  return c[Math.random() * c.length | 0];
}
const visto = (modo, id) => { S.vistos[modo] = [...(S.vistos[modo] || []).filter(x => x !== id), id].slice(-600); salva('vistos'); };
const numera = (g0, sans) => { let n = +g0.fen().split(' ')[5] || 1, b = g0.turn() === 'b'; return sans.map((s, i) => { const t = (!b ? `<b>${n}.</b> ` : i === 0 ? `<b>${n}...</b> ` : '') + s; if (b) n++; b = !b; return t; }).join(' '); };

/* Um problema do começo ao fim. tipo: normal | parado (cálculo: as peças não andam) | defender | criar */
export async function abreProblema(modo, p, tela, { aoFim, revisao, titulo, tipo = 'normal', aoVivo, famosa } = {}) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), seq = p.lances.split(' ');
  const g = jogo(p.fen), lado = (g.turn() === 'w') === (seq[0] === '-') ? 'w' : 'b'; tab.mostra(p.fen, { lado, modo: 'normal' });
  const t0 = Date.now(); let aj = false, i = 0, limpo = true, fim = false, espiou = 0, fase = tipo === 'defender' ? 'ameaca' : 'joga', ocupado = true, msg = '', cls = '', passo = null; const sans = [], fens = [];
  if (!aoVivo) painel.innerHTML = `<header><p class="sub">${esc(titulo || '')}</p></header>`;
  tab.pre = null; tab.livre = false; tab.semDicas = null; tab.destinos = () => []; tab.aoJogar = () => { }; tab.bloq = () => ocupado && !fim && tipo !== 'parado';
  await espera(aoVivo ? 150 : 320); if (!vivo()) return; const m0 = seq[0] === '-' ? null : joga(g, seq[0]); const ini = g.fen(), base = jogo(ini); const ult0 = m0 ? [m0.from, m0.to] : null; let ult = ult0; tab.mostra(ini, { lado, ult }); i = 1; ocupado = false;
  const total = lancesMeus(p), minhaN = nota(modo).r, esp = esperado(modo, p.rating, total, minhaN), rel = aoVivo || famosa ? 0 : relogio(), limite = esp * 2; let gasto = 0;
  const quem = lado === 'w' ? 'brancas' : 'pretas', matesDe = f => { const h = jogo(f); return h.moves({ verbose: true }).filter(x => jogo(x.after).isCheckmate()); };
  const pede = () => fase === 'ameaca' ? `<b>Qual mate o rival ameaça?</b> Imagine que é a vez das ${lado === 'w' ? 'pretas' : 'brancas'} e faça o lance de mate.`
    : fase === 'qual' ? '<b>Certo. E qual mate você ameaça agora?</b> Faça o lance como se o rival tivesse passado a vez.'
      : tipo === 'parado' ? `<b>${total} lances seus, sem mover as peças.</b> Toque na casa de origem e na de destino como se a posição já tivesse mudado. As respostas do rival aparecem na lista.`
        : tipo === 'criar' ? (i === 1 ? '<b>Jogue um lance quieto que cria ameaça de mate.</b> Sem xeque e sem captura.' : '<b>Continue.</b>')
          : tipo === 'defender' && i === 1 ? '<b>Agora jogue o melhor lance,</b> levando a ameaça em conta.' : `<b>Jogam as ${quem}.</b> ${modo === 'mates' ? `Mate em ${total}.` : 'Ache o melhor lance.'}`;
  const desenha = () => {
    if (!vivo() || aoVivo) return; const f = fim && passo !== null;
    painel.innerHTML = `<header><p class="sub">${esc(titulo || '')}${revisao ? ' · revisão' : ''}${rel && !fim ? ' · <span id="rel"></span>' : ''}</p>${fim ? `<h2>${famosa ? esc(famosa.nome) : limpo ? 'Certo' : 'Para rever'}</h2>` : `<p class="pede">${pede()}</p>`}</header>
      <div class="msg ${cls}" role="status">${msg}</div>
      <p class="lances">${sans.length ? numera(base, sans.map((s, k) => f ? `<button class="ln${k + 1 === passo ? ' on' : ''}" data-k="${k + 1}">${fig(esc(s))}</button>` : fig(esc(s)))) : ''}</p>
      ${fim && famosa ? `<p class="ideia">${esc(famosa.txt)}</p><p class="mini">${esc(famosa.quem)}${famosa.ano ? ', ' + famosa.ano : ''}</p><div class="passos"><button data-k="0" aria-label="Início">|‹</button><button id="ant" aria-label="Anterior">‹</button><button id="seg" aria-label="Seguinte">›</button><button data-k="${sans.length}" aria-label="Fim">›|</button></div>` : fim ? `<p class="temas">${nomes(p.temas).map(([k, t]) => k && tela.tutorial ? `<button data-tema="${k}">${esc(t)}</button>` : `<span>${esc(t)}</span>`).join('')}</p><p class="ideia">${esc(explicaTema(p.temas))}</p><div class="passos"><button data-k="0" aria-label="Início">|‹</button><button id="ant" aria-label="Anterior">‹</button><button id="seg" aria-label="Seguinte">›</button><button data-k="${sans.length}" aria-label="Fim">›|</button></div>` : ''}
      <div class="acoes">${fim ? `<button id="prox" class="pri">Próximo</button>` : ''}${!fim && tipo === 'parado' && sans.length ? '<button id="espia">Espiar 3 s</button>' : ''}${!fim ? '<button id="sol">Ver solução</button>' : famosa ? '' : `<a class="bt" target="_blank" rel="noopener" href="https://lichess.org/training/${encodeURIComponent(p.id)}">Abrir no Lichess</a>`}</div>`; sobePassos(painel);
    const c = (q, h) => { const x = $(q, painel); if (x) x.onclick = h; };
    painel.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => tela.desvio(v => tela.tutorial(b.dataset.tema, ['Voltar ao problema', v], ['Fechar', v])));
    c('#prox', () => aoFim?.(limpo)); c('#sol', () => { limpo = false; msg = 'Refaça a linha passo a passo abaixo.'; cls = 'mau'; encerra(); });
    c('#espia', async () => { espiou++; ocupado = true; tab.mostra(g.fen(), { lado, ult, seco: true }); await espera(3000); if (!vivo()) return; tab.mostra(ini, { lado, ult: ult0, seco: true }); ocupado = false; });
    c('#ant', () => vai(passo - 1)); c('#seg', () => vai(passo + 1)); painel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => vai(+b.dataset.k));
  };
  const vai = k => { passo = Math.max(0, Math.min(sans.length, k)); const f = fens[passo]; tab.mostra(f.fen, { lado, ult: f.ult }); desenha(); };
  const encerra = () => {
    if (fim) return; fim = true; ocupado = true; clearInterval(bate); gasto = Math.round((Date.now() - t0) / 1000); const h = jogo(ini); sans.length = 0; fens.length = 0; fens.push({ fen: ini, ult: ult0 });
    for (const u of seq.slice(1)) { const m = joga(h, u); if (!m) break; sans.push(m.san); fens.push({ fen: h.fen(), ult: [m.from, m.to] }); }
    if (famosa) { marca('famosas'); const x = { ...(S.finais['f:' + p.id] || {}) }; x.n = (x.n || 0) + 1; x.t = Date.now(); x.acertos = limpo ? (x.acertos || 0) + 1 : 0; x.passo = limpo ? Math.min(PASSOS.length - 1, (x.passo ?? 0) + 1) : 0; x.venc = maisDias(PASSOS[x.passo]); S.finais['f:' + p.id] = x; salva('finais'); msg = limpo ? `Achou. Volta em ${PASSOS[x.passo]} dias.` : msg || 'Veja a linha.'; cls = limpo ? 'bom' : 'mau'; return vai(limpo ? sans.length : 0); }
    const base = nota(modo).r, d = pontua(modo, p.rating, limpo ? (espiou ? .5 : 1) : 0); if (modo === 'tatica') pontuaTemas(p, limpo ? (espiou ? .5 : 1) : 0, base); if (modo.startsWith('fin-')) pontuaIdeias(p, modo, limpo ? 1 : 0, base); const noTempo = revisao || espiou || aj ? '' : anotaTempo(modo, gasto, esp, limpo); visto(modo, p.id); marca(modo); agenda(modo + ':' + p.id, { modo, id: p.id, tipo, ...(p.vivo ? { p } : {}) }, limpo && !espiou);
    const s = gasto; msg = `${msg ? msg + '<br>' : ''}${placarNota(modo, d, `Problema ${p.rating}: você tinha ${pontua.esp}% de chance. Levou ${s} s; o esperado era ${esp}${limpo && espiou ? ', com espiada' : ''}. ${noTempo || ''}${!limpo ? ' Volta em 3 dias na revisão.' : ''}`)}`; if (limpo) cls = 'bom';
    vai(limpo && tipo !== 'parado' ? sans.length : 0);
  };
  // Relógio opcional: só mostra, ou também limita ao dobro do tempo esperado.
  const bate = rel ? setInterval(() => { if (!vivo() && !tela.emEspera?.(vez) || fim) return clearInterval(bate); if (!vivo()) return; const s = (Date.now() - t0) / 1000 | 0, x = $('#rel', painel), f = v => `${v / 60 | 0}:${String(v % 60).padStart(2, '0')}`; if (x) { x.textContent = rel === 2 ? `faltam ${f(Math.max(0, limite - s))}` : `${f(s)} de ${f(esp)}`; x.className = s > esp ? 'desce' : ''; } if (rel === 2 && s >= limite && !document.hidden) { limpo = false; msg = 'Acabou o tempo.'; cls = 'mau'; encerra(); } }, 250) : 0;
  const errou = async txt => { if (aoVivo) return aoFim(false); limpo = false; msg = txt; cls = 'mau'; if (tipo === 'parado') return encerra(); desenha(); };
  tab.livre = tipo === 'parado'; tab.semDicas = () => tipo === 'parado' && i > 1; // no cálculo, só o primeiro lance mostra opções
  tab.destinos = c => ocupado || fim ? [] : fase !== 'joga' ? legais(jogo(passaVez(g.fen())))(c) : legais(g)(c);
  tab.aoJogar = async (de, para) => {
    if (ocupado || fim) return;
    if (fase !== 'joga') {
      const h = jogo(passaVez(g.fen())), u = await completaLance(tab, h, de, para); if (!u || !vivo()) return; const m = joga(h, u);
      if (!h.isCheckmate()) { tab.mostra(g.fen(), { lado, ult, marcas: { [para]: 'ruim' }, seco: true }); return errou(`${fig(esc(m.san))} não é mate. Procure de novo.`); }
      if (fase === 'ameaca') { fase = 'joga'; msg = `Isso: a ameaça é ${fig(esc(m.san))}.`; cls = 'bom'; tab.mostra(g.fen(), { lado, ult, setas: [[m.from, m.to, 'mal']], seco: true }); return desenha(); }
      fase = 'joga'; msg = `Isso: ${fig(esc(m.san))}.`; cls = 'bom'; tab.mostra(g.fen(), { lado, ult, setas: [[m.from, m.to, 'ok']], seco: true }); desenha(); await espera(700); return vivo() && rival();
    }
    const u = await completaLance(tab, g, de, para); if (!vivo()) return;
    if (!u) { if (tipo === 'parado') { msg = `${de}–${para} não é possível na posição imaginada.`; cls = 'mau'; desenha(); } return; }
    const m = joga(g, u); if (u !== seq[i] && !(g.isCheckmate())) {
      const t = `${fig(esc(m.san))} não é o melhor.`; g.undo(); tab.mostra(tipo === 'parado' ? ini : g.fen(), { lado, ult: tipo === 'parado' ? ult0 : ult, marcas: { [para]: 'ruim' }, seco: true }); return errou(tipo === 'parado' ? `${t} Compare com a linha:` : t + ' Tente de novo.');
    }
    msg = ''; cls = ''; sans.push(m.san); if (tipo !== 'parado') { ult = [m.from, m.to]; tab.mostra(g.fen(), { lado, ult, seco: true }); } i++;
    if (i >= seq.length || g.isCheckmate()) return aoVivo ? aoFim(true) : encerra();
    if (tipo === 'criar' && i === 2) { fase = 'qual'; return desenha(); }
    rival();
  };
  const rival = async () => {
    ocupado = true; if (tipo !== 'parado') await espera(aoVivo ? 110 : 200); if (!vivo()) return; const m = joga(g, seq[i]); i++; sans.push(m.san); ult = [m.from, m.to];
    if (tipo !== 'parado') tab.mostra(g.fen(), { lado, ult }); ocupado = false; tab.pinta(); desenha();
  };
  if (!aoVivo) tela.motor?.({ fim: () => fim, custo: 'erro', livre: () => fim || !limpo, pronto: () => fim || !ocupado, usa: () => { limpo = false; aj = true; }, volta: () => { msg = 'Com o Stockfish, este conta como erro. Termine a linha.'; cls = 'mau'; desenha(); }, onde: () => fim ? { fen: ini, lances: seq.slice(1), k: passo || 0, lado, titulo: famosa?.nome || `Problema ${p.rating}` } : { fen: ini, lances: seq.slice(1, i), k: i - 1, lado, titulo: `Problema ${p.rating}` } });
  tab.pinta(); desenha();
}

/* Posições famosas e estudos: mesma mecânica, sem mexer na nota, e com revisão espaçada própria. */
export const abreFamosa = (x, tela, aoFim) => abreProblema('famosas', { id: x.id, fen: x.ant ? x.ant[0] : x.fen, lances: [x.ant ? x.ant[1] : '-', ...x.sol].join(' '), rating: x.nv, temas: '' }, tela, { aoFim, famosa: x, titulo: `${x.g === 'Estudos' ? 'Estudo ou problema' : 'Posição de uma partida famosa'} · nível ${x.nv}` });

/* Relâmpago: 3 minutos, problemas curtos que ficam mais difíceis; três erros encerram. */
export async function relampago(tela, aoFim) {
  const l = inicial() ? [...await csv('facil'), ...await csv('relampago')].filter(p => p.lances.split(' ').length <= 4) : await csv('relampago'), { tab, painel } = tela, vez = tela.vez(); let certos = 0, erros = 0, fim = false; const usados = new Set(), falhas = [], t0 = Date.now(), DUR = 180;
  const rec = S.cegas.relampago?.v || 0; const resta = () => Math.max(0, DUR - (Date.now() - t0) / 1000);
  painel.innerHTML = `<header><p class="sub">Relâmpago · recorde ${rec}</p><p class="pede"><b id="rl-t">3:00</b></p></header><p class="placar"><b id="rl-c">0</b> certos <b id="rl-e">0</b> de 3 erros</p><div class="msg" id="rl-q"></div><div class="acoes"><button id="rl-x">Encerrar</button></div>`;
  const encerra = () => {
    if (fim) return; fim = true; clearInterval(rel); if (!tela.vale(vez)) return; tela.vez(); marca('relampago'); if (certos > rec) { S.cegas.relampago = { v: certos, t: Date.now() }; salva('cegas'); }
    tab.aoJogar = null; painel.innerHTML = `<header><p class="sub">Relâmpago</p><h2>${certos} certos</h2></header><div class="msg ${certos > rec ? 'bom' : ''}">${certos > rec ? 'Novo recorde.' : `Seu recorde é ${rec}.`} ${falhas.length ? 'Reveja os que escaparam:' : ''}</div><p class="acoes">${falhas.map(p => `<a class="bt" target="_blank" rel="noopener" href="https://lichess.org/training/${encodeURIComponent(p.id)}">${p.rating}</a>`).join('')}</p><div class="acoes"><button class="pri" id="rl-d">De novo</button><button id="rl-f">Continuar</button></div>`;
    $('#rl-d', painel).onclick = () => relampago(tela, aoFim); $('#rl-f', painel).onclick = () => aoFim(true);
  };
  $('#rl-x', painel).onclick = encerra;
  const rel = setInterval(() => { const r = resta(), x = $('#rl-t', painel); if (!x) return clearInterval(rel); x.textContent = `${r / 60 | 0}:${String(Math.floor(r % 60)).padStart(2, '0')}`; if (r <= 0) encerra(); }, 250);
  let v2 = vez; const sub = { tab, painel, vez: () => v2, vale: x => !fim && tela.vale(vez) };
  const prox = () => {
    if (fim || !tela.vale(vez)) return clearInterval(rel); const alvo = Math.max(450, Math.min(1300, Math.round(650 + (nota('tatica').r - 1050) * .44))) + certos * 45, c = l.filter(p => !usados.has(p.id) && Math.abs(p.rating - alvo) < 90), p = (c.length ? c : l.filter(p => !usados.has(p.id)))[Math.random() * (c.length || l.length - usados.size) | 0]; usados.add(p.id);
    $('#rl-q', painel).textContent = `Jogam as ${p.fen.split(' ')[1] === 'w' ? 'pretas' : 'brancas'}.`;
    abreProblema('relampago', p, sub, { aoVivo: true, aoFim: async ok => { if (fim) return; ok ? certos++ : (erros++, falhas.push(p)); $('#rl-c', painel).textContent = certos; $('#rl-e', painel).textContent = erros; tab.el.classList.add(ok ? 'pisca-ok' : 'pisca-mau'); await espera(220); tab.el.classList.remove('pisca-ok', 'pisca-mau'); if (erros >= 3) return encerra(); prox(); } });
  };
  prox();
}
