// Telas, sessão do dia e navegação.
import { $, esc, fig, json, csv, S, salva, sinc, aoSincronizar, marca, feitoHoje, hoje, nota, pendentes, agenda, Tabuleiro, motor, INICIO, jogo, umaVez, APP, legais, completaLance, joga, minhaNota, FAMILIAS, partida, levaProgresso, trazProgresso, maisDias, quem, nomeDe, inicial, basico, temTreino, usuarios, trocaUsuario, novoUsuario, apagaUsuario, usuarioId, jogosNuvem, nivelDe, leFoco } from './nucleo.js';
import { abreFinal, firme, vencido } from './finais.js';
import { abreProblema, escolhe, relampago, vivoLichess, ANGULOS, TEMAS, PADROES, lancesMeus, achar, temasNota, temasFracos, IDEIAS, notaIdeia, abreFamosa } from './problemas.js';
import { mede, vagas, acompanhaNota } from './foco.js';
import { teoriaGrupo, lida } from './teoria.js';
import { abreJuizo } from './juizo.js';
import { abreCegas, casasCalmo, NIVEIS, nivelSegue, proxCegas } from './cegas.js';
import { partidas, proximoErro, errosVencidos, acharErro, abreErro, abrePartida, derrotaPendente, marcaRevista, importa, buscaPerfil, perfil, contas, SITES, mesPGN, lichessPGN, consulta, temJogos, analisaErro, chaveErro, chance, TIPOS_ERRO, relogioDe, TIPOS_REL } from './partidas.js';
import { repertorio, proximaLinha, linhaVencida, sabida, abreLinha, desvios, nomeL, modoRep } from './aberturas.js';
import { gera, confere } from './pessoal.js';
import { emArea, aoPassar, segundos, periodo, minutos, AREAS_T, ORDEM_T, relogio } from './tempo.js';
import { PERG, respostas, respondeu, guardaPlano, alvos, categoria, temaDe, proximosTemas, comecaDia, trocaTema, etapas, fechaEtapa, dur, GRUPO, familiaDe, pesosFinais, escolheFamilia } from './plano.js';
import { barra as faixa, querBarra } from './barra.js';
import { abreRecria, pecasR } from './recria.js';
import { lista as listaMem, abreMemoria, proximaMem, situacao, libera } from './memoria.js';
import { abreTem } from './temtatica.js';
import { abreAnalise, analisar } from './analise.js';
import { telaProgresso, variacao } from './progresso.js';
import { temContas, conta, confereDados, abreSessao, assume, guardaPara, saiDaConta, apagaConta, trocaSenha, sincronizaConta, aoVivoLigado } from './conta.js';
import { tutoriais, viu, abreTutorial, comTutorial } from './tutorial.js';
import { abreDesafio, abrePartidaLivre, livrePendente, abreEscalada, quantos, estado, mudaForca, nomeForca, FORCAS } from './desafio.js';
import { modelos, feitaM, proximoModelo, abreModelo } from './modelo.js';
import { conectado, conecta, desconecta, sincroniza, repo, LINK_CHAVE } from './nuvem.js';

const painel = $('#painel'), tab = new Tabuleiro($('#tab')); let vez = 0, cont = 0, pilha = null, sf = null, sfT = 0, fimVisto = false, daAnalise = false;
const menu = m => $('main').classList.toggle('menu', m); // nos menus do celular o tabuleiro fica pequeno
const tela = {
  tab, painel, vez: () => { menu(false); tab.aoMarcar = null; sf = null; faixa.fecha(); pintaSf(); if (!pilha) emArea(fluxo ? alvoT.area : DONO[atual] || null, fluxo ? alvoT.etapa : null); return vez = ++cont; }, motor: s => { sf = s; fimVisto = false; pintaSf(); }, vale: v => v === vez, emEspera: v => { for (let p = pilha; p; p = p.ant) if (p.vez === v) return true; return false; }, emSessao: () => !!fluxo,
  // Abre outra tela por cima (análise, tutorial) e, na volta, devolve o exercício exatamente como estava.
  desvio(abrir, depois) {
    const P = { vez, sf, barra: faixa.aberta(), fimVisto, ant: pilha, nos: [...painel.childNodes], y: scrollY, m: $('main').classList.contains('menu'), t: { aoJogar: tab.aoJogar, destinos: tab.destinos, bloq: tab.bloq, semDicas: tab.semDicas, livre: tab.livre, aoMarcar: tab.aoMarcar }, v: { modo: tab.modo, lado: tab.orient, ult: tab.ult, marcas: tab.marcas, setas: tab.ls || [], seco: true }, fen: tab.fen, cs: tab.cs.onclick }; pilha = P; tab.cs.onclick = null;
    abrir(() => { if (pilha !== P) return; faixa.fecha(); pilha = P.ant; vez = P.vez; sf = P.sf; fimVisto = P.fimVisto; painel.replaceChildren(...P.nos); tab.pre = null; Object.assign(tab, P.t); tab.cs.onclick = P.cs; tab.mostra(P.fen, P.v); menu(P.m); pintaSf(); if (P.barra) abreBarra(); if (innerWidth < 860) scrollTo({ top: P.y }); depois?.(); });
  },
  tutorial: (id, fim, sair) => abreTutorial(id, tela, fim, sair).catch(erro),
  sparring: (o, volta) => abrePartidaLivre(tela, volta, o)
};
/* ---------- Stockfish no alto do tabuleiro, em qualquer exercício ---------- */
// Antes de terminar, a consulta conta como ajuda: o primeiro toque avisa e o segundo abre. Depois de terminar, é livre, e mover uma peça abre a análise naquele lance.
const pintaSf = (t = '', avisa) => { clearTimeout(sfT); const b = $('#motorb'); b.hidden = !sf; b.textContent = t || (faixa.aberta() ? 'Fechar Stockfish' : 'Stockfish'); b.classList.toggle('avisa', !!avisa); b.disabled = false; if (t) sfT = setTimeout(() => pintaSf(), 4000); };
const posSf = () => { const o = sf?.onde?.() || { fen: tab.fen, lado: tab.orient, titulo: 'Posição da lição' }, us = (o.lances || []).slice(0, o.k || 0); let ant = null; try { const g = jogo(o.fen); for (const u of us) { ant = g.fen(); if (!joga(g, u)) break; } return { o, fen: g.fen(), ant }; } catch { return null; } };
const segueBarra = () => { if (!sf || pilha?.vez === vez || !faixa.aberta()) return; const p = posSf(); if (p) faixa.poe(p.fen, p.ant); };
const analisaDaqui = u => { const p = posSf(); if (p) analisar(tela, { fen: p.o.fen, lances: p.o.lances || [], k: p.o.k || 0, lado: p.o.lado || tab.orient, titulo: p.o.titulo || 'Análise', jogar: u }); };
function abreBarra() { faixa.abre({ aoTocar: u => sf?.livre() && analisaDaqui(u), aoFechar: () => { querBarra(0); pintaSf(); } }); pintaSf(); segueBarra(); }
function aoTerminar() { // o exercício acabou: as peças ficam livres e a faixa volta sozinha para quem a usa
  fimVisto = true; if (querBarra()) abreBarra(); if (!sf.onde) return; tab.bloq = tab.pre = tab.semDicas = null; tab.livre = false;
  tab.destinos = c => { const p = posSf(); return p ? legais(jogo(p.fen))(c) : []; }; tab.aoJogar = async (a, b) => { const p = posSf(); if (!p) return; const u = await completaLance(tab, jogo(p.fen), a, b); if (u) analisaDaqui(u); }; tab.pinta();
}
new MutationObserver(() => { if (sf?.fim && !fimVisto && sf.fim() && !$('main').classList.contains('menu')) aoTerminar(); }).observe(painel, { childList: true, subtree: false });
let segT = 0; tab.aoMostrar = () => { clearTimeout(segT); segT = setTimeout(segueBarra, 90); };
$('#motorb').onclick = async () => {
  const s = sf, b = $('#motorb'); if (!s) return; if (faixa.aberta()) { faixa.fecha(); querBarra(0); return pintaSf(); } const livre = s.livre(); if (!livre && !b.classList.contains('avisa')) return pintaSf(`Conta como ${s.custo || 'ajuda'}. Abrir?`, true);
  pintaSf(); b.disabled = true; for (let i = 0; s.pronto && !s.pronto() && i < 60; i++) { await new Promise(r => setTimeout(r, 100)); if (sf !== s) return pintaSf(); } b.disabled = false; if (s.pronto && !s.pronto()) return pintaSf('Espere o lance do rival');
  const p = posSf(); if (!p || !/k/.test(p.fen.split(' ')[0]) || !/K/.test(p.fen.split(' ')[0])) return pintaSf('Sem reis: o motor não avalia'); querBarra(1); if (!s.livre()) { s.usa(); s.volta?.(); } if (sf === s) abreBarra();
};
const topo = () => { if (innerWidth < 860) scrollTo({ top: 0 }); };
const pref = (k, pad) => S.prefs[k]?.v ?? pad; const setPref = (k, v) => { S.prefs[k] = { v, t: Date.now() }; salva('prefs'); };
const erro = e => { console.error(e); painel.innerHTML = '<header><h2>Não carregou</h2></header><div class="msg mau">Verifique a conexão e tente de novo.</div><div class="acoes"><button class="pri" id="re">Tentar de novo</button></div>'; $('#re').onclick = () => abre(atual); };
const parado = (fen, lado, extra) => { tab.bloq = tab.pre = null; tab.aoJogar = null; tab.mostra(fen, { modo: 'normal', lado: lado || fen.split(' ')[1], seco: true, ...extra }); };

/* ---------- finais: qual é o próximo ---------- */
let CLASS = []; const pronto = json('finais').then(l => { CLASS = l; }).catch(() => { });
const FAM_DE = Object.fromEntries(Object.entries(GRUPO).map(([k, v]) => [v, k])), final = id => CLASS.find(x => x.id === id), nvTxt = n => n < 900 ? 'iniciante' : n < 1300 ? 'até 1300' : n < 1700 ? 'até 1700' : n < 2100 ? 'até 2100' : 'mestre';
// Primeiro os vencidos quando se acumulam; depois os novos do seu nível, do mais simples ao mais difícil; por fim, os muito abaixo ou acima, de vez em quando.
export const proxFinal = grupo => {
  const l = grupo ? CLASS.filter(x => x.g === grupo) : CLASS, n = minhaNota(), due = l.filter(x => S.finais[x.id]?.n && vencido(x.id)).sort((a, b) => S.finais[a.id].venc < S.finais[b.id].venc ? -1 : 1), novos = l.filter(x => !S.finais[x.id]?.n).sort((a, b) => a.nv - b.nv);
  const perto = novos.filter(x => x.nv >= n - 450 && x.nv <= n + 200); return (due.length > 3 ? due[0] : perto[0] || due[0] || novos.filter(x => x.nv < n - 450).at(-1) || novos[0] || [...l].sort((a, b) => (S.finais[a.id]?.venc || '') < (S.finais[b.id]?.venc || '') ? -1 : 1)[0])?.id;
};
const facilDemais = id => (final(id)?.nv || 0) < minhaNota() - 450 && !S.finais[id]?.n; // bem abaixo do nível: vai direto ao teste
const firmes = () => CLASS.filter(x => firme(x.id)).length;

/* ---------- revisão: poucos minutos, de tudo o que venceu ---------- */
const MAX_FILA = 24, DE_MODO = m => m.startsWith('fin-') ? 'finais' : m === 'cegas' ? 'cegas' : 'tatica';
let linhasDue = [], famosasL = [];
const preparaRevisao = async () => { try { linhasDue = (await repertorio()).linhas.filter(l => linhaVencida(l.id)); famosasL = await json('famosas'); } catch { } };
function revisoes() {
  const p = pendentes().sort((a, b) => a.venc < b.venc ? 1 : -1); let cortou = false; for (const x of p.splice(MAX_FILA)) { S.revisao[x.k] = { fim: 1, t: Date.now() }; cortou = true; } if (cortou) salva('revisao'); // o excesso antigo sai da fila
  const er = errosVencidos().slice(0, 4).map(id => ({ modo: 'erro', id, area: 'partidas' })), f = CLASS.filter(x => S.finais[x.id]?.n && vencido(x.id)).sort((a, b) => S.finais[a.id].venc < S.finais[b.id].venc ? -1 : 1).slice(0, 4).map(x => ({ modo: 'final', id: x.id, area: 'finais' })), ab = linhasDue.filter(l => linhaVencida(l.id)).slice(0, 3).map(l => ({ modo: 'linha', l, area: 'aberturas' })), fa = famosasL.filter(x => S.finais['f:' + x.id]?.venc <= hoje()).slice(0, 1).map(x => ({ modo: 'famosa', x, area: 'tatica' }));
  const pr = p.map(x => ({ ...x, area: DE_MODO(x.modo) })), r = []; for (let i = 0; i < 24; i++) for (const l of [er, pr, f, ab, fa]) if (l[i]) r.push(l[i]); return r; // um de cada tipo por vez
}

/* ---------- sessão: revisão curta e um tema só até o fim do tempo ---------- */
let fluxo = null, alvoT = { area: null, etapa: null };
const DONO = { partidas: 'partidas', jogar: 'partidas', mestres: 'partidas', analise: 'partidas', hoje: 'partidas', aberturas: 'aberturas', finais: 'finais', familia: 'finais', tatica: 'tatica', calculo: 'tatica', mates: 'tatica', tutoriais: 'tatica', cegas: 'cegas' }; // fora da sessão, o tempo vai para a área da tela
const vale = () => dur() === 15 ? .5 : 1;
const comTut = (id, ini) => comTutorial(id, tela, () => Promise.resolve(ini()).catch(erro))?.catch?.(erro);
// O assunto do dia dentro do tema fica guardado, para não mudar no meio.
function assunto(area) {
  const v = S.prefs.assunto?.v; if (v?.dia === hoje() && v[area]) return v[area]; const s = { finais: () => escolheFamilia(errosFinais()), tatica: assuntoTatica, aberturas: () => grupoAb, partidas: () => temJogos() ? 'erros' : 'mestres', cegas: () => 'trilha' }[area]();
  setPref('assunto', { ...(v?.dia === hoje() ? v : { dia: hoje() }), [area]: s }); return s;
}
let errosF = {}, grupoAb = ''; const errosFinais = () => errosF;
async function preparaTema(area) {
  if (area === 'finais') { errosF = {}; for (const p of (await partidas()).slice(0, 80)) for (const m of p.mom) if (m.k >= 40 && m.fen.split(' ')[0].replace(/[^qrbn]/gi, '').length <= 6) { const f = familiaDe(m.fen); errosF[f] = (errosF[f] || 0) + 1; } }
  if (area === 'aberturas') { const { grupos, linhas } = await repertorio(), l = await partidas(), v = grupos.map(g => { const q = linhas.filter(x => x.g === g.id), due = q.filter(x => linhaVencida(x.id)).length, nov = q.filter(x => !S.aber[x.id]?.n).length, j = l.filter(p => p.cor === g.cor && g.fam.includes(p.fam)), perda = j.reduce((a, p) => a + 1 - p.res, 0), ult = Math.max(0, ...q.map(x => S.aber[x.id]?.t || 0)); return [g.id, due * 1.5 + Math.min(4, nov) + perda * .4 - (Date.now() - ult < 3 * 864e5 ? 4 : 0) - q[0]?.p * .02]; }); grupoAb = v.sort((a, b) => b[1] - a[1])[0]?.[0] || grupos[0].id; }
}
function assuntoTatica() {
  const i = inicial(), P = { misto: i ? 50 : 42, calculo: i ? 12 : 32, mates: i ? 38 : 26 }, M = { misto: 'tatica', calculo: 'calculo', mates: 'mates' }, de = maisDias(-14); const v = Object.keys(P).map(k => { const m = M[k], x = nota(m), rec = Object.entries(S.notas).filter(([q]) => q.startsWith(`h:${m}:`) && q.slice(-10) >= de).reduce((s, [, y]) => s + y.n, 0); return [k, P[k] * (x.n >= 10 ? 1 + Math.max(-.25, Math.min(.5, (partida(m) - x.r) / 300)) : 1) / (1 + rec / 25)]; }).sort((a, b) => b[1] - a[1])[0][0];
  const fr = temasFracos(); return v === 'misto' && fr.length ? 'tema:' + fr[Math.floor(Date.now() / 864e5) % fr.length].t : v;
}
const nomeAssunto = (area, s) => area === 'finais' ? FAMILIAS[s] : area === 'tatica' ? (s?.startsWith('tema:') ? TEMAS[s.slice(5)] : { misto: 'Temas misturados', calculo: 'Cálculo', mates: 'Mates' }[s]) : area === 'aberturas' ? (GRUPOS_AB.find(g => g.id === s)?.nome || '') : area === 'partidas' ? (s === 'erros' ? 'Os seus erros' : 'Partidas de mestres') : 'A trilha até a partida sem ver';
let GRUPOS_AB = [];
// Um passo do tema. A ordem se repete até o tempo acabar: aprender, praticar, jogar contra o motor.
async function passo(area, n, f) {
  await preparaTema(area); const s = assunto(area), de = c => c[n % c.length], livre = (_, saiu) => saiu ? abre('hoje') : f();
  if (area === 'finais') {
    const g = GRUPO[s], x = de(inicial() ? ['c', 'p', 'p', 'p', 'c', 'p', 'p', 'p', 'g', 'p', 'p'] : ['c', 'p', 'p', 'p', 'g', 'p', 'p', 'c', 'p', 'p', 's', 'p', 'p']);
    if (x === 'c') { const id = proxFinal(g); return abreFinal(id, tela, f, facilDemais(id) ? { direto: true, prova: true } : {}); }
    if (x === 'g' || x === 's') return comTut(x === 'g' ? 'p:converter' : 'p:defender', () => abreDesafio(x === 'g' ? 'ganhar' : 'segurar', tela, f, null, s)); return treina('fin-' + s, f);
  }
  if (area === 'tatica') {
    if (n % 12 === 9) { const x = await proxFamosa(); if (x) return abreFamosa(x, tela, f); }
    if (s === 'calculo') return treina(n % 5 === 4 ? 'tatica' : 'calculo', f); if (s === 'mates') return treina(!inicial() && n % 3 === 2 ? 'ameacas' : 'mates', f);
    if (s.startsWith('tema:')) { const t = s.slice(5); if (!n && !viu('t:' + t)) return abreTutorial('t:' + t, tela, ['Treinar', f]).catch(() => treina('tatica', f, t)); return treina('tatica', f, n % 4 === 3 ? '' : t); }
    return !inicial() && n % 10 === 6 ? comTut('temtatica', () => abreTem(tela, f)) : treina('tatica', f, '');
  }
  if (area === 'aberturas') {
    const { grupos } = await repertorio(), g = grupos.find(x => x.id === s) || grupos[0]; if (n % 4 === 3) { const m = await mestreDe(g); if (m) return abreModelo(m, tela, livre); }
    const l = await proximaLinha(g.id); return comTut('aberturas', () => abreLinha(l, tela, livre));
  }
  if (area === 'partidas') {
    if (temJogos()) { const x = de(['d', 'e', 'e', 'e', 'g', 'e', 'e', 'm', 'e', 'e', 's']); if (x === 'd') return comTut('partidas', () => propria(f)); if (x === 'e') return umErro(f); if (x === 'm') return abreModelo(await proximoModelo(), tela, livre); return comTut(x === 'g' ? 'p:converter' : 'p:defender', () => abreDesafio(x === 'g' ? 'ganhar' : 'segurar', tela, f)); }
    const x = de(['m', 'l', 'g', 'l', 's']); if (x === 'm') return abreModelo(await proximoModelo(), tela, livre); if (x === 'l') return abreTutorial(await proximaLicao(), tela, ['Concluir', f]); return abreDesafio(x === 'g' ? 'ganhar' : 'segurar', tela, f);
  }
  if (n % 3 === 2) return abreRecria(tela, f); if (libera() && n % 6 === 4) return abreMemoria(await proximaMem(), tela, livre); return cegasCom(proxCegas(), f, true);
}
const proxFamosa = async () => { const l = await json('famosas'), n = minhaNota(), e = x => S.finais['f:' + x.id]; return l.filter(x => !e(x) && x.nv <= n + 350).sort((a, b) => Math.abs(a.nv - n) - Math.abs(b.nv - n))[0] || l.filter(x => e(x)?.venc <= hoje())[0] || null; };
const mestreDe = async g => { const l = (await json('mestres')).filter(m => m.cor === g.cor && g.fam.includes(m.fam)); return l.find(m => !feitaM(m.id)) || null; };
let etapaA = null;
async function segueSessao() {
  await pronto; if (comecaDia()) await preparaTema(temaDe()); const d = S.dias[hoje()], es = etapas(), e = es.find(x => !x.ok); if (!e) return fechaSessao(d);
  if (S.prefs.sessao?.v?.dia !== hoje()) setPref('sessao', { dia: hoje(), firmes: firmes(), seq: S.prefs.seq?.max || 0, notas: Object.fromEntries(MODOS().map(m => [m, nota(m).r])) });
  return roda(e);
}
async function roda(e) {
  fluxo = 'hoje'; etapaA = e; const f = umaVez(() => { marca('n:' + e.k); e.k === 'x' ? roda(e) : segueSessao(); }); topo();
  try {
    if (e.k === 'rev') { await preparaRevisao(); const r = revisoes()[0]; if (!r) { fechaEtapa('rev'); return segueSessao(); } alvoT = { area: r.area, etapa: 'a:rev' }; selo(); return await revisa(r, f); }
    alvoT = { area: e.area, etapa: 'a:' + e.k }; if (e.area === 'aberturas') GRUPOS_AB = (await repertorio()).grupos; selo(); await passo(e.area, feitoHoje('n:' + e.k), f); selo();
  } catch (x) { erro(x); }
}
const continua = area => { comecaDia(); return roda({ k: 'x', area, nome: AREAS_T[area] }); }; // treino além do plano: conta tempo e nota do mesmo jeito
function fechaSessao(d) { const novo = (d.ok || 0) < vale(); if (novo) { d.ok = vale(); salva('dias'); } fluxo = null; return novo || d.fim !== dur() ? (d.fim = dur(), salva('dias'), resumoSessao()) : abre('hoje'); }
const selo = () => { const b = $('#selo'), e = fluxo && etapaA; b.hidden = !e; if (!e) return; const s = segundos('a:' + e.k), s0 = e.k === 'rev' ? '' : nomeAssunto(e.area, S.prefs.assunto?.v?.[e.area]); b.textContent = `${e.nome}${s0 ? `: ${/^(Rui|Caro|Gambito|Índia)/.test(s0) || e.area === 'aberturas' ? s0 : s0.toLowerCase()}` : ''}${e.min ? ` · ${Math.min(e.min, Math.floor(s / 60))} de ${e.min} min` : ` · ${Math.floor(s / 60)} min`}`; };
aoPassar(() => { if (fluxo) selo(); });
// Às cegas: cada degrau abre com o próprio tutorial na primeira vez. O das cores leva à rodada sem relógio.
const TUT_CEGAS = { tatica: 'cegastat', partida: 'cegaspart' };
function cegasCom(id, fim, direto) {
  const t = TUT_CEGAS[id] || id, roda = () => Promise.resolve(abreCegas(id, tela, fim, null, direto)).catch(erro); if (viu(t)) return roda();
  return id === 'casas' ? abreTutorial('casas', tela, ['Treinar sem relógio', () => casasCalmo(tela, fim)], ['Pular', () => { setPref('lida:tut:casas', 1); roda(); }]).catch(erro) : comTutorial(t, tela, roda);
}
// Lições soltas: fundamentos para quem começa; depois decisão e estratégia.
async function proximaLicao() { const { licoes } = await tutoriais(), q = p => Object.keys(licoes).filter(k => k.startsWith(p)), l = [...(basico() ? q('b:') : []), ...q('p:'), ...q('e:')]; return l.find(k => !viu(k)) || l.sort((a, b) => S.prefs['lida:tut:' + a].t - S.prefs['lida:tut:' + b].t)[0]; }
async function revisa(r, fim) {
  if (r.modo === 'erro') { const x = await acharErro(r.id).catch(() => null); if (!x) { S.erros[r.id] = { t: Date.now() }; salva('erros'); return fim(); } return abreErro(x.p, x.m, tela, { aoFim: fim, revisao: true }); }
  if (r.modo === 'final') return abreFinal(r.id, tela, fim); if (r.modo === 'linha') return abreLinha(r.l, tela, (_, saiu) => saiu ? abre('hoje') : fim(), { sub: 'Revisão' }); if (r.modo === 'famosa') return abreFamosa(r.x, tela, fim);
  const p = r.p || await achar(r.modo, r.id).catch(() => null); if (!p) { delete S.revisao[r.k]; salva('revisao'); return fim(); }
  if (r.modo === 'cegas') return abreCegas('tatica', tela, fim, p); return abreProblema(r.modo, p, tela, { aoFim: fim, revisao: true, tipo: r.tipo || 'normal', titulo: TIT[r.modo] });
}
const semana = () => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [...Array(7)].map((_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return hoje(x); }); };
// Semanas seguidas com a meta cumprida; a atual só conta quando fecha, e não quebra a sequência antes de acabar.
const metaSem = () => respostas().dias, sessoesNaSemana = atras => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * atras); let n = 0; for (let i = 0; i < 7; i++) { n += Math.min(1, S.dias[hoje(d)]?.ok || 0); d.setDate(d.getDate() + 1); } return n; };
const meia = n => String(n).replace('.', ',');
const semanasSeguidas = () => { const m = Math.min(4, metaSem()); let n = sessoesNaSemana(0) >= m ? 1 : 0; for (let i = 1; i < 200; i++) { const x = sessoesNaSemana(i); if (x >= m) n++; else if (x < m / 2) break; } return n; }; // semana pela metade não soma, mas também não zera
const MODOS = () => [...Object.keys(INICIO), ...Object.keys(FAMILIAS).map(f => 'fin-' + f)];
async function resumoSessao() {
  tela.vez(); emArea(null); $('#selo').hidden = true; marcaNav('hoje'); parado(final(proxFinal()).fen); menu(true);
  const d = S.dias[hoje()] || {}, a = S.prefs.sessao?.v || {}, n = sessoesNaSemana(0), m = metaSem(), max = S.prefs.seq?.max || 0, tot = (d.certos || 0) + (d.erros || 0), seg = ORDEM_T.map(k => [k, segundos('s:' + k)]).filter(x => x[1] >= 30), t = temaDe(), px = proximosTemas(2)[1];
  const mud = MODOS().map(k => [k, nota(k).r - (a.notas?.[k] ?? nota(k).r)]).filter(x => x[1]);
  painel.innerHTML = `<header><p class="sub">Sessão completa</p><h1>${n >= m ? 'Semana fechada' : `${meia(n)} de ${m} na semana`}</h1></header>
    <section class="painelzinho"><div><b>${d.certos || 0}</b><span>acertos em ${tot}</span></div><div><b>${Math.round(seg.reduce((x, y) => x + y[1], 0) / 60)}</b><span>minutos ativos hoje</span></div><div><b>${semanasSeguidas()}</b><span>${semanasSeguidas() === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div></section>
    <h3>Onde foi o tempo</h3><ul class="mudou">${seg.map(([k, s]) => `<li><span>${AREAS_T[k]}${k === t ? ', o tema de hoje' : ''}</span><b>${minutos(s)}</b></li>`).join('')}</ul>
    ${mud.length ? `<h3>Notas de hoje</h3><ul class="mudou">${mud.map(([k, x]) => `<li><span>${TIT[k]}</span><b>${nota(k).r}</b><em class="${x > 0 ? 'sobe' : 'desce'}">${x > 0 ? '+' : '−'}${Math.abs(x)}</em></li>`).join('')}</ul>` : ''}
    ${max > (a.seq || 0) && max > 2 ? `<p class="ideia"><b>Recorde:</b> ${max} acertos seguidos.</p>` : ''}<p class="prox">Próximo tema: <b>${AREAS_T[px]}</b>.</p><div class="acoes"><button class="pri" id="rs">Concluir</button><button id="rm">Continuar em ${AREAS_T[t].toLowerCase()}</button></div>`;
  $('#rs').onclick = () => abre('hoje'); $('#rm').onclick = () => continua(t);
}
/* ---------- exame da família: cinco variações, uma tentativa, sem ajuda ---------- */
const doNivel = g => CLASS.filter(x => x.g === g && x.nv <= minhaNota() + 250);
async function exame(g) {
  const q = doNivel(g).map(x => [Math.random(), x.id]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]); let i = 0, ok = 0;
  const vai = () => { if (i >= q.length) return fim(); topo(); abreFinal(q[i], tela, r => { if (r) ok++; i++; vai(); }, { exame: `Exame de ${g.toLowerCase()} · ${i + 1} de ${q.length}` }).catch(erro); };
  const fim = () => {
    tela.vez(); const passou = ok >= q.length - 1, x = S.prefs['exame:' + g]?.v || {}; setPref('exame:' + g, { ok: passou || x.ok, melhor: Math.max(ok, x.melhor || 0), de: q.length }); tab.aoJogar = null; topo();
    painel.innerHTML = `<header><p class="sub">Exame de ${esc(g.toLowerCase())}</p><h2>${ok} de ${q.length}: ${passou ? 'aprovado' : 'ainda não'}</h2></header><div class="msg ${passou ? 'bom' : ''}">${passou ? 'Você resolveu posições que não tinha visto. Elas ainda voltam de tempos em tempos.' : `São necessários ${q.length - 1} acertos. Os que falharam voltam na revisão.`}</div><div class="acoes"><button class="pri" id="xf">Voltar</button><button id="xd">Refazer</button></div>`;
    $('#xf').onclick = () => abre('familia'); $('#xd').onclick = () => exame(g);
  };
  vai();
}
async function propria(f) {
  const p = await derrotaPendente(); if (!p) return umErro(f); topo(); return abrePartida(p, tela, ['Encerrar', feito => { marcaRevista(p.id); marca('propria'); f(feito); }], { palpite: true });
}
async function umErro(f) {
  if (!temJogos()) return treina('tatica', f); let x = await proximoErro(), rev = false; if (!x) { const l = (await partidas()).flatMap(p => p.mom.map(m => ({ p, m }))).sort((a, b) => (S.erros[chaveErro(a.p, a.m)]?.t || 0) - (S.erros[chaveErro(b.p, b.m)]?.t || 0)); x = l[0]; rev = true; } if (!x) return treina('tatica', f);
  topo(); return abreErro(x.p, x.m, tela, { aoFim: f || (() => umErro()), revisao: rev });
}

/* ---------- treino por modo ---------- */
// O tamanho da linha acompanha a nota da habilidade, em vez de ser fixo.
const autoLances = () => (r => r < 1450 ? 2 : r < 1850 ? 3 : r < 2150 ? 4 : 5)(nota('calculo').r), autoMate = () => 'mateIn' + (r => r < 1150 ? 1 : r < 1750 ? 2 : r < 2100 ? 3 : 4)(nota('mates').r);
const DIFS = [['leve', 'Mais leve'], ['justa', 'Na medida'], ['puxada', 'Mais puxada']], TXT_DIF = { leve: 'Você deve acertar uns 3 em cada 4.', justa: 'Você deve acertar cerca de metade.', puxada: 'Você deve acertar 1 em cada 3.' };
const seletorDif = () => `<h3>Dificuldade</h3>${chips('dif', DIFS, pref('dif', 'justa'))}<p class="mini">${TXT_DIF[pref('dif', 'justa')]} Vale para todos os problemas, também na sessão. A nota continua se ajustando sozinha.</p>`;
const ligaDif = f => painel.querySelectorAll('[data-dif]').forEach(b => b.onclick = () => { setPref('dif', b.dataset.dif); const y = scrollY; f().then(() => { menu(true); scrollTo({ top: y }); }); });
const TIT = { tatica: 'Tática', calculo: 'Cálculo', mates: 'Mates', ameacas: 'Ameaças de mate', cegas: 'Tática às cegas', ...Object.fromEntries(Object.entries(FAMILIAS).map(([k, v]) => ['fin-' + k, `Finais de ${{ peoes: 'peões', torre: 'torre', torremenor: 'torre com peça menor', menores: 'peças menores', dama: 'dama' }[k]}`])) };
// tema: undefined usa a escolha da tela; texto vazio força o misto
async function treina(modo, f, tema) {
  const t0 = modo === 'ameacas' ? 'mates' : modo; if (['tatica', 'calculo', 'mates'].includes(t0) && !viu(t0)) return comTutorial(t0, tela, () => treina(modo, f, tema)).catch(erro);
  try {
    let filtro = () => true, tipo = 'normal', titulo = TIT[modo];
    if (modo === 'tatica') { const t = tema ?? (fluxo ? '' : pref('tema', '')), fr = temasFracos(); if (t) { filtro = p => p.temas.split(' ').includes(t); titulo += ' · ' + TEMAS[t]; } else if (fr.length && Math.random() < .5) { const x = fr[Math.random() * fr.length | 0].t; filtro = p => p.temas.split(' ').includes(x); } } // metade do misto vem dos temas fracos, sem avisar
    if (modo === 'calculo') { const n = fluxo ? autoLances() : pref('lances', 0) || autoLances(); filtro = p => n < 5 ? lancesMeus(p) === n : lancesMeus(p) >= 5; tipo = 'parado'; titulo += ` · ${n === 5 ? '5 ou mais' : n} lances`; }
    if (modo === 'mates') { const m = (!fluxo && pref('mate', '')) || autoMate(); filtro = p => p.temas.split(' ').includes(m); titulo += PADROES[m] ? ' · ' + PADROES[m] : ''; }
    if (modo === 'ameacas') { tipo = fluxo ? (Math.random() < .5 ? 'defender' : 'criar') : pref('ameaca', 'defender'); filtro = p => p.temas.startsWith(tipo); titulo += tipo === 'defender' ? ' · ver e responder' : ' · criar'; }
    if (modo.startsWith('fin-')) { const fam = modo.slice(4), id = fluxo ? '' : pref('ideia:' + fam, ''), fraca = !id && Math.random() < .4 && Object.keys(IDEIAS).map(t => [t, notaIdeia(fam, t)]).filter(x => x[1]?.n >= 4 && x[1].r < nota(modo).r - 25).sort((a, b) => a[1].r - b[1].r)[0]?.[0]; if (id || fraca) filtro = p => p.temas.split(' ').includes(id || fraca); if (id) titulo += ' · ' + IDEIAS[id][0]; }
    const p = await escolhe(modo, filtro) || await escolhe(modo); if (!p) throw Error('sem problema');
    topo(); await abreProblema(modo, p, tela, { aoFim: f || (() => treina(modo)), tipo, titulo });
  } catch (e) { erro(e); }
}
async function aoVivo() {
  const ang = pref('angulo', 'mix'), v = tela.vez(); topo(); tab.aoJogar = null; painel.innerHTML = '<header><p class="sub">Direto do Lichess</p></header><p>Buscando um problema…</p>';
  try { const p = await vivoLichess(ang); if (!tela.vale(v)) return; await abreProblema('tatica', p, tela, { aoFim: aoVivo, titulo: `Lichess ao vivo · ${ANGULOS.find(a => a[0] === ang)?.[1] || ''}` }); }
  catch { if (!tela.vale(v)) return; painel.innerHTML = `<header><p class="sub">Direto do Lichess</p><h2>O Lichess não respondeu</h2></header><p>Verifique a internet. Enquanto isso, os problemas guardados no app funcionam normalmente.</p><div class="acoes"><button class="pri" id="vg">Treinar com os guardados</button><button id="vt">Tentar de novo</button></div>`; $('#vg').onclick = () => treina('tatica'); $('#vt').onclick = () => aoVivo(); }
}
const ESCOLHAS = [['w', 'De brancas, você começa com', [['e4', '1. e4'], ['d4', '1. d4'], ['c4', '1. c4'], ['Nf3', '1. ♘f3']]], ['e4', 'Contra 1. e4', [['e5', '1... e5'], ['c5', 'Siciliana'], ['e6', 'Francesa'], ['c6', 'Caro-Kann'], ['d5', 'Escandinava']]], ['d4', 'Contra 1. d4', [['d5', '1... d5'], ['Nf6', '1... ♘f6'], ['f5', 'Holandesa']]]];
const chips = (nome, itens, v) => `<div class="chips" role="group">${itens.map(([k, t, n]) => `<button data-${nome}="${k}" aria-pressed="${String(k) === String(v)}">${esc(t)}${n ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>`;
const ligaChips = (nome, chave, f, conv = x => x) => painel.querySelectorAll(`[data-${nome}]`).forEach(b => b.onclick = () => { setPref(chave, conv(b.dataset[nome])); f(); });
const blocoTemas = () => { const l = temasNota(), f = temasFracos(); return l.length < 5 ? '<p class="mini">Depois de uns 20 problemas de tática, os temas em que você mais falha aparecem aqui e passam a vir mais vezes.</p>' : f.length ? `<div class="indice">${f.map(x => `<button data-fr="${x.t}"><span>${TEMAS[x.t]}</span><small>nota ${x.r}, ${x.n} problemas</small></button>`).join('')}</div><p class="mini">São os seus mais fracos. Metade do treino misto vem deles, sem avisar. O melhor é ${TEMAS[l.at(-1).t].toLowerCase()}, com ${l.at(-1).r}.</p>` : '<p class="mini">Nenhum tema está bem abaixo da sua nota.</p>'; };
const cartaoNota = m => { const v = variacao(m, 7); setTimeout(() => { const b = $('#cn'); if (b) b.onclick = () => { setPref('prog', m); abre('progresso'); }; }); return `<p class="nota"><b>${nota(m).r}</b> sua nota${nota(m).n ? ` em ${nota(m).n} problemas` : ', ponto de partida'}${v ? `, <span class="${v > 0 ? 'sobe' : 'desce'}">${v > 0 ? '+' : '−'}${Math.abs(v)} em 7 dias</span>` : ''} <button id="cn" class="liga">Histórico</button></p>`; };

const TXT_TEMA = { finais: 'Teoria, problemas e jogo contra o motor, na mesma família', tatica: 'Um assunto por vez, com alguns misturados', aberturas: 'Um grupo de linhas e uma partida de mestre nele', partidas: 'Os seus erros, e posições para jogar', cegas: 'Um degrau da trilha e posições para recriar' };
const recordes = () => { const x = [['Acertos seguidos', S.prefs.seq?.max], ['Relâmpago', S.cegas.relampago?.v], ['Ganha ou empata?', S.prefs['rec:juizo']?.v && S.prefs['rec:juizo'].v + ' de 8'], ['Tem tática ou não?', S.prefs['rec:tem']?.v && S.prefs['rec:tem'].v + ' de 8'], ['Cor das casas', S.cegas.casas?.v], ['Lances acompanhados às cegas', S.cegas.segue?.v]].filter(r => r[1]); return x.length ? `<h3>Recordes</h3><ul class="mudou">${x.map(([n, v]) => `<li><span>${n}</span><b>${v}</b></li>`).join('')}</ul>` : ''; };

/* ---------- telas ---------- */
const BASE = `<details><summary>Por que o treino é assim: a pesquisa por trás</summary><ul class="lista">
  <li><b>Seus erros em toda sessão.</b> Em 44 mil jogadores do chess.com, rever as próprias partidas rendeu mais por hora do que jogar; acima de 1000 pontos, foi a única atividade com vantagem clara. O estudo é observacional. <a href="https://doi.org/10.1177/09567976261452568" target="_blank" rel="noopener">Southwick 2026</a></li>
  <li><b>Explicação depois de cada resposta.</b> Retorno que explica teve cerca do dobro do efeito de dizer só certo ou errado. <a href="https://doi.org/10.3389/fpsyg.2019.03087" target="_blank" rel="noopener">Wisniewski 2020</a></li>
  <li><b>Exercícios misturados.</b> Alternar tipos parecidos ajuda a distinguir um do outro. <a href="https://doi.org/10.1037/bul0000209" target="_blank" rel="noopener">Brunmair 2019</a></li>
  <li><b>Recriar posições.</b> Quem joga melhor guarda grupos maiores de peças depois de olhar por poucos segundos. Isso mostra ligação, não prova que o exercício faz subir. <a href="https://doi.org/10.1371/journal.pone.0118756" target="_blank" rel="noopener">Gong 2015</a></li>
  <li><b>Tempo como sinal.</b> Em partidas de profissionais, decisões mais demoradas saem, em média, piores. Por isso o app usa o tempo para achar padrões que faltam, e não para premiar quem pensa mais. <a href="https://arxiv.org/abs/2201.10808" target="_blank" rel="noopener">Sunde 2022</a></li>
  <li><b>Pouca gamificação.</b> O efeito na aprendizagem é moderado, e na motivação é instável. <a href="https://doi.org/10.1007/s10648-019-09498-w" target="_blank" rel="noopener">Sailer 2019</a></li>
  <li><b>Cores pelo contraste.</b> A ideia de que vermelho atrapalha o raciocínio não resistiu às replicações. <a href="https://doi.org/10.3758/s13423-020-01772-1" target="_blank" rel="noopener">Gnambs 2020</a></li>
  <li><b>Toque com margem.</b> Alvos para o polegar pedem 9 mm ou mais, e a casa do tabuleiro tem menos; por isso o toque na borda vale para o destino vizinho. <a href="https://doi.org/10.1145/1152215.1152260" target="_blank" rel="noopener">Parhi 2006</a></li>
  <li><b>Às cegas porque você quer.</b> É uma habilidade em si: aqui ela tem trilha própria, do sim ou não de cabeça até a partida inteira. Num levantamento com 104 jogadores, ela não se associou ao rating. <a href="https://doi.org/10.1016/j.lindif.2007.11.006" target="_blank" rel="noopener">Campitelli 2008</a></li></ul></details>`;
// Sincronização: conectar uma vez por aparelho, com uma chave que só abre o repositório do progresso.
function pintaNuvem(msg = '', ok) {
  const x = $('#nv'); if (!x) return; const m = `<div class="msg ${msg ? ok ? 'bom' : 'mau' : ''}" id="nvm" role="status">${esc(msg)}</div>`;
  if (conectado()) {
    x.innerHTML = `<p>${sinc.estado === 'chave' ? '<b>A chave deste aparelho parou de funcionar.</b> Desconecte e conecte de novo com uma chave nova. O progresso continua guardado aqui.' : sinc.estado === 'falha' ? 'Conectado, mas sem conseguir falar com o GitHub agora. O progresso está guardado aqui e vai assim que der.' : `Conectado a ${esc(repo())}.${sinc.quando ? ` Última sincronização: ${dataHora(sinc.quando)}.` : ' Sincronizando…'}`}</p><div class="linha-b lado"><button id="nvs">Sincronizar agora</button><button id="nvd">Desconectar este aparelho</button></div>${m}`;
    $('#nvs').onclick = async () => { $('#nvs').disabled = true; const r = await sincroniza(); pintaNuvem(r ? 'Tudo em dia.' : 'Não consegui agora. O progresso continua guardado aqui.', r); }; $('#nvd').onclick = () => { desconecta(); pintaNuvem('Desconectado. O progresso continua neste aparelho.', 1); }; return;
  }
  x.innerHTML = `<p>O progresso de ${esc(nomeDe(quem()))} passa a ser o mesmo em todos os aparelhos, guardado num repositório privado seu no GitHub. Precisa de uma conta no GitHub. Faça uma vez em cada aparelho.</p><ol class="lista"><li>Se ainda não tem, <a href="https://github.com/new?name=hermanito-progresso&visibility=private" target="_blank" rel="noopener">crie um repositório privado</a> chamado hermanito-progresso.</li><li><a href="${LINK_CHAVE}" target="_blank" rel="noopener">Crie a chave</a>. Em <b>Repository access</b>, marque <b>Only select repositories</b> e escolha esse repositório.</li><li>Toque em <b>Generate token</b>, copie e cole aqui.</li></ol><form id="nvf"><input type="text" name="username" value="herman.ito" autocomplete="username" hidden><label class="campo">Repositório<input type="text" id="nvr" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="seu-usuario/hermanito-progresso"></label><label class="campo">Chave<input type="password" id="nvt" autocomplete="off" autocapitalize="none" spellcheck="false" style="display:block;width:100%;margin:6px 0 10px;padding:10px;min-height:44px;border:1px solid var(--lin);border-radius:8px;background:var(--bg);font-weight:400;font-size:16px"></label><button id="nvc">Conectar</button></form>${m}`;
  $('#nvf').onsubmit = async e => { e.preventDefault(); const b = $('#nvc'), v = $('#nvt').value; b.disabled = true; b.textContent = 'Conectando…'; $('#nvm').textContent = ''; $('#nvm').className = 'msg'; try { await conecta($('#nvr').value, v); await TELAS.hoje(); menu(true); $('#nuvem').open = true; pintaNuvem(sinc.estado === 'falha' ? 'Chave guardada, mas a internet falhou. Vou tentar de novo sozinho.' : 'Conectado. O progresso deste aparelho já está sincronizado.', sinc.estado !== 'falha'); } catch (er) { if ($('#nvm')) { $('#nvm').className = 'msg mau'; $('#nvm').textContent = er.message; } if (b.isConnected) { b.disabled = false; b.textContent = 'Conectar'; } } };
}
const dataHora = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
function pintaPerfil() {
  const x = $('#perfil'); if (!x) return; const e = perfil.estado, q = jogosNuvem().quando, hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (!contas().length) { x.innerHTML = 'Sem usuário do chess.com ou do Lichess. <button id="pinf" class="liga">Informar</button>'; $('#pinf').onclick = () => abre('usuarios'); return; }
  x.innerHTML = `<b>${contas().map(c => `${SITES[c.site].nome}/${esc(c.user)}`).join(' e ')}</b>: ${e === 'buscando' ? esc(perfil.passo || 'buscando partidas novas…') : `${[q ? `o robô passou em ${dataHora(q)}` : '', e === 'ok' ? `este aparelho conferiu às ${hora(perfil.agora)}` : e === 'falha' ? `sem resposta agora de ${perfil.falhas.join(' e ')}` : ''].filter(Boolean).join(', ') || 'as partidas são analisadas neste aparelho'}.`} ${e === 'buscando' ? '' : '<button id="pbusca" class="liga">Buscar agora</button>'}`;
  const b = $('#pbusca'); if (b) b.onclick = () => buscaPerfil(pintaPerfil).then(n => { if (n && atual === 'partidas' && $('#pe')) TELAS.partidas().then(() => menu(true)); });
}
// Rating nas partidas rápidas, da mais antiga à mais nova
const grafElo = rap => { const e = rap.filter(p => p.elo).map(p => p.elo).reverse(); if (e.length < 5) return ''; const a = Math.min(...e), b = Math.max(...e), n = e.length - 1; return `<div><h3>Seu rating nas rápidas: ${e.at(-1)}</h3><svg class="graf" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Rating de ${e[0]} a ${e.at(-1)}"><polyline points="${e.map((v, i) => `${(i / n * 100).toFixed(1)},${(37 - (v - a) / (b - a || 1) * 34).toFixed(1)}`).join(' ')}"/></svg><p class="mini">De ${e[0]} a ${e.at(-1)} em ${e.length} partidas; máximo de ${b}.</p></div>`; };
const barra = (n, v) => `<div><span>${n}</span><i><u style="width:${Math.round(v * 100)}%"></u></i><b>${Math.round(v * 100)}%</b></div>`;
const TELAS = {
  async partidas() {
    const l = await partidas(); if (!l.length) return semPartidas(); const rap = l.filter(p => p.tc >= 600 && p.tc < 86400), der = rap.filter(p => p.res === 0), des = der.filter(p => p.ev.some(c => (p.cor === 'w' ? chance(c) : 100 - chance(c)) >= 80)).length, x = await proximoErro(), todos = l.flatMap(p => p.mom.map(m => ({ p, m }))), nov = todos.filter(e => !S.erros[chaveErro(e.p, e.m)]).length;
    parado(x ? x.m.fen : l[0].mom[0]?.fen || '8/8/8/8/8/8/8/8 w - - 0 1'); const fam = {}, fase = { Abertura: 0, 'Meio-jogo': 0, Final: 0 }, tipo = {}; rap.forEach(p => { const k = `${p.fam}, de ${p.cor === 'w' ? 'brancas' : 'pretas'}`; (fam[k] ??= [0, 0])[0]++; fam[k][1] += p.res; }); l.forEach(p => { p.mom.forEach(m => { const n = m.fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').replace(/[pk]/gi, '').length; fase[m.k < 20 ? 'Abertura' : n <= 6 ? 'Final' : 'Meio-jogo']++; const t = analisaErro(m, p.cor).tipo; tipo[t] = (tipo[t] || 0) + 1; }); });
    const rel = { n: 0, pressa: 0, apuro: 0 }; l.forEach(p => p.mom.forEach(m => { const r = relogioDe(p, m.k); if (r) { rel.n++; rel[r.tipo] = (rel[r.tipo] || 0) + 1; } })); const te = Object.values(fase).reduce((a, b) => a + b, 0) || 1, pts = rap.reduce((a, p) => a + p.res, 0) / (rap.length || 1), mais = pref('todasP', 0);
    painel.innerHTML = `<header><h1>Partidas</h1><p class="sub">Os seus erros viram exercícios, com a refutação e a melhor linha.</p></header><div class="acoes"><button class="pri" id="pe">Treinar meus erros</button><button id="pd">Rever uma derrota</button></div>
      <div class="degraus"><button id="pjg"><b>Contra o Stockfish</b><span>Ganhe a posição ganha, segure a pior ou jogue uma partida.</span></button><button id="pms"><b>Partidas de mestres</b><span>Nas suas aberturas, posições famosas e partidas de memória.</span></button><button id="pab"><b>Tabuleiro de análise</b><span>Qualquer posição, com o Stockfish e as tabelas exatas.</span></button></div>
      <section class="painelzinho"><div><b>${Math.round(pts * 100)}%</b><span>dos pontos em ${rap.length} partidas rápidas</span></div><div><b>${des}</b><span>de ${der.length} derrotas em que você chegou a estar ganhando</span></div><div><b>${nov}</b><span>erros ainda não treinados</span></div></section>
      ${APP ? `<p class="mini perfil" id="perfil"></p>` : ''}${grafElo(rap)}
      <h3>Em que fase você erra</h3><div class="barras">${Object.entries(fase).map(([k, v]) => barra(k, v / te)).join('')}</div>
      <h3>Que tipo de erro</h3><div class="barras">${Object.entries(tipo).sort((a, b) => b[1] - a[1]).map(([k, v]) => barra(TIPOS_ERRO[k], v / te)).join('')}</div>
${rel.n >= 5 ? `      <h3>Como estava o relógio nos erros</h3><div class="barras largas2">${Object.entries(TIPOS_REL).map(([k, v]) => barra(v, (rel[k] || 0) / rel.n)).join('')}</div><p class="mini">${rel.pressa / rel.n > .35 ? 'Muitos erros saem rápido demais, com tempo sobrando: aí o treino é parar e conferir.' : rel.apuro / rel.n > .35 ? 'Muitos erros vêm no apuro: o problema está no tempo gasto antes.' : 'A maior parte não vem do relógio.'} Medido em ${rel.n} erros com tempo registrado.</p>` : ''}
      <h3>Pontos por abertura</h3><div class="barras largas2">${Object.entries(fam).filter(([, v]) => v[0] > 3).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, v]) => barra(`${esc(k)} <small>${v[0]}</small>`, v[1] / v[0])).join('')}</div>
      <h3>Partidas</h3><div class="indice">${l.slice(0, mais ? 200 : 10).map(p => `<button data-p="${p.id}"><span>${p.res === 1 ? 'Venceu' : p.res ? 'Empatou com' : 'Perdeu para'} ${esc(p.adv)}</span><small>${p.d.slice(8)}/${p.d.slice(5, 7)}, ${esc(p.fam)}</small><small>${p.mom.length ? `${p.mom.length} erro${p.mom.length > 1 ? 's' : ''}` : 'limpa'}</small></button>`).join('')}</div>${l.length > 10 ? `<div class="acoes"><button id="pm">${mais ? 'Mostrar menos' : `Ver todas (${l.length})`}</button></div>` : ''}
      <details id="imp"><summary>Trazer partidas novas</summary><ol class="lista"><li>${contas().length ? `Baixe o arquivo do ${contas().map(c => `<a href="${c.site === 'chess' ? mesPGN(c.user) : lichessPGN(c.user, 30)}" target="_blank" rel="noopener">${SITES[c.site].nome}</a>`).join(' ou do ')}.` : 'Baixe as suas partidas em PGN, no chess.com ou no Lichess.'}</li><li>Escolha o arquivo aqui, ou cole o texto.</li><li>Deixe a página aberta: são uns 10 segundos por partida. Até 25 por vez, sem repetir as que já estão aqui.</li></ol><label class="campo">Arquivo PGN<input type="file" id="parq" accept=".pgn,.txt,text/plain,application/x-chess-pgn"></label><label class="campo">Ou cole o texto<textarea id="ptxt" rows="3"></textarea></label><div class="msg" id="pmsg" role="status"></div><div class="linha-b"><button id="pimp">Importar</button></div></details>`;
    pintaPerfil(); ajuda('partidas'); $('#pab').onclick = () => abre('analise'); $('#pjg').onclick = () => abre('jogar'); $('#pms').onclick = () => abre('mestres'); $('#pe').onclick = () => comTutorial('partidas', tela, () => umErro().catch(erro)); $('#pd').onclick = async () => { const p = await derrotaPendente(); if (!p) return umErro(); topo(); abrePartida(p, tela, ['Voltar', () => { marcaRevista(p.id); abre('partidas'); }], { palpite: true }); };
    const m = $('#pm'); if (m) m.onclick = () => { setPref('todasP', mais ? 0 : 1); const y = scrollY; TELAS.partidas().then(() => { menu(true); scrollTo({ top: y }); }); };
    painel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { topo(); abrePartida(l.find(p => p.id === b.dataset.p), tela, ['Voltar', () => abre('partidas')]); });
    $('#pimp').onclick = async () => {
      const q = $('#pmsg'), b = $('#pimp'), v = vez, a = $('#parq').files?.[0]; b.disabled = true; try { const t = a ? await a.text() : $('#ptxt').value; const r = await importa(t, s => { if (tela.vale(v)) q.textContent = s; }, () => tela.vale(v)); if (!tela.vale(v)) return; await TELAS.partidas(); menu(true); $('#imp').open = true; $('#pmsg').className = 'msg bom'; $('#pmsg').textContent = r.n ? `${r.n} partida${r.n > 1 ? 's' : ''} de ${r.nome} adicionada${r.n > 1 ? 's' : ''}.` : 'Nenhuma partida nova nesse arquivo.'; } catch (e) { if (!tela.vale(v)) return; q.className = 'msg mau'; q.textContent = /motor/.test(e.message) ? 'O motor não respondeu. Tente de novo.' : e.message; b.disabled = false; }
    };
  },
  async aberturas() {
    const { grupos, linhas } = await repertorio(), l = await partidas(), px = await proximaLinha(), dv = (await desvios()).slice(0, 6), g = jogo('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); px.l.split(' ').forEach(m => g.move(m)); parado(g.fen(), px.cor);
    const pontos = gr => { const q = l.filter(p => p.cor === gr.cor && gr.fam.includes(p.fam)); return q.length ? `${q.reduce((a, p) => a + p.res, 0).toLocaleString('pt-BR')} de ${q.length} nas suas partidas` : ''; };
    painel.innerHTML = `<header><h1>Aberturas</h1><p class="sub">${linhas.length} linhas curtas, ${linhas.filter(x => sabida(x.id)).length} já firmes.</p></header><div class="acoes"><button class="pri" id="ap">${S.aber[px.id]?.n ? 'Lembrar' : 'Aprender'}: ${nomeL(px.nome)}</button></div>
      <h3>Repertório</h3>${chips('rm', [['meu', 'O que eu jogo'], ['modelo', 'Modelo comentado']], modoRep())}<p class="mini" id="rmt">${modoRep() === 'meu' ? `${l.length ? `Montado com ${l.length} partidas suas e as respostas de mestres.` : 'Sem partidas suas, segue o que os mestres mais jogam. Escolha as suas respostas:'} <button id="rrf" class="liga">Refazer</button>` : 'Linhas escolhidas, com o motivo de cada lance.'}</p>${modoRep() === 'meu' && !l.length ? ESCOLHAS.map(([k, q, op]) => `<p class="pgr">${q}</p>${chips('esc-' + k, op, (S.prefs.represp?.v || {})[k] || '')}`).join('') : ''}
      <p class="mini">${modoRep() === 'meu' ? 'Primeira vez: siga as setas.' : 'Primeira vez: cada lance com o motivo.'} Depois, de memória, em 2, 6, 15, 40 e 90 dias.</p>
      ${dv.length ? `<h3>Onde você saiu do repertório</h3><div class="indice">${dv.map((d, i) => `<button data-d="${i}"><span>${d.n}${d.p.cor === 'b' ? '...' : '.'} ${fig(esc(d.jogou))}; aqui a linha é ${fig(esc(d.livro))}</span><small>${d.p.d.slice(8)}/${d.p.d.slice(5, 7)}, ${d.p.res === 1 ? 'venceu' : d.p.res ? 'empatou' : 'perdeu'}</small></button>`).join('')}</div>` : ''}
      ${grupos.map(gr => `<h3>${esc(gr.nome)}</h3><p class="mini">${esc(gr.ideia)} ${pontos(gr) ? `<b>${pontos(gr)}.</b>` : ''}</p><div class="indice">${linhas.filter(x => x.g === gr.id).map(x => { const e = S.aber[x.id], a = e?.n ? Math.min(3, Math.max(0, e.passo + 1)) : 0; return `<button data-l="${x.id}"><span>${nomeL(x.nome)}</span><small>${e?.n ? (linhaVencida(x.id) ? 'rever' : '') : 'nova'}</small><i class="pts" aria-label="${a} de 3">${[0, 1, 2].map(i => `<u class="${i < a ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('')}</div>`).join('')}`;
    painel.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { setPref('repmodo', b.dataset.rm); abre('aberturas'); }); const rf = $('#rrf'); if (rf) rf.onclick = () => gera().then(() => abre('aberturas')).catch(erro);
    for (const [k] of ESCOLHAS) painel.querySelectorAll(`[data-esc-${k}]`).forEach(b => b.onclick = () => { setPref('represp', { ...(S.prefs.represp?.v || {}), [k]: b.getAttribute('data-esc-' + k) }); gera().then(() => abre('aberturas')).catch(erro); });
    if (modoRep() === 'meu') confere(() => atual === 'aberturas' && !fluxo).catch(() => { });
    ajuda('aberturas'); const vai = x => { topo(); comTutorial('aberturas', tela, () => abreLinha(x, tela, () => abre('aberturas')).catch(erro)); }; $('#ap').onclick = () => vai(px); painel.querySelectorAll('[data-l]').forEach(b => b.onclick = () => vai(linhas.find(x => x.id === b.dataset.l))); painel.querySelectorAll('[data-d]').forEach(b => b.onclick = () => vai(linhas.find(x => x.id === dv[+b.dataset.d].id)));
  },
  async hoje() {
    if (vagas() === null) await mede().catch(() => { }); await pronto; const es = etapas(), d = S.dias[hoje()] || {}, tudo = (d.ok || 0) >= vale() || es.every(e => e.ok), andou = es.some(e => e.s > 5 || e.ok), sem = semana(), nSem = sessoesNaSemana(0), m = metaSem(), t = temaDe() || es.find(e => e.area).area, { p, porque } = alvos(), real = periodo(28), tr = Object.values(real).reduce((a, b) => a + b, 0), px = proximosTemas(4), r = respostas(), max = Math.max(...Object.values(p), ...ORDEM_T.map(a => tr ? real[a] / tr * 100 : 0));
    parado((final(proxFinal()) || CLASS[0]).fen); visto = resumo(); const atraso = (() => { const q = periodo(21), u = Object.values(q).reduce((a, b) => a + b, 0); return u > 900 ? `Previsto: ${p[t]}% do tempo. Feito nas últimas três semanas: ${Math.round(q[t] / u * 100)}%.` : porque[t]?.length ? `Motivo: ${porque[t].join('; ')}.` : `É a parte maior do seu plano agora: ${p[t]}% do tempo.`; })();
    painel.innerHTML = `<header><p class="sub">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${tudo ? 'Sessão completa' : `Hoje: ${AREAS_T[t]}`}</h1></header>
      ${tudo ? '' : chips('dur', [[15, '15 min'], [30, '30 min'], [60, '60 min']], dur())}
      <ol class="sessao">${es.map(e => `<li class="${e.ok ? 'ok' : ''}"><i style="flex:${e.min}"></i><b>${e.nome}</b><span>${e.k === 'rev' ? 'O que venceu, de todas as áreas' : TXT_TEMA[e.area]}</span><em>${e.ok ? 'feito' : e.s > 59 ? `${Math.floor(e.s / 60)} de ${e.min} min` : e.min + ' min'}</em></li>`).join('')}</ol>
      <div class="acoes"><button class="pri" id="ir">${tudo ? `Continuar em ${AREAS_T[t].toLowerCase()}` : andou ? 'Continuar a sessão' : 'Começar'}</button></div>
      <p class="mini">${tudo ? 'O tempo a mais também conta no plano. Se preferir, treine qualquer outra coisa pelo menu.' : `${atraso} Um tema só até o fim do tempo.`}</p>
      ${tudo ? '' : `<details id="troca"><summary>Prefiro outro tema hoje</summary>${chips('tema1', ORDEM_T.map(a => [a, AREAS_T[a]]), t)}<p class="mini">O plano compensa nos próximos dias.</p></details>`}
      ${respondeu() ? '' : '<div class="aviso"><b>Conte como você quer treinar.</b> São cinco perguntas, um minuto. O plano passa a seguir as suas respostas. <button id="pq" class="liga">Responder</button></div>'}
      <h3>Seu plano</h3><div class="planoB">${ORDEM_T.filter(a => p[a] || real[a]).map(a => { const c = categoria(a), v = tr ? Math.round(real[a] / tr * 100) : 0; return `<button data-ar="${a}"><b>${AREAS_T[a]}</b><i><u style="width:${v / max * 100}%"></u><s style="left:${p[a] / max * 100}%"></s></i><span>${tr ? `${minutos(real[a])}, ${v}%` : 'sem tempo ainda'} · plano ${p[a]}%</span><em>${c ? `nota ${c.r}` : ''}</em></button>`; }).join('')}</div>
      <p class="mini">Tempo ativo em 28 dias${tr ? `: ${minutos(tr)}` : ''}, dentro e fora da sessão. O traço é a parte prevista. Próximos dias: ${px.slice(1).map(a => AREAS_T[a].toLowerCase()).join(', ')}.</p>
      <div class="linha-b lado"><button id="vpl">Ver motivos e ajustar</button><button id="vpr">Notas e histórico</button></div>
      <section class="painelzinho"><div><b>${meia(nSem)}</b><span>de ${m} sessões na semana</span></div><div><b>${semanasSeguidas()}</b><span>${semanasSeguidas() === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div><b>${firmes()}</b><span>de ${CLASS.length} finais firmes agora</span></div></section>
      <div class="semana" aria-label="Dias da semana">${sem.map((q, i) => `<span class="${S.dias[q]?.ok >= 1 ? 'ok' : S.dias[q] && Object.keys(S.dias[q]).some(k => /^s:/.test(k) || ['certos', 'erros'].includes(k)) ? 'meio' : ''}${q === hoje() ? ' hj' : ''}">${'STQQSSD'[i]}</span>`).join('')}</div>
      <div class="degraus" id="hx"></div>
      ${recordes()}
      <details><summary>Como funciona e créditos (versão 17)</summary><p><b>Plano.</b> O app mede o tempo ativo em cada área e compara com o previsto. O tema do dia é a área mais atrasada, sem repetir mais de dois dias seguidos. As partes saem do seu nível, do que você perde nas suas partidas, das notas e das suas respostas. São uma escolha de método, não um número tirado de pesquisa.</p><p><b>Nível.</b> Cada habilidade tem a própria nota, que muda a cada problema, e cada família de finais também. O ponto de partida sai da sua nota de partidas.</p><p><b>Nada fica dominado para sempre.</b> Um final acertado volta em 2, 6, 15, 40, 90 e 180 dias, em outra posição com a mesma ideia; no erro, volta no dia seguinte. Problemas errados voltam em 3 e em 14 dias, e os seus próprios erros em 3, 14 e 45.</p><p><b>Tempo por problema.</b> O esperado cresce com o número de lances e com a dificuldade, e se ajusta ao seu ritmo.</p><p><b>Juiz.</b> Finais de até sete peças são julgados por tabelas exatas: as de até quatro, e algumas de cinco, ficam no aparelho; as outras vêm do Lichess, com internet. O resto é julgado pelo Stockfish, a partir da profundidade 20.</p><p>O progresso fica guardado no aparelho${temContas ? ' e, com uma conta, também no servidor, onde só você tem acesso' : ''}. Este app não tem ligação com o chess.com nem com o Lichess.</p><p>Problemas: base pública do Lichess (CC0). Aberturas: lichess-org/chess-openings (CC0). Motor: <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">Stockfish.js 19</a> (<a href="licencas/stockfish-GPL3.txt" target="_blank">GPL 3</a>). Tabelas: gerador de Ronald de Man, leitura por <a href="https://github.com/jdart1/Fathom" target="_blank" rel="noopener">Fathom</a> (MIT); até sete peças, serviço público do Lichess. Regras: chess.js (BSD). Peças: Colin M. L. Burnett (BSD).</p></details>`;
    painel.insertAdjacentHTML('beforeend', BASE + (APP && (!temContas || conectado()) ? '<details id="nuvem"><summary>Sincronizar entre aparelhos</summary><div id="nv"></div></details>' : '') + `<details id="levar"><summary>Levar meu progresso para outro aparelho</summary><p>${APP ? 'Copie o código de um aparelho e cole no outro.' : 'Copie este código e cole no aplicativo.'} Os dois progressos se juntam, sem apagar nada.</p><div class="linha-b"><button id="lvc">Copiar meu código</button></div><label class="campo">Colar um código<textarea id="lvt" rows="3"></textarea></label><div class="linha-b"><button id="lvi">Juntar</button></div><div class="msg" id="lvm" role="status"></div></details>`);
    pintaNuvem(); pintaExtras(); const lm = (t, ok) => { const m = $('#lvm'); m.textContent = t; m.className = 'msg ' + (ok ? 'bom' : 'mau'); }; $('#lvc').onclick = async () => { const c = levaProgresso(); try { await navigator.clipboard.writeText(c); lm('Copiado.', 1); } catch { $('#lvt').value = c; $('#lvt').select(); lm('Selecionei o código no campo: copie dali.', 1); } }; $('#lvi').onclick = () => { try { trazProgresso($('#lvt').value); TELAS.hoje().then(() => { menu(true); $('#levar').open = true; lm('Progresso reunido.', 1); }); } catch (e) { lm(e.message); } };
    partidas().then(l => { const n = l.filter(p => p.d > maisDias(-4) && p.mom.some(m => !S.erros[chaveErro(p, m)])); if (n.length && $('#ir')) $('.sessao').insertAdjacentHTML('afterend', `<p class="aviso"><b>${n.length} partida${n.length > 1 ? 's recentes' : ' recente'}</b> com erros ainda não revistos, em Partidas.</p>`); }).catch(() => { });
    $('#vpr').onclick = () => abre('progresso'); $('#vpl').onclick = () => abre('plano'); $('#ir').onclick = () => tudo ? continua(t) : segueSessao(); const q = $('#pq'); if (q) q.onclick = () => abre('plano');
    painel.querySelectorAll('[data-ar]').forEach(b => b.onclick = () => abre(b.dataset.ar));
    painel.querySelectorAll('[data-tema1]').forEach(b => b.onclick = () => { comecaDia(); trocaTema(b.dataset.tema1); preparaTema(b.dataset.tema1).then(() => TELAS.hoje()).then(() => menu(true)); });
    painel.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => { const n = +b.dataset.dur, d = S.dias[hoje()]; setPref('dur', n); if (respondeu()) guardaPlano({ min: n }); if (d?.tema) { d.dur = n; d.durT = Date.now(); salva('dias'); } TELAS.hoje().then(() => menu(true)); });
  },
  async plano() {
    await pronto; parado((final(proxFinal()) || CLASS[0]).fen); const r = respostas(), { p, porque } = alvos(), pr = pesosFinais(errosF), tf = Object.values(pr).reduce((a, b) => a + b.v, 0), novo = !respondeu();
    const muda = a => { const l = MODOS().filter(m => (a === 'finais' ? m.startsWith('fin-') : a === 'tatica' ? ['tatica', 'calculo', 'mates', 'ameacas'].includes(m) : a === 'cegas' && m === 'cegas') && nota(m).n); return l.length ? Math.round(l.reduce((s, m) => s + variacao(m, 30), 0) / l.length) : 0; };
    painel.innerHTML = `<header><h1>${novo ? 'Como você quer treinar?' : 'Seu plano'}</h1><p class="sub">${novo ? 'Cinco respostas. Você muda quando quiser.' : 'Mude uma resposta e o plano se refaz.'}</p></header>
      ${Object.entries(PERG).map(([k, [q, op]]) => `<h3>${q}</h3><div class="chips" role="group">${op.map(([v, t]) => `<button data-pg="${k}" data-v="${v}" aria-pressed="${Array.isArray(r[k]) ? r[k].includes(v) : String(r[k]) === String(v)}">${t}</button>`).join('')}</div>`).join('')}
      <div class="acoes"><button class="pri" id="plo">${novo ? 'Montar o meu plano' : 'Pronto'}</button></div>
      <h3>Como o tempo se divide</h3><ul class="mudou motivos">${ORDEM_T.map(a => `<li><span><b>${AREAS_T[a]}</b><br><small>${porque[a]?.length ? porque[a].join('; ') : 'parte normal para o seu nível'}</small></span><b>${p[a]}%</b>${muda(a) ? `<em class="${muda(a) > 0 ? 'sobe' : 'desce'}">${muda(a) > 0 ? '+' : '−'}${Math.abs(muda(a))}</em>` : ''}</li>`).join('')}</ul><p class="mini">À direita, a mudança média das notas em 30 dias. As partes são recalculadas todo dia; nenhuma área fica abaixo de cerca de 10%.</p>
      <h3>Dentro dos finais</h3><div class="barras">${Object.entries(pr).sort((a, b) => b[1].v - a[1].v).map(([k, x]) => barra(FAMILIAS[k], x.v / tf)).join('')}</div><p class="mini">Peões vêm primeiro no começo; torre com peça menor cresce com o nível. Os erros das suas partidas puxam a família em que você mais perde.</p>
      <h3>Relógio nos problemas</h3>${chips('rl', [[0, 'Sem relógio'], [1, 'Mostrar'], [2, 'Com limite']], relogio())}<p class="mini">Mesmo sem relógio, o app compara o seu tempo com o esperado. Com limite, você tem o dobro do esperado.</p>`;
    painel.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { const k = b.dataset.pg, v = /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v, x = respostas(); let n = v; if (Array.isArray(x[k])) { n = x[k].includes(v) ? x[k].filter(y => y !== v) : [...x[k], v]; const o = k === 'gosta' ? 'evita' : 'gosta'; guardaPlano({ [k]: n, [o]: x[o].filter(y => !n.includes(y)) }); } else guardaPlano({ [k]: n }); if (k === 'min' && !S.dias[hoje()]?.ok) { const d = S.dias[hoje()]; if (d?.dur) { d.dur = n; d.durT = Date.now(); salva('dias'); } } const y = scrollY; TELAS.plano().then(() => { menu(true); scrollTo({ top: y }); }); });
    painel.querySelectorAll('[data-rl]').forEach(b => b.onclick = () => { setPref('relogio', +b.dataset.rl); const y = scrollY; TELAS.plano().then(() => { menu(true); scrollTo({ top: y }); }); }); $('#plo').onclick = () => { guardaPlano({}); abre('hoje'); };
  },
  async progresso() {
    const nomes = { ...Object.fromEntries(MODOS().filter(m => !m.startsWith('fin-') || nota(m).n).map(m => [m, TIT[m]])), partidas: 'Partidas' }, sel = nomes[pref('prog', 'tatica')] ? pref('prog', 'tatica') : 'tatica'; parado('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'w');
    const t = await telaProgresso(sel, nomes, innerWidth < 860 ? innerWidth - 32 : 560); painel.innerHTML = `<header><h1>Seu progresso</h1><p class="sub">A nota de cada habilidade, dia a dia.</p></header>${chips('pg', Object.entries(nomes), sel)}<h2 class="pgt">${sel === 'partidas' ? 'Partidas' : nomes[sel]}</h2>${t.html}`;
    t.liga(painel); ligaChips('pg', 'prog', () => { const y = scrollY; TELAS.progresso().then(() => { menu(true); scrollTo({ top: y }); }); });
  },
  async finais() {
    await pronto; await preparaTema('finais'); const hj = temaDe() === 'finais' && S.prefs.assunto?.v?.dia === hoje() && S.prefs.assunto.v.finais, f0 = hj || escolheFamilia(errosF), pr = pesosFinais(errosF), ordem = Object.keys(FAMILIAS).sort((a, b) => pr[b].v - pr[a].v); parado((final(proxFinal(GRUPO[f0])) || CLASS[0]).fen);
    painel.innerHTML = `<header><h1>Finais</h1><p class="sub">Cinco famílias, da iniciante à de mestre.</p></header><div class="acoes"><button class="pri" id="pf">Treinar ${TIT['fin-' + f0].slice(10)}</button></div>
      <div class="degraus">${ordem.map(k => { const l = CLASS.filter(x => x.g === GRUPO[k]), n = nota('fin-' + k), ve = l.filter(x => S.finais[x.id]?.n && vencido(x.id)).length; return `<button data-fam="${k}" class="${k === f0 ? 'atual' : ''}"><b>${FAMILIAS[k]}</b><span>${l.filter(x => firme(x.id)).length} de ${l.length} posições firmes${ve ? `, ${ve} para rever` : ''}${errosF[k] ? `. ${errosF[k]} erro${errosF[k] > 1 ? 's' : ''} nas suas partidas` : ''}</span><small>${n.n ? n.r : `~${n.r}`}</small></button>`; }).join('')}
      <button id="pj"><b>Ganha ou empata?</b><span>Oito posições para julgar sem jogar.</span><small>${S.prefs['rec:juizo']?.v ? `recorde ${S.prefs['rec:juizo'].v}` : ''}</small></button></div>
      <p class="mini">À direita, a sua nota em cada família; com ~, é só o ponto de partida. A ordem segue o seu nível e os seus erros. Nada fica dominado para sempre: o que está firme volta de tempos em tempos.</p>`;
    ajuda('finais'); $('#pf').onclick = () => continuaFam(f0); painel.querySelectorAll('[data-fam]').forEach(b => b.onclick = () => { setPref('fam', b.dataset.fam); abre('familia'); });
    $('#pj').onclick = () => { topo(); comTutorial('juizo', tela, () => abreJuizo(tela, () => abre('finais')).catch(erro)); };
  },
  async familia() {
    await pronto; const k = FAMILIAS[pref('fam', '')] ? pref('fam', '') : 'peoes', g = GRUPO[k], modo = 'fin-' + k, l = CLASS.filter(x => x.g === g), px = proxFinal(g), sel = pref('ideia:' + k, ''), cs = await csv(modo), cont = {}; for (const p of cs) for (const t of p.temas.split(' ')) if (IDEIAS[t]) cont[t] = (cont[t] || 0) + 1; parado(final(px).fen);
    const ids = Object.entries(cont).filter(x => x[1] >= 25).sort((a, b) => b[1] - a[1]), e = S.prefs['exame:' + g]?.v, meus = doNivel(g), feitos = meus.filter(x => S.finais[x.id]?.n).length, n = minhaNota(); let gr = '';
    painel.innerHTML = `<header><h1>${FAMILIAS[k]}</h1><p class="sub">${cs.length.toLocaleString('pt-BR')} problemas, do nível ${Math.min(...cs.map(p => p.rating))} ao ${Math.max(...cs.map(p => p.rating))}.</p></header>${cartaoNota(modo)}
      <div class="acoes"><button class="pri" id="ft">Treinar ${sel ? IDEIAS[sel][0].toLowerCase() : 'a família'}</button></div>
      <h3>Ideias</h3>${chips('id', [['', 'Todas'], ...ids.map(([t]) => [t, IDEIAS[t][0], notaIdeia(k, t)?.n >= 4 ? notaIdeia(k, t).r : ''])], sel)}<p class="mini">O número é a sua nota na ideia. Sem escolher, as mais fracas vêm mais vezes.</p>
      <h3>Jogue contra o Stockfish</h3><div class="linha-b lado"><button id="fg">Ganhe a posição ganha</button><button id="fs">Segure a posição pior</button></div>
      <h3>Posições clássicas</h3><div class="indice"><button data-g="${g}" class="fund"><span>Fundamentos: a lógica por trás</span><small>${lida('g:' + g) ? 'lido' : 'teoria'}</small></button><button id="fx" class="fund" ${feitos < Math.min(5, meus.length) ? 'disabled' : ''}><span>Exame da família</span><small>${feitos < Math.min(5, meus.length) ? `${feitos} de ${Math.min(5, meus.length)} praticadas` : e ? `melhor: ${e.melhor} de ${e.de}` : 'liberado'}</small></button>
      ${l.map(x => { const s = S.finais[x.id] || {}, a = Math.min(3, s.acertos || 0), h = nvTxt(x.nv) !== gr ? `<h3>${(gr = nvTxt(x.nv)).replace(/^\w/, c => c.toUpperCase())}${x.nv <= n + 200 && x.nv >= n - 450 ? ' <span class="selo">seu nível</span>' : ''}</h3>` : ''; return `${h}<button data-f="${x.id}"><span>${esc(x.nome)}</span><small>${x.m === 'ganhe' ? 'ganhar' : 'empatar'}${s.n ? (vencido(x.id) ? ', rever' : s.venc ? `, volta ${s.venc.slice(8)}/${s.venc.slice(5, 7)}` : '') : ''}</small><i class="pts" aria-label="${a} de 3 acertos">${[0, 1, 2].map(i => `<u class="${i < a ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('')}</div>`;
    const v = () => abre('familia'), re = () => { const y = scrollY; TELAS.familia().then(() => { menu(true); scrollTo({ top: y }); }); }; $('#ft').onclick = () => treina(modo); painel.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { setPref('ideia:' + k, b.dataset.id); re(); });
    for (const [q, t, tu] of [['#fg', 'ganhar', 'p:converter'], ['#fs', 'segurar', 'p:defender']]) $(q).onclick = () => { topo(); comTutorial(tu, tela, () => abreDesafio(t, tela, v, null, k).catch(erro)); };
    $('#fx').onclick = () => exame(g).catch(erro); painel.querySelector('[data-g]').onclick = () => { topo(); teoriaGrupo(g, tela, ['Ir para as posições', v], ['Sair', v]).catch(erro); };
    painel.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => abreSecaoFinal(b.dataset.f); b.onpointerenter = q => { if (q.pointerType === 'mouse') parado(final(b.dataset.f).fen); }; });
  },
  async tatica() {
    parado('r1bqk2r/pppp1Bpp/2n2n2/2b1p1N1/4P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', 'w'); const t = pref('tema', '');
    painel.innerHTML = `<header><h1>Tática</h1><p class="sub">Problemas do Lichess perto da sua nota.</p></header>${cartaoNota('tatica')}<div class="acoes"><button class="pri" id="tt">Treinar ${t ? TEMAS[t].toLowerCase() : 'misto'}</button></div><div class="degraus"><button id="tq"><b>Tem tática ou não?</b><span>Oito posições. Só metade tem golpe, e ninguém avisa.</span></button><button id="tc"><b>Cálculo</b><span>A linha inteira, sem mover as peças.</span></button><button id="tm"><b>Mates e ameaças</b><span>Ver, responder e criar ameaças de mate.</span></button><button id="tcg"><b>Às cegas</b><span>Da cor das casas à partida sem ver, e recriar posições.</span></button><button id="tr"><b>Relâmpago</b><span>Três minutos contra o relógio.</span></button><button id="tesc"><b>Escalada</b><span>Um relógio por posição. Cada acerto, uma mais difícil.</span></button></div>${seletorDif()}<h3>Seus temas</h3>${blocoTemas()}<h3>Direto do Lichess</h3>${chips('g', ANGULOS, pref('angulo', 'mix'))}<div class="linha-b lado">${APP ? '<button id="tl">Treinar aqui</button>' : ''}<a class="bt" target="_blank" rel="noopener" href="https://lichess.org/training/${pref('angulo', 'mix')}">Abrir no Lichess</a><a class="bt" target="_blank" rel="noopener" href="https://lichess.org/">Jogar no Lichess</a></div><p class="mini">${APP ? 'Problemas novos, sem fim, inclusive das suas aberturas. Precisa de internet.' : 'No celular, com o app do Lichess instalado, o link costuma abrir direto nele.'}</p><h3>Tema</h3>${chips('t', [['', 'Misto'], ...Object.entries(TEMAS)], t)}${t ? `<div class="linha-b"><button id="tte">Como funciona: ${TEMAS[t].toLowerCase()}</button></div>` : ''}<p class="mini">No misto você não sabe o tema antes, como na partida. O relâmpago usa padrões mais fáceis contra o relógio: serve para o blitz.</p>`;
    ajuda('tatica'); ligaDif(TELAS.tatica); painel.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { setPref('tema', b.dataset.fr); treina('tatica'); }); $('#tt').onclick = () => treina('tatica'); $('#tq').onclick = () => { topo(); comTutorial('temtatica', tela, () => abreTem(tela, () => abre('tatica')).catch(erro)); }; $('#tc').onclick = () => abre('calculo'); $('#tcg').onclick = () => abre('cegas'); $('#tesc').onclick = () => { topo(); comTutorial('p:tempo', tela, () => abreEscalada(tela, () => abre('tatica'))); }; $('#tm').onclick = () => abre('mates'); $('#tr').onclick = () => comTutorial('relampago', tela, () => relampago(tela, () => abre('tatica')).catch(erro)); ligaChips('t', 'tema', TELAS.tatica); ligaChips('g', 'angulo', () => { const y = scrollY; TELAS.tatica().then(() => { menu(true); scrollTo({ top: y }); }); });
    const te = $('#tte'); if (te) te.onclick = () => { topo(); tela.tutorial('t:' + t, ['Treinar este tema', () => treina('tatica')], ['Voltar', () => abre('tatica')]); };
    const tl = $('#tl'); if (tl) tl.onclick = () => aoVivo();
  },
  async calculo() {
    parado('r1b2rk1/pp1nqppp/2p1pn2/8/2BP4/2N1PN2/PPQ2PPP/2KR3R w - - 0 11', 'w'); const n = pref('lances', 0), a = autoLances();
    painel.innerHTML = `<header><h1>Cálculo</h1><p class="sub">O tabuleiro não se mexe. Você informa a linha inteira de cabeça.</p></header>${cartaoNota('calculo')}<h3>Lances seus na linha</h3>${chips('n', [[0, `Automático (${a === 5 ? '5 ou mais' : a})`], [2, '2'], [3, '3'], [4, '4'], [5, '5 ou mais']], n)}<div class="acoes"><button class="pri" id="cc">Calcular</button></div><ol class="lista"><li>Liste os lances candidatos: xeques, capturas, ameaças.</li><li>Vá até o fim da linha antes do primeiro toque.</li><li>No automático, a linha cresce com a sua nota de cálculo. Na sessão é sempre assim.</li></ol>${seletorDif()}`; ligaDif(TELAS.calculo);
    ajuda('calculo'); $('#cc').onclick = () => treina('calculo'); ligaChips('n', 'lances', TELAS.calculo, Number);
  },
  async mates() {
    parado('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'w', { setas: [['d1', 'd8', 'ok']] }); const v = pref('mateSel', inicial() ? autoMate() : 'defender'), am = v === 'defender' || v === 'criar';
    const txt = v === 'defender' ? 'Primeiro você mostra o mate que o rival ameaça. Depois joga o melhor lance.' : v === 'criar' ? 'Um lance quieto, sem xeque nem captura, que ameaça mate. Depois você mostra qual.' : PADROES[v] ? 'Mates com este desenho, em dois ou mais lances.' : `Mate forçado em ${v.slice(6)}.`;
    painel.innerHTML = `<header><h1>Mates e ameaças</h1><p class="sub">${txt}</p></header>${cartaoNota(am ? 'ameacas' : 'mates')}<div class="acoes"><button class="pri" id="ma">Treinar ${v === 'defender' ? 'ver e responder' : v === 'criar' ? 'criar ameaça' : esc(PADROES[v] ? PADROES[v].toLowerCase() : 'mate em ' + v.slice(6))}</button></div><h3>Ameaças de mate</h3>${chips('m', [['defender', 'Ver e responder'], ['criar', 'Criar a ameaça']], v)}<h3>Dar mate</h3>${chips('m', (basico() ? [1, 2, 3, 4] : [2, 3, 4, 5]).map(i => ['mateIn' + i, 'Em ' + i]), v)}<h3>Padrões</h3>${chips('m', Object.entries(PADROES), v)}`;
    ajuda(PADROES[v] ? 'm:' + v : 'mates'); $('#ma').onclick = () => { setPref(am ? 'ameaca' : 'mate', v); treina(am ? 'ameacas' : 'mates'); }; ligaChips('m', 'mateSel', TELAS.mates);
  },
  async cegas() {
    tab.aoJogar = null; tab.mostra('8/8/8/8/8/8/8/8 w - - 0 1', { modo: 'oculto', lado: 'w' }); const px = proxCegas(), m = [1, 2, 3].map(n => S.prefs['rec:mental:' + n]?.v || 0), st = { casas: S.cegas.casas?.v ? `${S.cegas.casas.v} pontos` : '', mental: m[0] ? `${m.filter(v => v >= 11).length} de 3 níveis` : '', rotas: S.cegas.rotas?.v ? `${S.cegas.rotas.v} de 6` : '', segue: `${nivelSegue()} lances`, tatica: nota('cegas').n ? `nota ${nota('cegas').r}` : '', partida: S.cegas.partida?.pgn ? 'em andamento' : '' };
    painel.innerHTML = `<header><h1>Às cegas</h1><p class="sub">${NIVEIS.filter(n => n.feito()).length} de 6 degraus até jogar uma partida sem ver.</p></header><div class="acoes"><button class="pri" data-c="${px}">Seu degrau: ${NIVEIS.find(n => n.id === px).nome}</button></div><div class="degraus">${NIVEIS.map(n => `<button data-c="${n.id}" class="${n.feito() ? 'ok' : n.id === px ? 'atual' : ''}"><b>${n.nome}</b><span>${n.txt} <em>Meta: ${n.meta}.</em></span><small>${n.feito() ? 'firme' : st[n.id] || ''}</small></button>`).join('')}</div><h3>Com o tabuleiro</h3><div class="degraus"><button id="crec"><b>Recriar a posição</b><span>Olhe alguns segundos e remonte: toque na peça e depois na casa.</span><small>${pecasR()} peças</small></button><button data-c="alcance"><b>Alcance no tabuleiro</b><span>Marcar casas, contar atacantes e achar peças sem defesa.</span></button></div><div class="linha-b"><button id="cgt">Tutoriais: como funciona cada degrau</button></div>`;
    painel.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const r = () => { topo(); cegasCom(b.dataset.c, b.dataset.c === 'tatica' ? r : () => abre('cegas')); }; r(); });
    $('#crec').onclick = () => { const r = (_, mais) => { if (_ === true && mais) return abreRecria(tela, r).catch(erro); abre('cegas'); }; abreRecria(tela, r).catch(erro); };
    const cg = $('#cgt'); if (cg) cg.onclick = () => abre('tutoriais');
  }
};
/* ---------- jogar, analisar, aprender, perfil ---------- */
// "Como funciona" ao lado do título de cada seção
const ajuda = id => { const s = $('#painel header .sub'); if (!s) return; s.insertAdjacentHTML('beforeend', ' <button class="liga" id="aj">Como funciona</button>'); $('#aj').onclick = () => { topo(); tela.tutorial(id, ['Voltar', () => abre(atual)], ['Voltar', () => abre(atual)]); }; };
async function pintaExtras() {
  const { licoes } = await tutoriais().catch(() => ({ licoes: null })); if (!licoes || !$('#hx')) return; const id = await proximaLicao(); if (!$('#hx')) return;
  $('#hx').innerHTML = `<button id="hl"><b>Lição: ${esc(licoes[id].nome)}</b><span>Quatro minutos, com posição e pergunta.</span></button><button id="ht"><b>Tutoriais</b><span>Como funciona cada exercício, os temas táticos e a estratégia.</span></button>${APP ? `<button id="hp"><b>${temContas && !conta() ? 'Criar conta' : 'Usuários'}</b><span>${temContas && !conta() ? 'O mesmo treino em todos os aparelhos, em tempo real.' : 'Trocar de usuário, adicionar outro ou chamar um amigo.'}</span></button>` : ''}`;
  $('#hl').onclick = () => { topo(); tela.tutorial(id, ['Concluir', () => abre('hoje')], ['Voltar', () => abre('hoje')]); }; $('#ht').onclick = () => abre('tutoriais'); const p = $('#hp'); if (p) p.onclick = () => abre('usuarios');
}
function semPartidas() {
  parado('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'w'); const u = contas().length;
  painel.innerHTML = `<header><h1>Partidas</h1><p class="sub">Os seus erros viram exercícios, com a refutação e a melhor linha.</p></header><p>${u ? 'Ainda não há partidas suas aqui. O app busca as mais recentes e analisa neste aparelho. Leva uns 10 segundos por partida.' : 'Informe o seu usuário do chess.com ou do Lichess para o app buscar as suas partidas.'}</p><div class="acoes"><button class="pri" id="sp">${u ? 'Buscar as minhas partidas' : 'Informar meu usuário'}</button></div>${u && APP ? '<p class="mini perfil" id="perfil"></p>' : ''}<div class="degraus"><button id="pjg"><b>Contra o Stockfish</b><span>Ganhe a posição ganha, segure a pior ou jogue uma partida.</span></button><button id="pms"><b>Partidas de mestres</b><span>Nas suas aberturas, posições famosas e partidas de memória.</span></button><button id="pab"><b>Tabuleiro de análise</b><span>Qualquer posição, com o Stockfish e as tabelas exatas.</span></button></div>`;
  pintaPerfil(); $('#pab').onclick = () => abre('analise'); $('#pjg').onclick = () => abre('jogar'); $('#pms').onclick = () => abre('mestres'); $('#sp').onclick = () => { if (!u) return abre('usuarios'); $('#sp').disabled = true; buscaPerfil(pintaPerfil).then(n => { if (atual !== 'partidas' || !$('#sp')) return; if (n) return abre('partidas'); $('#sp').disabled = false; const x = $('#perfil'); if (x) x.insertAdjacentHTML('beforeend', perfil.estado === 'falha' ? ' <b>Confira o usuário e a internet.</b>' : ' <b>Nenhuma partida nova encontrada.</b>'); }); };
}
const CONVITE = () => `Oi! Conhece o herman.ito? É um treinador de xadrez que usa os erros das suas próprias partidas. Para usar:\n1. Abra ${location.origin + location.pathname}\n2. Instale: no iPhone, abra no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". No Android, abra no Chrome, toque no menu e em "Instalar app".\n3. Abra pelo ícone e coloque o seu nome e o seu usuário do chess.com ou do Lichess.\nO treino fica só no seu aparelho.`;
// Conta: criar, entrar, sair. A mesma peça aparece na primeira abertura e em Usuários.
function pintaConta(msg = '', ok) {
  const x = $('#ct'); if (!x || !temContas) return; const m = `<div class="msg ${msg ? ok ? 'bom' : 'mau' : ''}" id="ctm" role="status">${esc(msg)}</div>`, c = (s, f) => { const b = $(s, x); if (b) b.onclick = f; }, eu = vez;
  if (conta()) {
    x.innerHTML = `<p>${sinc.estado === 'chave' ? `<b>A sessão de ${esc(conta())} venceu.</b> Saia e entre de novo; o progresso continua aqui.` : `<b>${esc(conta())}</b>. ${sinc.estado === 'falha' ? 'Sem conexão com o servidor agora; o treino fica guardado e vai assim que der.' : aoVivoLigado() ? 'Sincronizado em tempo real.' : 'Sincronizado.'}`}</p><div class="linha-b lado"><button id="cts">Sair da conta</button></div><details><summary>Trocar a senha ou apagar a conta</summary><label class="campo">Senha nova<input type="password" id="ctn" autocomplete="new-password"></label><div class="linha-b lado"><button id="ctt">Trocar a senha</button><button id="cta">Apagar a conta</button></div></details>${m}`;
    c('#cts', () => { saiDaConta(); pintaConta('Você saiu. O progresso continua neste aparelho.', 1); }); c('#ctt', async () => { const v = $('#ctn').value; if (v.length < 8) return pintaConta('A senha precisa de pelo menos 8 caracteres.'); try { await trocaSenha(v); pintaConta('Senha trocada.', 1); } catch (e) { pintaConta(e.message); } });
    let certeza = false; c('#cta', async () => { if (!certeza) { certeza = true; $('#cta').textContent = 'Confirmar: apagar para sempre'; return; } try { await apagaConta(); pintaConta('Conta apagada do servidor. O progresso continua só neste aparelho.', 1); } catch { pintaConta('Não consegui apagar agora. Tente de novo.'); } }); return;
  }
  x.innerHTML = `<p>${falta ? 'Entre para trazer o seu progresso.' : 'Com uma conta, o seu treino aparece em todos os seus aparelhos na hora.'}</p><form id="ctf"><label class="campo">Usuário<input type="text" id="ctu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24"></label><label class="campo">Senha<input type="password" id="ctp" name="password" autocomplete="${falta ? 'current-password' : 'new-password'}"></label><div class="linha-b lado"><button id="cte" type="submit">Entrar</button>${falta ? '' : '<button id="ctc" type="button">Criar conta</button>'}</div></form><p class="mini">Guarde a senha: não pedimos e-mail, então ela não pode ser recuperada por aqui.</p>${m}`;
  const vai = async nova => {
    const u = $('#ctu').value, p = $('#ctp').value, diz = (t, k) => { const q = $('#ctm'); if (q) { q.className = 'msg ' + (k ? '' : 'mau'); q.textContent = t; } }, er = confereDados(u, p); if (er) return diz(er); x.querySelectorAll('button').forEach(b => b.disabled = true); diz(nova ? 'Criando…' : 'Entrando…', 1);
    try {
      const r = await abreSessao(u, p, nova); if (vez !== eu || !x.isConnected) return; const la = r.l.find(k => k.chave === 'prefs')?.dados?.perfil?.v, daqui = temTreino();
      if (r.l.length && daqui) return escolhe2(r, la); await entra(r);
    } catch (e) { if (vez === eu && x.isConnected) { x.querySelectorAll('button').forEach(b => b.disabled = false); diz(e.message); } }
  };
  const entra = async r => { await assume(r); falta = !quem(); est(); if (falta) return abre('usuarios'); await abre('hoje'); if (contas().length) buscaPerfil(pintaPerfil).then(aposBusca); };
  // A conta já tem treino e este aparelho também: juntar só com confirmação.
  const escolhe2 = (r, la) => { x.innerHTML = `<p><b>A conta ${esc(r.s.usuario)} já tem treino${la?.nome ? `, de ${esc(la.nome)}` : ''}.</b> Este aparelho tem o de ${esc(nomeDe(quem()))}. É a mesma pessoa?</p><div class="linha-b lado"><button id="ctj">Sim, juntar os dois</button><button id="cto">Não, manter separados</button></div>`; c('#ctj', () => entra(r)); c('#cto', () => novoUsuario(id => guardaPara(id, r.s))); };
  $('#ctf').onsubmit = e => { e.preventDefault(); vai(false); }; c('#ctc', () => vai(true));
}
Object.assign(TELAS, {
  async jogar() {
    const [g, s] = await Promise.all([quantos('ganhar'), quantos('segurar')]), e = estado('ganhar'), d = estado('segurar'), lv = livrePendente(), pf = { cor: 'w', ...(S.prefs.livrecfg?.v || {}) }, eL = estado('livre'); parado('6k1/2R3pp/8/5PP1/7r/8/5K2/8 w - - 0 1', 'w');
    const meu = (x, y) => x.meus ? `${x.meus} suas` : `${y.v} vencido${y.v === 1 ? '' : 's'}`;
    painel.innerHTML = `<header><h1>Contra o Stockfish</h1><p class="sub">Ganhar o que está ganho, segurar o que está ruim, ou jogar uma partida.</p></header>
      <div class="degraus"><button id="jg"><b>Ganhe a posição ganha</b><span>${temJogos() ? 'Posições em que você esteve ganhando e não venceu.' : 'Vantagem no tabuleiro: leve até o fim.'} Três vidas.</span><small>${meu(g, e)}</small></button><button id="js"><b>Segure a posição</b><span>Você está pior, contra a força total. Resista 20 lances ou iguale.</span><small>${meu(s, d)}</small></button></div>
      <h3>Força para ganhar</h3>${chips('fd', FORCAS.map((_, i) => [i, nomeForca(i)]), e.nivel)}<h3>Força para segurar</h3>${chips('fs', FORCAS.map((_, i) => [i, nomeForca(i)]), d.nivel)}<p class="mini">Na força total, ele responde com o melhor lance, à profundidade 22. Nas outras, pensa até a 20 e erra de propósito para imitar aquele rating. Duas vitórias seguidas sobem a força; duas derrotas descem, menos na força total.</p>
      <h3>Partida contra o motor</h3>${lv ? '<div class="linha-b"><button id="jr">Retomar a partida guardada</button></div>' : ''}${chips('cor', [['w', 'Brancas'], ['b', 'Pretas']], pf.cor)}${chips('fl', FORCAS.map((_, i) => [i, nomeForca(i)]), eL.nivel)}<div class="linha-b"><button id="jl">Começar partida</button></div><p class="mini">No fim, a partida abre no tabuleiro de análise.</p>`;
    const volta = () => abre('jogar'), vai = (tut, f) => () => { topo(); comTutorial(tut, tela, () => Promise.resolve(f()).catch(erro)); };
    $('#jg').onclick = vai('p:converter', () => abreDesafio('ganhar', tela, volta)); $('#js').onclick = vai('p:defender', () => abreDesafio('segurar', tela, volta));
    const re = () => { const y = scrollY; TELAS.jogar().then(() => { menu(true); scrollTo({ top: y }); }); }; painel.querySelectorAll('[data-fd]').forEach(b => b.onclick = () => { const alvo = +b.dataset.fd; mudaForca('ganhar', alvo - e.nivel); re(); }); painel.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { mudaForca('segurar', +b.dataset.fs - d.nivel); re(); });
    painel.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { setPref('livrecfg', { cor: b.dataset.cor }); re(); }); painel.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { mudaForca('livre', +b.dataset.fl - eL.nivel); re(); });
    $('#jl').onclick = () => abrePartidaLivre(tela, volta, { cor: pf.cor }); const r = $('#jr'); if (r) r.onclick = () => abrePartidaLivre(tela, volta, lv);
  },
  async mestres() {
    const l = await modelos(), px = await proximoModelo(), { grupos } = await repertorio(), ms = await json('mestres'), meus = grupos.flatMap(g => ms.filter(m => m.cor === g.cor && g.fam.includes(m.fam))).filter((m, i, a) => a.indexOf(m) === i), mem = libera() ? await listaMem() : null, fam = await json('famosas'); parado('4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16', 'w');
    const li = m => `<button data-mo="${m.id}"><span>${esc(m.nome)}</span><small>${m.fam ? esc(m.quem) : `${esc(m.heroi)}, ${m.onde.slice(-4)}`}</small><small>${feitaM(m.id) ? feitaM(m.id).pc + '%' : m.id === px.id ? 'próxima' : ''}</small></button>`;
    painel.innerHTML = `<header><h1>Partidas de mestres</h1><p class="sub">Jogue no lugar do mestre e compare cada lance.</p></header><div class="acoes"><button class="pri" id="mp">Próxima: ${esc(px.nome)}</button></div>
      ${meus.length ? `<h3>Nas suas aberturas</h3><div class="indice">${meus.slice(0, 14).map(li).join('')}</div>` : ''}<h3>Para aprender um plano</h3><div class="indice">${l.filter(m => !m.fam).map(li).join('')}</div>
      <h3>Posições famosas e estudos</h3><p class="mini">Ache o lance que ficou na história. Também aparecem, de vez em quando, no treino de tática.</p><div class="indice">${fam.map(x => { const s = S.finais['f:' + x.id]; return `<button data-fa="${x.id}"><span>${s?.n ? esc(x.nome) : `${esc(x.quem)}${x.ano ? ', ' + x.ano : ''}`}</span><small>nível ${x.nv}</small><small>${s?.n ? (s.venc <= hoje() ? 'rever' : s.acertos ? 'feito' : 'errou') : ''}</small></button>`; }).join('')}</div>
      <h3>Saber de memória</h3>${mem ? `<p class="mini">Uma partida inteira guardada, trecho por trecho, com revisão espaçada. O exercício supõe que você entenda cada lance.</p><div class="indice">${mem.map(p => `<button data-me="${p.id}"><span>${esc(p.nome)}</span><small>${esc(p.quem)}, ${p.ano}</small><small>${situacao(p)}</small></button>`).join('')}</div>` : '<p class="mini">Guardar partidas famosas inteiras é treino de nível alto, a partir de uns 1900. Antes disso, o tempo rende mais em tática e finais.</p><div class="linha-b"><button id="mlib">Quero mesmo assim</button></div>'}`;
    const v = () => abre('mestres'); $('#mp').onclick = () => { topo(); abreModelo(px, tela, v).catch(erro); }; painel.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { topo(); abreModelo([...l, ...ms].find(m => m.id === b.dataset.mo), tela, v).catch(erro); }); painel.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => { topo(); abreFamosa(fam.find(x => x.id === b.dataset.fa), tela, v).catch(erro); });
    painel.querySelectorAll('[data-me]').forEach(b => b.onclick = () => abreMemoria(mem.find(p => p.id === b.dataset.me), tela, v)); const q = $('#mlib'); if (q) q.onclick = () => { setPref('memoria', 1); TELAS.mestres().then(() => menu(true)); };
  },
  async analise() { abreAnalise(tela, { avulsa: true, sair: ['Voltar', () => abre('partidas')] }); },
  async tutoriais() {
    const { grupos, licoes } = await tutoriais(), n = Object.keys(licoes).filter(viu).length; parado('r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', 'w');
    painel.innerHTML = `<header><h1>Tutoriais</h1><p class="sub">${n} de ${Object.keys(licoes).length} vistos.</p></header>${grupos.map((g, i) => `<details class="gt" ${i < 2 ? 'open' : ''}><summary>${esc(g.nome)} <small>${g.itens.filter(viu).length} de ${g.itens.length}</small></summary><div class="indice">${g.itens.map(id => `<button data-tu="${id}"><span>${esc(licoes[id].nome)}</span><small></small><i class="pts" aria-label="${viu(id) ? 'visto' : 'novo'}"><u class="${viu(id) ? 'on' : ''}"></u></i></button>`).join('')}</div></details>`).join('')}`;
    painel.querySelectorAll('[data-tu]').forEach(b => b.onclick = () => { topo(); const id = b.dataset.tu, t = id.startsWith('t:') ? ['tema', 'tatica'] : id.startsWith('m:') ? ['mate', 'mates'] : null, v = ['Voltar', () => abre('tutoriais')]; tela.tutorial(id, t ? ['Treinar agora', () => { setPref(t[0], id.slice(2)); if (t[0] === 'mate') setPref('mateSel', id.slice(2)); treina(t[1]); }] : ['Concluir', v[1]], v); });
  },
  async usuarios() {
    parado('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'w'); const l = usuarios(), q = quem(), novo = falta && !temTreino(), nv0 = q ? (q.auto === false ? 'man' : 'auto') : 'auto', det = p => p ? [p.chess && `chess.com/${p.chess}`, p.lichess && `Lichess/${p.lichess}`, p.nota && `nota ${p.nota}`].filter(Boolean).join(', ') : 'perfil por preencher';
    const form = `<label class="campo">Nome<input id="pfn" type="text" autocomplete="off" maxlength="24" value="${esc(q?.nome || '')}"></label><label class="campo">Usuário no chess.com<input id="pfu" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(q?.chess || '')}"></label><label class="campo">Usuário no Lichess<input id="pfl" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(q?.lichess || '')}"></label><p class="mini">Preencha um, os dois ou nenhum. Com eles, o app busca as suas partidas e transforma os seus erros em exercícios.</p><p><b>Nível</b></p>${chips('nv', [['auto', 'Pela minha nota'], ['man', 'Informar a nota'], ['ns', 'Não sei']], nv0)}<div id="nvx"></div><div class="msg" id="pfm" role="status"></div>`;
    painel.innerHTML = falta ? `<header><h1>Quem vai treinar aqui?</h1><p class="sub">${novo ? 'O treino fica guardado neste aparelho.' : 'O seu progresso continua. Falta só dizer quem é você.'}</p></header>${temContas ? `<details id="jt"><summary>Já tenho conta: entrar</summary><div id="ct"></div></details>` : ''}${form}<div class="acoes"><button class="pri" id="pfs">${novo ? 'Começar' : 'Salvar'}</button>${l.length > 1 && novo ? '<button id="pfc">Cancelar</button>' : ''}</div>`
      : `<header><h1>Usuários</h1><p class="sub">Cada um tem o próprio progresso neste aparelho.</p></header><div class="degraus">${l.map(u => `<button data-u="${u.id}" class="${u.atual ? 'atual' : ''}" ${u.atual ? 'aria-current="true"' : ''}><b>${esc(nomeDe(u.perfil))}</b><span>${esc(det(u.perfil))}</span><small>${u.atual ? 'treinando' : 'trocar'}</small></button>`).join('')}</div><div class="linha-b"><button id="pfa">Adicionar usuário</button></div>
        ${temContas ? '<h3>Conta</h3><div id="ct"></div>' : ''}
        <h3>Perfil de ${esc(nomeDe(q))}</h3>${form}<div class="linha-b"><button id="pfs">Salvar</button></div>
        <details><summary>Chamar um amigo</summary><p>No aparelho dele, o app começa vazio e pergunta quem vai treinar.</p><label class="campo">Mensagem pronta<textarea id="cv" rows="8" readonly>${esc(CONVITE())}</textarea></label><div class="linha-b"><button id="cvc">${navigator.share ? 'Enviar' : 'Copiar'}</button></div><div class="msg" id="cvm" role="status"></div></details>
        <details><summary>Apagar ${esc(nomeDe(q))} deste aparelho</summary><p>Apaga o progresso guardado aqui.${conta() ? ' O que está na conta continua.' : conectado() ? ' A cópia no seu GitHub continua.' : ' Não há outra cópia.'}</p><div class="linha-b"><button id="pfx">Apagar</button></div></details>`;
    let nv = nv0; const pintaNv = () => { $('#nvx').innerHTML = nv === 'man' ? `<label class="campo">Sua nota, em pontos do chess.com<input id="pfr" type="text" inputmode="numeric" maxlength="4" autocomplete="off" value="${q?.nota || ''}"></label><p class="mini">No Lichess a nota costuma ser uns 250 pontos mais alta: desconte.</p>` : `<p class="mini">${nv === 'ns' ? 'Você começa em 1000. O treino sobe ou desce conforme você acerta.' : `${q?.nota && q.auto !== false ? `Hoje: <b>${q.nota}</b>. ` : ''}O app lê a nota no chess.com ou no Lichess e acompanha as próximas partidas.`}</p>`; };
    pintaNv(); painel.querySelectorAll('[data-nv]').forEach(b => b.onclick = () => { nv = b.dataset.nv; painel.querySelectorAll('[data-nv]').forEach(x => x.setAttribute('aria-pressed', x === b)); pintaNv(); $('#pfr')?.focus(); });
    const c = (s, f) => { const x = $(s); if (x) x.onclick = f; }; painel.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { if (b.dataset.u !== usuarioId) trocaUsuario(b.dataset.u); else $('#pfn').focus(); });
    c('#pfa', () => novoUsuario()); pintaConta(); c('#pfc', () => apagaUsuario(usuarioId)); let certeza = false; c('#pfx', () => { if (certeza) return apagaUsuario(usuarioId); certeza = true; $('#pfx').textContent = 'Confirmar: apagar para sempre'; });
    c('#cvc', async () => { const t = CONVITE(), m = $('#cvm'); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); m.className = 'msg bom'; m.textContent = 'Copiado.'; } } catch { $('#cv').select(); } });
    c('#pfs', async () => {
      const lim = x => $(x).value.trim().replace(/^.*\/(@\/)?/, '').replace(/^@/, '').toLowerCase(), v = { nome: $('#pfn').value.trim(), chess: lim('#pfu'), lichess: lim('#pfl') }, m = $('#pfm'), diz = t => { m.className = 'msg mau'; m.textContent = t; }, b = $('#pfs'), eu = vez;
      if (!v.nome && !v.chess && !v.lichess) return diz('Coloque pelo menos o seu nome.'); for (const s of ['chess', 'lichess']) if (v[s] && !/^[a-z0-9_-]{2,30}$/.test(v[s])) return diz(`Confira o usuário do ${SITES[s].nome}: só letras, números, hífen e sublinhado.`);
      const mudou = v.chess !== (q?.chess || '') || v.lichess !== (q?.lichess || ''); const agora = () => { const d = new Date().toISOString(); return `${d.slice(0, 10)} ${d.slice(11, 19).replace(/:/g, '')}`; };
      if (nv === 'man') { v.nota = +$('#pfr').value.trim(); if (!(v.nota >= 100 && v.nota <= 3300)) return diz('Escreva a nota em números, entre 100 e 3300.'); v.auto = false; } if (nv === 'ns') { v.nota = 1000; v.auto = true; }
      if (nv === 'auto') { if (!v.chess && !v.lichess) return diz('Sem usuário não dá para ver a nota. Informe a nota ou toque em “Não sei”.'); b.disabled = true; m.className = 'msg'; m.textContent = 'Vendo a sua nota…'; try { const r = await consulta(v); if (vez !== eu) return; if (!r.nota) throw Error('Ainda não há nota nesse perfil. Informe a nota ou toque em “Não sei”.'); v.nota = Math.round(r.nota); v.notaD = agora(); v.auto = true; } catch (e) { if (vez === eu) { b.disabled = false; diz(e.message); } return; } }
      v.nivel = nivelDe(v.nota, q?.nivel); falta = false; setPref('perfil', v); est(); if (novo) await abre(respondeu() ? 'hoje' : 'plano'); else { await TELAS.usuarios(); menu(true); const n = $('#pfm'); if (n) { n.className = 'msg bom'; n.textContent = `Salvo. Nota de partida: ${v.nota}.`; } } if (mudou && (v.chess || v.lichess)) { perfil.estado = ''; buscaPerfil(pintaPerfil).then(aposBusca); }
    });
  }
});
// Chegaram partidas novas: redesenha só se a tela estiver parada.
const aposBusca = async n => { try { const a = await acompanhaNota(), b = await mede(); if (a) est(); n = n || a || b; } catch (e) { console.error(e); } if (n && !fluxo && ((atual === 'partidas' && ($('#pe') || $('#sp'))) || (atual === 'hoje' && $('#ir')))) TELAS[atual]().then(() => menu(true)); };
const abreSecaoFinal = id => { topo(); marcaNav('finais'); return abreFinal(id, tela, () => abreSecaoFinal(proxFinal(final(id).g)), facilDemais(id) ? { direto: true, prova: true } : {}).catch(erro); };
// Uma família por conta própria: a mesma mistura da sessão, sem limite de tempo.
const continuaFam = k => { let n = 0; const vai = () => { topo(); const c = ['c', 'p', 'p', 'p', 'g', 'p', 'p', 'c', 'p', 'p', 's'][n++ % 11], g = GRUPO[k]; if (c === 'p') return treina('fin-' + k, vai); if (c === 'c') { const id = proxFinal(g); return abreFinal(id, tela, vai, facilDemais(id) ? { direto: true, prova: true } : {}).catch(erro); } return abreDesafio(c === 'g' ? 'ganhar' : 'segurar', tela, vai, null, k).catch(erro); }; vai(); };
let atual = 'hoje'; const marcaNav = t0 => { const t = { calculo: 'tatica', mates: 'tatica', cegas: 'tatica', analise: 'partidas', jogar: 'partidas', mestres: 'partidas', familia: 'finais', tutoriais: 'hoje', usuarios: 'hoje', progresso: 'hoje', plano: 'hoje' }[t0] || t0; return document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
let falta = APP && !quem() && !conectado() && !conta(); // sem perfil: primeiro diz quem treina. Aparelho já sincronizado recebe o perfil do repositório
export async function abre(t) { atual = falta ? 'usuarios' : TELAS[t] ? t : 'hoje'; fluxo = null; pilha = null; tab.cs.onclick = null; tela.vez(); emArea(atual === 'analise' ? 'partidas' : null); selo(); marcaNav(atual); tab.livre = false; tab.semDicas = tab.bloq = tab.pre = null; try { await TELAS[atual](); menu(atual !== 'analise'); } catch (e) { erro(e); } fotoV = foto(); topo(); }
document.querySelectorAll('nav a').forEach(a => a.onclick = e => { e.preventDefault(); const t = a.getAttribute('href').slice(1); try { history.replaceState(null, '', '#' + t); } catch { } abre(t); });
addEventListener('hashchange', () => abre(location.hash.slice(1)));
const est = () => { $('#sinc').textContent = !APP ? { conta: 'Sincronizado', falha: 'Sem conexão' }[sinc.estado] || 'Neste aparelho' : falta ? '' : `${nomeDe(quem())}${sinc.estado === 'chave' ? ' · reconectar' : conta() ? (sinc.estado === 'falha' ? ' · sem conexão' : ' · sincronizado') : ' · trocar'}`; if (APP && !$('#nvt') && !$('#nvs')?.disabled) pintaNuvem(); };
if (APP) $('#sinc').onclick = async () => { if (sinc.estado !== 'chave' || conta()) return abre('usuarios'); await abre('hoje'); const n = $('#nuvem'); if (n) { n.open = true; n.scrollIntoView({ block: 'center' }); } }; // Redesenha a tela Hoje só quando algo mudou de fato, para não trocar o botão embaixo do dedo.
const resumo = () => JSON.stringify([quem(), (jogosNuvem().partidas || []).length, dur(), temaDe(), proxFinal(), S.notas, S.dias]); let visto = '', tSinc;
aoSincronizar.add(() => { est(); clearTimeout(tSinc); tSinc = setTimeout(() => { if (fluxo || pilha || !$('main').classList.contains('menu') || !AOVIVO[atual] || !$(AOVIVO[atual])) return; const f = foto(); if (f === fotoV) return; fotoV = f; const y = scrollY; TELAS[atual]().then(() => { menu(true); scrollTo({ top: y }); }); }, 250); });
// Telas que se redesenham quando outro aparelho treina; nunca durante um exercício ou um formulário.
const AOVIVO = { hoje: '#ir', partidas: '#pe', aberturas: '#ap', finais: '#pf', cegas: '.degraus', jogar: '#jg', tatica: '#tt', familia: '#ft', mestres: '#mp' }, foto = () => JSON.stringify([quem(), (jogosNuvem().partidas || []).length, S.dias, S.notas, S.finais, S.aber, S.cegas, S.erros, S.prefs, Object.keys(S.jogos).length, Object.keys(S.revisao).length]); let fotoV = '';
aoSincronizar.add(() => { if (atual === 'usuarios' && conta() && !falta && $('#ct') && !$('#ctn')?.value && !document.activeElement?.closest?.('#ct')) pintaConta(); }); est();
abre(location.hash.slice(1) || 'hoje'); setTimeout(() => motor.liga().catch(() => { }), 1500);
// No aplicativo: instala o modo sem internet e confere o perfil do chess.com ao abrir e ao voltar.
if (APP) {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
  let ult = 0; const confere = () => { if (Date.now() - ult < 36e5 || document.hidden) return; ult = Date.now(); buscaPerfil(pintaPerfil).then(aposBusca); }; setTimeout(confere, 4000); addEventListener('visibilitychange', confere);
}
