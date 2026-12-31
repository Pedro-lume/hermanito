// Telas, sessão do dia e navegação.
import { $, esc, fig, json, S, salva, sinc, aoSincronizar, marca, feitoHoje, hoje, nota, pendentes, agenda, Tabuleiro, motor, INICIO, jogo, umaVez, APP, levaProgresso, trazProgresso, maisDias, quem, nomeDe, inicial, basico, temTreino, usuarios, trocaUsuario, novoUsuario, apagaUsuario, usuarioId, jogosNuvem, nivelDe, leFoco } from './nucleo.js';
import { abreFinal, dominado, vencido } from './finais.js';
import { abreProblema, escolhe, relampago, vivoLichess, ANGULOS, TEMAS, PADROES, lancesMeus, achar, temasNota, temasFracos } from './problemas.js';
import { mede, vagas, acompanhaNota, AREAS, CODIGO } from './foco.js';
import { teoriaGrupo, lida } from './teoria.js';
import { abreJuizo } from './juizo.js';
import { abreCegas, casasCalmo, NIVEIS, nivelSegue, proxCegas } from './cegas.js';
import { partidas, proximoErro, errosVencidos, acharErro, abreErro, abrePartida, derrotaPendente, marcaRevista, importa, buscaPerfil, perfil, contas, SITES, mesPGN, lichessPGN, consulta, temJogos, analisaErro, chaveErro, chance, TIPOS_ERRO } from './partidas.js';
import { repertorio, proximaLinha, linhaVencida, sabida, abreLinha, desvios, nomeL } from './aberturas.js';
import { abreTem } from './temtatica.js';
import { abreAnalise, analisar } from './analise.js';
import { telaProgresso, variacao } from './progresso.js';
import { temContas, conta, confereDados, abreSessao, assume, guardaPara, saiDaConta, apagaConta, trocaSenha, sincronizaConta, aoVivoLigado } from './conta.js';
import { tutoriais, viu, abreTutorial, comTutorial } from './tutorial.js';
import { abreDesafio, abrePartidaLivre, livrePendente, abreEscalada, quantos, estado, mudaForca, nomeForca, FORCAS } from './desafio.js';
import { modelos, feitaM, proximoModelo, abreModelo } from './modelo.js';
import { conectado, conecta, desconecta, sincroniza, repo, LINK_CHAVE } from './nuvem.js';

const painel = $('#painel'), tab = new Tabuleiro($('#tab')); let vez = 0, cont = 0, pilha = null, sf = null, sfT = 0;
const menu = m => $('main').classList.toggle('menu', m); // nos menus do celular o tabuleiro fica pequeno
const tela = {
  tab, painel, vez: () => { menu(false); tab.aoMarcar = null; sf = null; pintaSf(); return vez = ++cont; }, motor: s => { sf = s; pintaSf(); }, vale: v => v === vez, emSessao: () => fluxo === 'hoje',
  // Abre outra tela por cima (análise, tutorial) e, na volta, devolve o exercício exatamente como estava.
  desvio(abrir, depois) {
    const P = { vez, sf, ant: pilha, nos: [...painel.childNodes], y: scrollY, m: $('main').classList.contains('menu'), t: { aoJogar: tab.aoJogar, destinos: tab.destinos, bloq: tab.bloq, semDicas: tab.semDicas, livre: tab.livre, aoMarcar: tab.aoMarcar }, v: { modo: tab.modo, lado: tab.orient, ult: tab.ult, marcas: tab.marcas, setas: tab.ls || [], seco: true }, fen: tab.fen, cs: tab.cs.onclick }; pilha = P; tab.cs.onclick = null;
    abrir(() => { if (pilha !== P) return; pilha = P.ant; vez = P.vez; sf = P.sf; pintaSf(); painel.replaceChildren(...P.nos); tab.pre = null; Object.assign(tab, P.t); tab.cs.onclick = P.cs; tab.mostra(P.fen, P.v); menu(P.m); if (innerWidth < 860) scrollTo({ top: P.y }); depois?.(); });
  },
  tutorial: (id, fim, sair) => abreTutorial(id, tela, fim, sair).catch(erro),
  sparring: (o, volta) => abrePartidaLivre(tela, volta, o)
};
// Stockfish em qualquer exercício: um toque abre a análise na posição do tabuleiro e, na volta, tudo está como estava.
// Antes de terminar, a consulta conta como ajuda; por isso o primeiro toque avisa e o segundo abre.
const pintaSf = (t = 'Stockfish', avisa) => { clearTimeout(sfT); const b = $('#motorb'); b.hidden = !sf; b.textContent = t; b.classList.toggle('avisa', !!avisa); b.disabled = false; if (t !== 'Stockfish') sfT = setTimeout(() => pintaSf(), 4000); };
$('#motorb').onclick = async () => {
  const s = sf, b = $('#motorb'); if (!s) return; const livre = s.livre(); if (!livre && !b.classList.contains('avisa')) return pintaSf(`Conta como ${s.custo || 'ajuda'}. Abrir?`, true);
  pintaSf(); b.disabled = true; for (let i = 0; s.pronto && !s.pronto() && i < 60; i++) { await new Promise(r => setTimeout(r, 100)); if (sf !== s) return pintaSf(); } b.disabled = false; if (s.pronto && !s.pronto()) return pintaSf('Espere o lance do rival'); // no meio de um lance, abrir travaria o exercício
  const o = s.onde?.() || { fen: tab.fen, lado: tab.orient, titulo: 'Posição da lição' }, p = o.fen.split(' ')[0]; if (!/k/.test(p) || !/K/.test(p)) return pintaSf('Sem reis: o motor não avalia'); const usou = !s.livre(); if (usou) s.usa(); analisar(tela, o, () => { if (usou) s.volta?.(); });
};
const topo = () => { if (innerWidth < 860) scrollTo({ top: 0 }); };
const pref = (k, pad) => S.prefs[k]?.v ?? pad; const setPref = (k, v) => { S.prefs[k] = { v, t: Date.now() }; salva('prefs'); };
const erro = e => { console.error(e); painel.innerHTML = '<header><h2>Não carregou</h2></header><div class="msg mau">Verifique a conexão e tente de novo.</div><div class="acoes"><button class="pri" id="re">Tentar de novo</button></div>'; $('#re').onclick = () => abre(atual); };
const parado = (fen, lado, extra) => { tab.bloq = tab.pre = null; tab.aoJogar = null; tab.mostra(fen, { modo: 'normal', lado: lado || fen.split(' ')[1], seco: true, ...extra }); };

/* ---------- sessão ---------- */
const ORDEM = 'p01 p02 t03 p03 t01 p04 m01 t04 p05 t05 p06 d01 t06 p07 t02 t11 p08 t07 m04 t08 p09 t12 d03 t09 p10 t13 m03 t10 p11 d02 t14 m02 p12 t15 m06 t16 d04 m07 m08 m05'.split(' ');
// Finais vencidos: primeiro os ainda não dominados, do mais atrasado ao mais recente.
const finaisVencidos = () => ORDEM.filter(i => S.finais[i]?.n && vencido(i)).sort((a, b) => dominado(a) - dominado(b) || (S.finais[a].venc < S.finais[b].venc ? -1 : 1));
// Final novo só entra se a fila estiver curta; senão, revisa.
export const proxFinal = () => { const v = finaisVencidos(), novo = ORDEM.find(i => !S.finais[i]?.n); return (novo && v.length <= 4 ? novo : v[0] || novo) || [...ORDEM].sort((a, b) => (S.finais[a].acertos || 0) - (S.finais[b].acertos || 0))[0]; };
const MAX_REV = 8, MAX_FILA = 20;
function revisoes() {
  const p = pendentes().sort((a, b) => a.venc < b.venc ? 1 : -1), f = finaisVencidos(), er = errosVencidos().slice(0, 4).map(id => ({ modo: 'erro', id })); let cortou = false;
  for (const x of p.splice(MAX_FILA)) { S.revisao[x.k] = { fim: 1, t: Date.now() }; cortou = true; } if (cortou) salva('revisao'); // o excesso antigo sai da fila
  const nf = Math.min(f.length, Math.max(4, MAX_REV - p.length - er.length)); return [...er, ...f.slice(0, nf).map(id => ({ modo: 'final', id })), ...p, ...f.slice(nf).map(id => ({ modo: 'final', id }))];
}
const BLOCOS = {
  revisao: { nome: 'Revisão', min: 8, txt: n => n ? `${n} ${n > 1 ? 'itens vencidos' : 'item vencido'}` : 'Nada vencido hoje' },
  mates: { nome: 'Mates', min: 5, meta: 4, txt: () => 'Quatro mates curtos' },
  desafio: { nome: 'Contra o Stockfish', min: 9, meta: 1, txt: () => tipoDesafio() === 'ganhar' ? 'Ganhe a posição ganha' : 'Segure a posição pior' },
  modelo: { nome: 'Partida-modelo', min: 12, meta: 1, txt: () => 'Ache os lances de um mestre' },
  escalada: { nome: 'Escalada', min: 5, meta: 1, txt: () => 'Um relógio por posição' },
  licao: { nome: 'Lição', min: 4, meta: 1, txt: () => 'Estratégia ou decisão' },
  erros: { nome: 'Seus erros', min: 8, meta: 3, txt: () => 'Três posições das suas partidas' },
  aberturas: { nome: 'Abertura', min: 6, meta: 1, txt: () => 'Uma linha do seu repertório' },
  temtatica: { nome: 'Tem tática ou não?', min: 6, meta: 1, txt: () => 'Oito posições, sem aviso' },
  finais: { nome: 'Finais', min: 8, meta: 2, txt: () => 'Duas posições da apostila' },
  calculo: { nome: 'Cálculo', min: 6, meta: 2, txt: () => 'Duas linhas sem mover as peças' },
  juizo: { nome: 'Ganha ou empata?', min: 6, meta: 1, txt: () => 'Oito posições para julgar' },
  ameacas: { nome: 'Ameaças de mate', min: 6, meta: 3, txt: () => 'Três posições' },
  cegas: { nome: 'Às cegas', min: 6, meta: 1, txt: () => `${NIVEIS.find(n => n.id === proxCegas()).nome}, o seu degrau atual` },
  tatica: { nome: 'Tática', min: 5, meta: 4, txt: () => 'Quatro problemas' },
  propria: { nome: 'Uma derrota sua', min: 10, meta: 1, txt: () => 'Ache o lance em que virou e corrija' },
  relampago: { nome: 'Relâmpago', min: 3, meta: 1, txt: () => 'Uma rodada de 3 minutos' }
};
// Os seus erros entram em toda sessão; o resto alterna. Semanas pares e ímpares trocam cálculo por ameaças e finais por julgamento.
const par = () => Math.floor((Date.now() / 864e5 + 3) / 7) % 2 === 0;
const tipoDesafio = () => new Date().getDate() % (vagas()?.includes('desafio') ? 4 : 2) ? 'ganhar' : 'segurar'; // quem perde posições ganhas treina mais isso
// O foco do dia fica gravado com a sessão, em número (dois códigos), para não mudar no meio nem entre aparelhos. 0 = ainda sem partidas para medir.
const focoDe = t => { const v = vagas(); if (!v) return 0; const c = k => CODIGO.indexOf(k); return [c(v[0]) * 10 + c(v[1]), 99, c(v[2]) * 10 + 9, c(v[3]) * 10 + 9][t]; };
const focoHoje = () => { const d = S.dias[hoje()]; return d?.tpl !== undefined ? d.foco || 0 : focoDe(tpl()); };
const noNivel = k => inicial() ? { ameacas: 'mates', temtatica: 'tatica', calculo: 'tatica' }[k] || k : k;
const RESERVA = () => inicial() ? ['finais', 'mates', 'tatica', 'licao'] : ['finais', 'calculo', 'temtatica', 'ameacas'];
const areasHoje = () => { const f = focoHoje(); return [Math.floor(f / 10), f % 10].map(i => CODIGO[i]).filter(Boolean); }, blocosFoco = () => areasHoje().map(noNivel);
// Os seus erros, as aberturas e as cegas têm lugar fixo; o resto da semana vai para o que mais custa pontos nas suas partidas.
const comFoco = t => {
  const e = temJogos() ? 'erros' : 'tatica', f = blocosFoco(), temFinal = (vagas() || []).includes('finais');
  const l = [['revisao', e, ...f], inicial() ? ['revisao', 'licao', 'aberturas', 'tatica', 'mates'] : ['revisao', e, 'aberturas', 'cegas'], ['revisao', e, ...f, inicial() ? 'relampago' : !temFinal ? 'finais' : par() ? 'modelo' : 'temtatica'], ['revisao', temJogos() ? 'propria' : 'escalada', ...f, inicial() ? 'finais' : par() ? 'cegas' : 'modelo']][t];
  const u = [...new Set(l)]; for (const k of RESERVA()) if (u.length < l.length && !u.includes(k)) u.push(k); return u;
};
const TPL = () => {
  const e = temJogos() ? 'erros' : 'tatica', d = temJogos() ? 'propria' : 'escalada';
  if (inicial()) return [['revisao', e, 'finais', 'mates'], ['revisao', 'licao', 'aberturas', 'tatica', 'mates'], ['revisao', e, 'desafio', 'relampago'], ['revisao', d, 'aberturas', 'finais']];
  return [['revisao', e, 'finais', par() ? 'calculo' : 'ameacas'], ['revisao', e, 'aberturas', 'cegas'], par() ? ['revisao', e, 'finais', 'temtatica'] : ['revisao', e, 'modelo'], ['revisao', d, 'desafio', par() ? 'cegas' : 'aberturas']];
};
const semana = () => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [...Array(7)].map((_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return hoje(x); }); };
const tpl = () => { const d = S.dias[hoje()]; if (d?.tpl !== undefined) return d.tpl; return semana().filter(x => x !== hoje() && S.dias[x]?.ok).length % 4; };
// Sessão de 15 minutos: revisão curta, um ou dois erros seus e um bloco, que é o foco do dia. Vale meia sessão; duas no mesmo dia, ou uma rodada extra, completam.
const curta = () => dur() === 15 && !extra();
const curto = () => { const t = tpl(), i = inicial(), b = planoBase(); let x = t === 1 ? (i ? 'tatica' : par() ? 'aberturas' : 'cegas') : b[t === 0 && !par() ? 3 : 2]; if (BLOCOS[x].min > 9) x = 'finais'; const l = [...new Set(['revisao', t === 1 && i ? 'licao' : temJogos() ? 'erros' : 'tatica', x])]; return l.length < 3 ? [...l, 'finais'] : l; };
const CURTO = (k, l) => { const longo = l.some(x => BLOCOS[x].min > 8 && x !== 'revisao'); return { revisao: { min: 4 }, erros: longo ? { meta: 1, min: 3, txt: () => 'Uma posição das suas partidas' } : { meta: 2, min: 5, txt: () => 'Duas posições das suas partidas' }, finais: { meta: 1, min: 5, txt: () => 'Uma posição da apostila' } }[k]; };
const baseHoje = () => dur() === 15 ? curto() : planoBase();
// Sessão de 60 minutos: os quatro blocos de sempre e, depois, outros até somar mais uns 30.
const dur = () => S.dias[hoje()]?.dur ?? pref('dur', 30);
const longos = base => { const l = []; let m = 0; for (const k of inicial() ? ['licao', 'finais', 'mates', 'tatica', 'desafio', 'aberturas', 'relampago', 'juizo'] : ['licao', 'desafio', 'finais', par() ? 'calculo' : 'ameacas', 'temtatica', 'aberturas', 'cegas', 'modelo', 'tatica', 'juizo']) if (!base.includes(k) && m < 28) { l.push(k); m += BLOCOS[k].min; } return l; };
// Treino extra, sem limite: rodadas de uns 15 minutos que se alternam. Cada rodada tem contagem própria.
const RODADAS = () => inicial() ? [['tatica', 'mates', 'licao'], ['finais', 'aberturas'], ['desafio', 'relampago'], ['escalada', 'mates', 'tatica']] : [[temJogos() ? 'erros' : 'tatica', 'temtatica'], ['modelo', 'licao'], ['desafio', 'escalada'], ['finais', 'aberturas'], ['calculo', 'tatica', 'relampago'], ['cegas', 'ameacas', 'juizo']];
const extra = () => S.dias[hoje()]?.extra || 0;
const planoExtra = n => (r => r[(n - 1 + tpl()) % r.length])(RODADAS()).map(k => { const b = BLOCOS[k], chave = `x${n}:${k}`, feito = Math.min(b.meta, feitoHoje(chave)); return { k, ...b, chave, feito, ok: feito >= b.meta, txt: b.txt() }; });
const maisTreino = () => { const d = S.dias[hoje()] ??= {}; comeca(d); d.extra = (d.extra || 0) + 1; salva('dias'); return segueSessao(); };
const planoBase = () => focoHoje() ? comFoco(tpl()) : TPL()[tpl()];
const comeca = d => { if (d.tpl === undefined) { const t = tpl(), f = focoDe(t); d.dur = dur(); d.tpl = t; d.foco = f; return true; } };
const plano = () => extra() ? planoExtra(extra()) : planoDia();
const planoDia = () => (b => dur() === 60 ? [...b, ...longos(b)] : b)(baseHoje()).map((k, _, l) => { const c = dur() === 15, b = c ? { ...BLOCOS[k], ...CURTO(k, l) } : BLOCOS[k], nRev = k === 'revisao' ? Math.max(0, Math.min(revisoes().length, (c ? 4 : MAX_REV) - feitoHoje('revisao'))) : 0, meta = k === 'revisao' ? feitoHoje('revisao') + nRev : b.meta, feito = Math.min(meta, feitoHoje(k === 'revisao' ? k : 'b:' + k)); return { k, ...b, chave: k === 'revisao' ? k : 'b:' + k, meta, feito, ok: feito >= meta, txt: b.txt(nRev) }; });
let fluxo = null;
function segueSessao() {
  const d = S.dias[hoje()] ??= {}; if (comeca(d)) salva('dias');
  const vale = dur() === 15 ? .5 : 1; if ((d.ok || 0) < vale && planoDia().slice(0, baseHoje().length).every(x => x.ok)) { d.ok = vale; salva('dias'); } // 30 minutos valem uma sessão; 15, meia
  const b = plano().find(x => !x.ok); if (!b) { if (extra() && d.ok === .5) { d.ok = 1; salva('dias'); } const etapa = extra() + 1, nova = d.fim !== etapa; if (nova) { d.fim = etapa; salva('dias'); } fluxo = null; return nova ? resumoSessao() : abre('hoje'); }
  if (S.prefs.sessao?.v?.dia !== hoje()) setPref('sessao', { dia: hoje(), dom: ORDEM.filter(dominado).length, seq: S.prefs.seq?.max || 0, notas: Object.fromEntries(Object.keys(INICIO).map(m => [m, nota(m).r])) });
  fluxo = 'hoje'; const f = umaVez(() => { if (b.k !== 'revisao') marca(b.chave); segueSessao(); }); // só conta o que foi feito dentro da sessão
  topo(); selo(b);
  if (b.k === 'revisao') return revisa(f); if (b.k === 'finais') return abreFinal(proxFinal(), tela, f); const com = (id, ini) => comTutorial(id, tela, () => Promise.resolve(ini()).catch(erro)).catch?.(erro);
  if (b.k === 'propria') return com('partidas', () => propria(f)); if (b.k === 'erros') return com('partidas', () => umErro(f)); if (b.k === 'temtatica') return com('temtatica', () => abreTem(tela, f));
  if (b.k === 'desafio') { const t = tipoDesafio(); return com(t === 'ganhar' ? 'p:converter' : 'p:defender', () => abreDesafio(t, tela, f)); } if (b.k === 'modelo') return proximoModelo().then(m => abreModelo(m, tela, (_, saiu) => saiu ? abre('hoje') : f())).catch(erro); if (b.k === 'escalada') return abreEscalada(tela, r => r ? f() : abre('hoje')); if (b.k === 'licao') return proximaLicao().then(id => abreTutorial(id, tela, ['Concluir', f])).catch(erro);
  if (b.k === 'aberturas') return com('aberturas', () => proximaLinha().then(l => abreLinha(l, tela, (_, saiu) => saiu ? abre('hoje') : f())));
  if (b.k === 'cegas') return cegasCom(proxCegas(), f, true);
  if (b.k === 'juizo') return com('juizo', () => abreJuizo(tela, f));
  if (b.k === 'relampago') return com('relampago', () => relampago(tela, f));
  return treina(b.k, f);
}
// Às cegas: cada degrau abre com o próprio tutorial na primeira vez. O das cores leva à rodada sem relógio.
const TUT_CEGAS = { tatica: 'cegastat', partida: 'cegaspart' };
function cegasCom(id, fim, direto) {
  const t = TUT_CEGAS[id] || id, roda = () => Promise.resolve(abreCegas(id, tela, fim, null, direto)).catch(erro); if (viu(t)) return roda();
  return id === 'casas' ? abreTutorial('casas', tela, ['Treinar sem relógio', () => casasCalmo(tela, fim)], ['Pular', () => { setPref('lida:tut:casas', 1); roda(); }]).catch(erro) : comTutorial(t, tela, roda);
}
// Lições soltas: fundamentos para quem começa; depois decisão e estratégia.
async function proximaLicao() { const { licoes } = await tutoriais(), q = p => Object.keys(licoes).filter(k => k.startsWith(p)), l = [...(basico() ? q('b:') : []), ...q('p:'), ...q('e:')]; return l.find(k => !viu(k)) || l.sort((a, b) => S.prefs['lida:tut:' + a].t - S.prefs['lida:tut:' + b].t)[0]; }
const selo = b => { $('#selo').textContent = b ? `${extra() ? `Treino extra ${extra()}` : 'Sessão de hoje'}: ${b.nome}, ${b.feito + 1} de ${b.meta}` : ''; $('#selo').hidden = !b; };
async function revisa(f) {
  const r = revisoes()[0]; if (!r) return f(); const fim = umaVez(() => { marca('revisao'); f(); });
  if (r.modo === 'erro') { const x = await acharErro(r.id).catch(() => null); if (!x) { S.erros[r.id] = { t: Date.now() }; salva('erros'); return f(); } return abreErro(x.p, x.m, tela, { aoFim: fim, revisao: true }); }
  if (r.modo === 'final') return abreFinal(r.id, tela, fim); const p = r.p || await achar(r.modo, r.id).catch(() => null); if (!p) { delete S.revisao[r.k]; salva('revisao'); return f(); }
  if (r.modo === 'cegas') return abreCegas('tatica', tela, fim, p); return abreProblema(r.modo, p, tela, { aoFim: fim, revisao: true, tipo: r.tipo || 'normal', titulo: TIT[r.modo] });
}
// Semanas seguidas com 4 sessões; a atual só conta quando fecha, e não quebra a sequência antes de acabar.
const sessoesNaSemana = atras => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * atras); let n = 0; for (let i = 0; i < 7; i++) { n += Math.min(1, S.dias[hoje(d)]?.ok || 0); d.setDate(d.getDate() + 1); } return n; };
const meia = n => String(n).replace('.', ',');
const semanasSeguidas = () => { let n = sessoesNaSemana(0) >= 4 ? 1 : 0; for (let i = 1; i < 200; i++) { const x = sessoesNaSemana(i); if (x >= 4) n++; else if (x < 2) break; } return n; }; // semana com 2 ou 3 sessões não soma, mas também não zera
async function resumoSessao() {
  tela.vez(); selo(null); marcaNav('hoje'); const l = await json('finais'), px = l.find(p => p.id === proxFinal()); parado(px.fen); menu(true);
  const d = S.dias[hoje()] || {}, a = S.prefs.sessao?.v || {}, n = sessoesNaSemana(0), sq = semanasSeguidas(), dom = ORDEM.filter(dominado).length - (a.dom ?? 0), max = S.prefs.seq?.max || 0, tot = (d.certos || 0) + (d.erros || 0);
  const mud = Object.keys(INICIO).map(m => [m, nota(m).r - (a.notas?.[m] ?? nota(m).r)]).filter(x => x[1]);
  painel.innerHTML = `<header><p class="sub">${extra() ? `Treino extra ${extra()} completo` : 'Sessão completa'}</p><h1>${n >= 4 ? 'Semana fechada' : `${meia(n)} de 4 na semana`}</h1></header>
    <section class="painelzinho"><div><b>${d.certos || 0}</b><span>acertos em ${tot}</span></div><div><b>${dom > 0 ? '+' + dom : ORDEM.filter(dominado).length}</b><span>${dom > 0 ? (dom > 1 ? 'finais dominados hoje' : 'final dominado hoje') : 'de 40 finais dominados'}</span></div><div><b>${sq}</b><span>${sq === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div></section>
    ${mud.length ? `<h3>Notas de hoje</h3><ul class="mudou">${mud.map(([m, x]) => `<li><span>${TIT[m]}</span><b>${nota(m).r}</b><em class="${x > 0 ? 'sobe' : 'desce'}">${x > 0 ? '+' : '−'}${Math.abs(x)}</em></li>`).join('')}</ul>` : ''}
    ${max > (a.seq || 0) && max > 2 ? `<p class="ideia"><b>Recorde:</b> ${max} acertos seguidos.</p>` : ''}<p class="prox">Próximo final: <b>${esc(px.nome)}</b>.</p><div class="acoes"><button class="pri" id="rs">Concluir</button><button id="rm">Continuar treinando</button><button id="rp">Progresso</button></div>`;
  $('#rs').onclick = () => abre('hoje'); $('#rm').onclick = maisTreino; $('#rp').onclick = () => abre('progresso');
}
/* ---------- exame do grupo: cinco variações, uma tentativa, sem ajuda ---------- */
const grupoPronto = l => l.every(x => S.finais[x.id]?.n);
async function exame(g) {
  const l = (await json('finais')).filter(x => x.g === g), q = l.map(x => [Math.random(), x.id]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]); let i = 0, ok = 0;
  const vai = () => { if (i >= q.length) return fim(); selo(null); topo(); abreFinal(q[i], tela, r => { if (r) ok++; i++; vai(); }, { exame: `Exame de ${g.toLowerCase()} · ${i + 1} de ${q.length}` }).catch(erro); };
  const fim = () => {
    tela.vez(); const passou = ok >= q.length - 1, x = S.prefs['exame:' + g]?.v || {}; setPref('exame:' + g, { ok: passou || x.ok, melhor: Math.max(ok, x.melhor || 0), de: q.length }); tab.aoJogar = null; topo();
    painel.innerHTML = `<header><p class="sub">Exame de ${esc(g.toLowerCase())}</p><h2>${ok} de ${q.length}: ${passou ? 'aprovado' : 'ainda não'}</h2></header><div class="msg ${passou ? 'bom' : ''}">${passou ? 'Você resolveu posições que não tinha visto. O selo do grupo é seu.' : `São necessários ${q.length - 1} acertos. Os que falharam voltam na revisão.`}</div><div class="acoes"><button class="pri" id="xf">Voltar à apostila</button><button id="xd">Refazer</button></div>`;
    $('#xf').onclick = () => abre('finais'); $('#xd').onclick = () => exame(g);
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
const TIT = { tatica: 'Tática', calculo: 'Cálculo', mates: 'Mates', ameacas: 'Ameaças de mate', cegas: 'Tática às cegas' };
async function treina(modo, f) {
  const t0 = modo === 'ameacas' ? 'mates' : modo; if (['tatica', 'calculo', 'mates'].includes(t0) && !viu(t0)) return comTutorial(t0, tela, () => treina(modo, f)).catch(erro);
  try {
    let filtro = () => true, tipo = 'normal', titulo = TIT[modo];
    if (modo === 'tatica') { const t = pref('tema', ''), fr = temasFracos(); if (t && fluxo !== 'hoje') { filtro = p => p.temas.split(' ').includes(t); titulo += ' · ' + TEMAS[t]; } else if (fr.length && Math.random() < .5) { const x = fr[Math.random() * fr.length | 0].t; filtro = p => p.temas.split(' ').includes(x); } } // metade do misto vem dos temas fracos, sem avisar
    if (modo === 'calculo') { const n = fluxo === 'hoje' ? autoLances() : pref('lances', 0) || autoLances(); filtro = p => n < 5 ? lancesMeus(p) === n : lancesMeus(p) >= 5; tipo = 'parado'; titulo += ` · ${n === 5 ? '5 ou mais' : n} lances`; }
    if (modo === 'mates') { const m = (fluxo !== 'hoje' && pref('mate', '')) || autoMate(); filtro = p => p.temas.split(' ').includes(m); titulo += PADROES[m] ? ' · ' + PADROES[m] : ''; }
    if (modo === 'ameacas') { tipo = fluxo === 'hoje' ? (Math.random() < .5 ? 'defender' : 'criar') : pref('ameaca', 'defender'); filtro = p => p.temas.startsWith(tipo); titulo += tipo === 'defender' ? ' · ver e responder' : ' · criar'; }
    const p = await escolhe(modo, filtro); if (!p) throw Error('sem problema');
    topo(); await abreProblema(modo, p, tela, { aoFim: f || (() => treina(modo)), tipo, titulo });
  } catch (e) { erro(e); }
}
async function aoVivo() {
  const ang = pref('angulo', 'mix'), v = tela.vez(); topo(); tab.aoJogar = null; painel.innerHTML = '<header><p class="sub">Direto do Lichess</p></header><p>Buscando um problema…</p>';
  try { const p = await vivoLichess(ang); if (!tela.vale(v)) return; await abreProblema('tatica', p, tela, { aoFim: aoVivo, titulo: `Lichess ao vivo · ${ANGULOS.find(a => a[0] === ang)?.[1] || ''}` }); }
  catch { if (!tela.vale(v)) return; painel.innerHTML = `<header><p class="sub">Direto do Lichess</p><h2>O Lichess não respondeu</h2></header><p>Verifique a internet. Enquanto isso, os problemas guardados no app funcionam normalmente.</p><div class="acoes"><button class="pri" id="vg">Treinar com os guardados</button><button id="vt">Tentar de novo</button></div>`; $('#vg').onclick = () => treina('tatica'); $('#vt').onclick = () => aoVivo(); }
}
const chips = (nome, itens, v) => `<div class="chips" role="group">${itens.map(([k, t, n]) => `<button data-${nome}="${k}" aria-pressed="${String(k) === String(v)}">${esc(t)}${n ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>`;
const ligaChips = (nome, chave, f, conv = x => x) => painel.querySelectorAll(`[data-${nome}]`).forEach(b => b.onclick = () => { setPref(chave, conv(b.dataset[nome])); f(); });
const blocoTemas = () => { const l = temasNota(), f = temasFracos(); return l.length < 5 ? '<p class="mini">Depois de uns 20 problemas de tática, os temas em que você mais falha aparecem aqui e passam a vir mais vezes.</p>' : f.length ? `<div class="indice">${f.map(x => `<button data-fr="${x.t}"><span>${TEMAS[x.t]}</span><small>nota ${x.r}, ${x.n} problemas</small></button>`).join('')}</div><p class="mini">São os seus mais fracos. Metade do treino misto vem deles, sem avisar. O melhor é ${TEMAS[l.at(-1).t].toLowerCase()}, com ${l.at(-1).r}.</p>` : '<p class="mini">Nenhum tema está bem abaixo da sua nota.</p>'; };
const cartaoNota = m => { const v = variacao(m, 7); setTimeout(() => { const b = $('#cn'); if (b) b.onclick = () => { setPref('prog', m); abre('progresso'); }; }); return `<p class="nota"><b>${nota(m).r}</b> sua nota${nota(m).n ? ` em ${nota(m).n} problemas` : ', ponto de partida'}${v ? `, <span class="${v > 0 ? 'sobe' : 'desce'}">${v > 0 ? '+' : '−'}${Math.abs(v)} em 7 dias</span>` : ''} <button id="cn" class="liga">Histórico</button></p>`; };

const textoFoco = () => { const f = leFoco(); if (!f) return contas().length ? '' : '<p class="mini">Coloque o seu usuário do chess.com ou do Lichess no perfil: a semana passa a seguir os seus erros.</p>'; return `<p class="mini"><b>Semana ajustada a você.</b> Nas suas últimas ${f.j} partidas, o que mais custou: ${Object.entries(f.p).slice(0, 3).map(([k, v]) => `${AREAS[k]} (${v}%)`).join(', ')}. ${S.dias[hoje()]?.tpl !== undefined && !focoHoje() ? 'A partir da próxima sessão, isso ocupa' : 'Isso ocupa'} os blocos que variam na semana, marcados como seu foco.</p>`; };
const recordes = () => { const x = [['Acertos seguidos', S.prefs.seq?.max], ['Relâmpago', S.cegas.relampago?.v], ['Ganha ou empata?', S.prefs['rec:juizo']?.v && S.prefs['rec:juizo'].v + ' de 8'], ['Tem tática ou não?', S.prefs['rec:tem']?.v && S.prefs['rec:tem'].v + ' de 8'], ['Cor das casas', S.cegas.casas?.v], ['Lances acompanhados às cegas', S.cegas.segue?.v]].filter(r => r[1]); return x.length ? `<h3>Recordes</h3><ul class="mudou">${x.map(([n, v]) => `<li><span>${n}</span><b>${v}</b></li>`).join('')}</ul>` : ''; };

/* ---------- telas ---------- */
const BASE = `<details><summary>Por que o treino é assim: a pesquisa por trás</summary><ul class="lista">
  <li><b>Seus erros em toda sessão.</b> Em 44 mil jogadores do chess.com, rever as próprias partidas rendeu mais por hora do que jogar; acima de 1000 pontos, foi a única atividade com vantagem clara. O estudo é observacional. <a href="https://doi.org/10.1177/09567976261452568" target="_blank" rel="noopener">Southwick 2026</a></li>
  <li><b>Explicação depois de cada resposta.</b> Retorno que explica teve cerca do dobro do efeito de dizer só certo ou errado. <a href="https://doi.org/10.3389/fpsyg.2019.03087" target="_blank" rel="noopener">Wisniewski 2020</a></li>
  <li><b>Exercícios misturados.</b> Alternar tipos parecidos ajuda a distinguir um do outro. <a href="https://doi.org/10.1037/bul0000209" target="_blank" rel="noopener">Brunmair 2019</a></li>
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
    const te = Object.values(fase).reduce((a, b) => a + b, 0) || 1, pts = rap.reduce((a, p) => a + p.res, 0) / (rap.length || 1), mais = pref('todasP', 0);
    painel.innerHTML = `<header><h1>Minhas partidas</h1><p class="sub">Os seus erros viram exercícios, com a refutação e a melhor linha.</p></header><div class="acoes"><button class="pri" id="pe">Treinar meus erros</button><button id="pd">Rever uma derrota</button></div>
      <div class="degraus"><button id="pab"><b>Tabuleiro de análise</b><span>Qualquer posição, com o Stockfish ao vivo.</span></button></div>
      <section class="painelzinho"><div><b>${Math.round(pts * 100)}%</b><span>dos pontos em ${rap.length} partidas rápidas</span></div><div><b>${des}</b><span>de ${der.length} derrotas em que você chegou a estar ganhando</span></div><div><b>${nov}</b><span>erros ainda não treinados</span></div></section>
      ${APP ? `<p class="mini perfil" id="perfil"></p>` : ''}${grafElo(rap)}
      <h3>Em que fase você erra</h3><div class="barras">${Object.entries(fase).map(([k, v]) => barra(k, v / te)).join('')}</div>
      <h3>Que tipo de erro</h3><div class="barras">${Object.entries(tipo).sort((a, b) => b[1] - a[1]).map(([k, v]) => barra(TIPOS_ERRO[k], v / te)).join('')}</div>
      <h3>Pontos por abertura</h3><div class="barras largas2">${Object.entries(fam).filter(([, v]) => v[0] > 3).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, v]) => barra(`${esc(k)} <small>${v[0]}</small>`, v[1] / v[0])).join('')}</div>
      <h3>Partidas</h3><div class="indice">${l.slice(0, mais ? 200 : 10).map(p => `<button data-p="${p.id}"><span>${p.res === 1 ? 'Venceu' : p.res ? 'Empatou com' : 'Perdeu para'} ${esc(p.adv)}</span><small>${p.d.slice(8)}/${p.d.slice(5, 7)}, ${esc(p.fam)}</small><small>${p.mom.length ? `${p.mom.length} erro${p.mom.length > 1 ? 's' : ''}` : 'limpa'}</small></button>`).join('')}</div>${l.length > 10 ? `<div class="acoes"><button id="pm">${mais ? 'Mostrar menos' : `Ver todas (${l.length})`}</button></div>` : ''}
      <details id="imp"><summary>Trazer partidas novas</summary><ol class="lista"><li>${contas().length ? `Baixe o arquivo do ${contas().map(c => `<a href="${c.site === 'chess' ? mesPGN(c.user) : lichessPGN(c.user, 30)}" target="_blank" rel="noopener">${SITES[c.site].nome}</a>`).join(' ou do ')}.` : 'Baixe as suas partidas em PGN, no chess.com ou no Lichess.'}</li><li>Escolha o arquivo aqui, ou cole o texto.</li><li>Deixe a página aberta: são uns 10 segundos por partida. Até 25 por vez, sem repetir as que já estão aqui.</li></ol><label class="campo">Arquivo PGN<input type="file" id="parq" accept=".pgn,.txt,text/plain,application/x-chess-pgn"></label><label class="campo">Ou cole o texto<textarea id="ptxt" rows="3"></textarea></label><div class="msg" id="pmsg" role="status"></div><div class="linha-b"><button id="pimp">Importar</button></div></details>`;
    pintaPerfil(); ajuda('partidas'); $('#pab').onclick = () => abre('analise'); $('#pe').onclick = () => comTutorial('partidas', tela, () => umErro().catch(erro)); $('#pd').onclick = async () => { const p = await derrotaPendente(); if (!p) return umErro(); topo(); abrePartida(p, tela, ['Voltar', () => { marcaRevista(p.id); abre('partidas'); }], { palpite: true }); };
    const m = $('#pm'); if (m) m.onclick = () => { setPref('todasP', mais ? 0 : 1); const y = scrollY; TELAS.partidas().then(() => { menu(true); scrollTo({ top: y }); }); };
    painel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { topo(); abrePartida(l.find(p => p.id === b.dataset.p), tela, ['Voltar', () => abre('partidas')]); });
    $('#pimp').onclick = async () => {
      const q = $('#pmsg'), b = $('#pimp'), v = vez, a = $('#parq').files?.[0]; b.disabled = true; try { const t = a ? await a.text() : $('#ptxt').value; const r = await importa(t, s => { if (tela.vale(v)) q.textContent = s; }, () => tela.vale(v)); if (!tela.vale(v)) return; await TELAS.partidas(); menu(true); $('#imp').open = true; $('#pmsg').className = 'msg bom'; $('#pmsg').textContent = r.n ? `${r.n} partida${r.n > 1 ? 's' : ''} de ${r.nome} adicionada${r.n > 1 ? 's' : ''}.` : 'Nenhuma partida nova nesse arquivo.'; } catch (e) { if (!tela.vale(v)) return; q.className = 'msg mau'; q.textContent = /motor/.test(e.message) ? 'O motor não respondeu. Tente de novo.' : e.message; b.disabled = false; }
    };
  },
  async aberturas() {
    const { grupos, linhas } = await repertorio(), l = await partidas(), px = await proximaLinha(), dv = (await desvios()).slice(0, 6), g = jogo('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); px.l.split(' ').forEach(m => g.move(m)); parado(g.fen(), px.cor);
    const pontos = gr => { const q = l.filter(p => p.cor === gr.cor && gr.fam.includes(p.fam)); return q.length ? `${q.reduce((a, p) => a + p.res, 0).toLocaleString('pt-BR')} de ${q.length} nas suas partidas` : ''; };
    painel.innerHTML = `<header><h1>Aberturas</h1><p class="sub">O seu repertório em ${linhas.length} linhas curtas. ${linhas.filter(x => sabida(x.id)).length} já firmes.</p></header><div class="acoes"><button class="pri" id="ap">${S.aber[px.id]?.n ? 'Lembrar' : 'Aprender'}: ${nomeL(px.nome)}</button></div>
      <p class="mini">Primeira vez: cada lance com o motivo. Depois, de memória, em 2, 6, 15, 40 e 90 dias.</p>
      ${dv.length ? `<h3>Onde você saiu do repertório</h3><div class="indice">${dv.map((d, i) => `<button data-d="${i}"><span>${d.n}${d.p.cor === 'b' ? '...' : '.'} ${fig(esc(d.jogou))}; aqui a linha é ${fig(esc(d.livro))}</span><small>${d.p.d.slice(8)}/${d.p.d.slice(5, 7)}, ${d.p.res === 1 ? 'venceu' : d.p.res ? 'empatou' : 'perdeu'}</small></button>`).join('')}</div>` : ''}
      ${grupos.map(gr => `<h3>${esc(gr.nome)}</h3><p class="mini">${esc(gr.ideia)} ${pontos(gr) ? `<b>${pontos(gr)}.</b>` : ''}</p><div class="indice">${linhas.filter(x => x.g === gr.id).map(x => { const e = S.aber[x.id], a = e?.n ? Math.min(3, Math.max(0, e.passo + 1)) : 0; return `<button data-l="${x.id}"><span>${nomeL(x.nome)}</span><small>${e?.n ? (linhaVencida(x.id) ? 'rever' : '') : 'nova'}</small><i class="pts" aria-label="${a} de 3">${[0, 1, 2].map(i => `<u class="${i < a ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('')}</div>`).join('')}`;
    ajuda('aberturas'); const vai = x => { topo(); comTutorial('aberturas', tela, () => abreLinha(x, tela, () => abre('aberturas')).catch(erro)); }; $('#ap').onclick = () => vai(px); painel.querySelectorAll('[data-l]').forEach(b => b.onclick = () => vai(linhas.find(x => x.id === b.dataset.l))); painel.querySelectorAll('[data-d]').forEach(b => b.onclick = () => vai(linhas.find(x => x.id === dv[+b.dataset.d].id)));
  },
  async hoje() {
    if (vagas() === null) await mede().catch(() => { }); const l = await json('finais'), pl = plano(), fo = extra() ? [] : blocosFoco(), feitos = pl.filter(b => b.ok).length, tudo = feitos === pl.length, px = l.find(p => p.id === proxFinal()), sem = semana(), dom = ORDEM.filter(dominado).length, nSem = sessoesNaSemana(0);
    parado(px.fen); visto = resumo(); const andou = pl.some(b => b.feito);
    painel.innerHTML = `<header><p class="sub">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${extra() ? `Treino extra ${extra()}${tudo ? ' completo' : ''}` : tudo ? 'Sessão completa' : `Sessão de ${dur()} minutos`}</h1></header>
      ${tudo || extra() ? '' : chips('dur', [[15, '15 min'], [30, '30 min'], [60, '60 min']], dur())}
      <ol class="sessao">${pl.map(b => `<li class="${b.ok ? 'ok' : ''}"><i style="flex:${b.min}"></i><b>${b.nome}</b><span>${b.txt}${fo.includes(b.k) ? ' · <strong>seu foco</strong>' : ''}</span><em>${b.ok ? 'feito' : b.feito ? `${b.feito} de ${b.meta}` : b.min + ' min'}</em></li>`).join('')}</ol>
      <div class="acoes"><button class="pri" id="ir">${tudo ? 'Continuar treinando' : andou || extra() ? 'Continuar a sessão' : 'Começar'}</button>${tudo ? '<button id="mf">Só finais</button>' : ''}</div>${tudo ? '<p class="mini">Mais uns 15 minutos, com exercícios variados. Repita quantas vezes quiser.</p>' : ''}
      ${textoFoco()}
      <p class="prox">No tabuleiro: <b>${esc(px.nome)}</b>, seu próximo final.</p>
      <div class="degraus" id="hx"></div>
      <section class="painelzinho"><div><b>${meia(nSem)}</b><span>de 4 sessões na semana</span></div><div><b>${semanasSeguidas()}</b><span>${semanasSeguidas() === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div><b>${dom}</b><span>de 40 finais dominados</span></div></section>
      <div class="semana" aria-label="Dias da semana">${sem.map((d, i) => `<span class="${S.dias[d]?.ok >= 1 ? 'ok' : S.dias[d] && Object.keys(S.dias[d]).some(k => !['tpl', 'dur', 'durT', 'foco'].includes(k)) ? 'meio' : ''}${d === hoje() ? ' hj' : ''}">${'STQQSSD'[i]}</span>`).join('')}</div>
      <h3>Suas notas por habilidade</h3><div class="barras notas">${Object.keys(INICIO).map(m => { const n = nota(m); const v = variacao(m, 7); return `<button data-pr="${m}"><span>${TIT[m]}</span><i><u style="width:${Math.max(4, Math.min(100, (n.r - 1000) / 15))}%"></u></i><b>${n.n ? n.r : '–'}</b><em class="${v > 0 ? 'sobe' : v < 0 ? 'desce' : ''}">${v ? (v > 0 ? '+' : '−') + Math.abs(v) : ''}</em></button>`; }).join('')}</div><div class="linha-b"><button id="vpr">Ver progresso e histórico</button></div>
      <p class="mini">Ao lado, a mudança em 7 dias. Escala dos problemas do Lichess: não compare com o seu rating de partidas.</p>
      ${recordes()}
      <details><summary>Como funciona e créditos (versão 16)</summary><p><b>Nível.</b> Não há faixa: cada habilidade tem a própria nota, que muda a cada problema. O ponto de partida sai da sua nota de partidas, que o app acompanha sozinho. O tamanho das linhas de cálculo e dos mates sobe com a nota, e a força do Stockfish sobe a cada duas vitórias.</p><p>Um final conta como dominado após três acertos limpos em dias diferentes. Se você já o conhece, toque em “Já sei: testar sem ajuda”: acertando de primeira, vale dois. O primeiro é na posição clássica; os seguintes, em variações. Acertos voltam em 2, 6, 15, 40 e 90 dias; erros, no dia seguinte.</p><p>Problemas errados voltam em 3 dias e, se você acertar, em 14. Os seus próprios erros voltam em 3, 14 e 45 dias. A sequência soma semanas com 4 sessões; com 2 ou 3 ela fica protegida. Uma sessão de 30 minutos vale uma; a de 15 vale meia, e uma rodada extra no mesmo dia completa a outra metade. Cada dia vale no máximo uma.</p><p>Finais com até cinco peças são julgados por tabelas exatas Syzygy; os demais, pelo Stockfish. O progresso fica guardado no aparelho${temContas ? ' e, com uma conta, também no servidor, onde só você tem acesso' : ''}.</p><p>Problemas: base pública do Lichess (CC0). Aberturas: lichess-org/chess-openings (CC0). Motor: <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">Stockfish.js 19</a> (<a href="licencas/stockfish-GPL3.txt" target="_blank">GPL 3</a>). Tabelas: gerador de Ronald de Man, leitura por <a href="https://github.com/jdart1/Fathom" target="_blank" rel="noopener">Fathom</a> (MIT). Regras: chess.js (BSD). Peças: Colin M. L. Burnett (BSD).</p></details>`;
    painel.insertAdjacentHTML('beforeend', BASE + (APP && (!temContas || conectado()) ? '<details id="nuvem"><summary>Sincronizar entre aparelhos</summary><div id="nv"></div></details>' : '') + `<details id="levar"><summary>Levar meu progresso para outro aparelho</summary><p>${APP ? 'Copie o código de um aparelho e cole no outro.' : 'Copie este código e cole no aplicativo.'} Os dois progressos se juntam, sem apagar nada.</p><div class="linha-b"><button id="lvc">Copiar meu código</button></div><label class="campo">Colar um código<textarea id="lvt" rows="3"></textarea></label><div class="linha-b"><button id="lvi">Juntar</button></div><div class="msg" id="lvm" role="status"></div></details>`);
    pintaNuvem(); pintaExtras(); const lm = (t, ok) => { const m = $('#lvm'); m.textContent = t; m.className = 'msg ' + (ok ? 'bom' : 'mau'); }; $('#lvc').onclick = async () => { const c = levaProgresso(); try { await navigator.clipboard.writeText(c); lm('Copiado.', 1); } catch { $('#lvt').value = c; $('#lvt').select(); lm('Selecionei o código no campo: copie dali.', 1); } }; $('#lvi').onclick = () => { try { trazProgresso($('#lvt').value); TELAS.hoje().then(() => { menu(true); $('#levar').open = true; lm('Progresso reunido.', 1); }); } catch (e) { lm(e.message); } };
    partidas().then(l => { const n = l.filter(p => p.d > maisDias(-4) && p.mom.some(m => !S.erros[chaveErro(p, m)])); if (n.length && $('#ir')) $('.sessao').insertAdjacentHTML('afterend', `<p class="aviso"><b>${n.length} partida${n.length > 1 ? 's recentes' : ' recente'}</b> com erros ainda não revistos. ${n.length > 1 ? 'Elas entram' : 'Ela entra'} primeiro em “Seus erros”.</p>`); }).catch(() => { });
    painel.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { setPref('prog', b.dataset.pr); abre('progresso'); }); $('#vpr').onclick = () => abre('progresso'); $('#ir').onclick = () => tudo ? maisTreino() : segueSessao(); const mf = $('#mf'); if (mf) mf.onclick = () => abreSecaoFinal(proxFinal());
    painel.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => { const n = +b.dataset.dur, d = S.dias[hoje()]; setPref('dur', n); if (d?.tpl !== undefined) { d.dur = n; d.durT = Date.now(); salva('dias'); } TELAS.hoje().then(() => menu(true)); });
  },
  async progresso() {
    const nomes = { ...TIT, partidas: 'Partidas' }, sel = nomes[pref('prog', 'tatica')] ? pref('prog', 'tatica') : 'tatica'; parado('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'w');
    const t = await telaProgresso(sel, nomes, innerWidth < 860 ? innerWidth - 32 : 560); painel.innerHTML = `<header><h1>Seu progresso</h1><p class="sub">A nota de cada habilidade, dia a dia.</p></header>${chips('pg', Object.entries(nomes), sel)}<h2 class="pgt">${sel === 'partidas' ? 'Partidas' : nomes[sel]}</h2>${t.html}`;
    t.liga(painel); ligaChips('pg', 'prog', () => { const y = scrollY; TELAS.progresso().then(() => { menu(true); scrollTo({ top: y }); }); });
  },
  async finais() {
    const l = await json('finais'), px = proxFinal(), p = l.find(x => x.id === px); parado(p.fen); let gr = '';
    const cabeca = g => { const q = l.filter(x => x.g === g), f = q.filter(x => S.finais[x.id]?.n).length, e = S.prefs['exame:' + g]?.v; return `<h3>${g}${e?.ok ? ' <span class="selo">aprovado</span>' : ''}</h3><button data-g="${g}" class="fund"><span>Fundamentos: a lógica por trás</span><small>${lida('g:' + g) ? 'lido' : 'teoria'}</small></button><button data-x="${g}" class="fund" ${f < q.length ? 'disabled' : ''}><span>Exame do grupo</span><small>${f < q.length ? `${f} de ${q.length} praticados` : e ? `melhor: ${e.melhor} de ${e.de}` : 'liberado'}</small></button>`; };
    painel.innerHTML = `<header><h1>Apostila de finais</h1><p class="sub">${ORDEM.filter(dominado).length} de 40 dominados. São três acertos em dias diferentes, os dois últimos em variações.</p></header><div class="acoes"><button class="pri" id="pf">Próximo: ${esc(p.nome)}</button></div><div class="degraus"><button id="pj"><b>Ganha ou empata?</b><span>Oito posições para julgar sem jogar.</span><small>${S.prefs['rec:juizo']?.v ? `recorde ${S.prefs['rec:juizo'].v}` : ''}</small></button></div><div class="indice">${l.map(x => { const s = S.finais[x.id] || {}, a = Math.min(3, s.acertos || 0), h = x.g !== gr ? cabeca(gr = x.g) : ''; return `${h}<button data-f="${x.id}"><span>${esc(x.nome)}</span><small>${x.m === 'ganhe' ? 'ganhar' : 'empatar'}${s.n && vencido(x.id) ? ', rever' : ''}</small><i class="pts" aria-label="${a} de 3 acertos">${[0, 1, 2].map(i => `<u class="${i < a ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('')}</div>`;
    ajuda('finais'); $('#pf').onclick = () => abreSecaoFinal(px);
    $('#pj').onclick = () => { topo(); comTutorial('juizo', tela, () => abreJuizo(tela, () => abre('finais')).catch(erro)); };
    painel.querySelectorAll('[data-x]').forEach(b => b.onclick = () => exame(b.dataset.x).catch(erro));
    painel.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { topo(); teoriaGrupo(b.dataset.g, tela, ['Ir para as posições', () => abre('finais')], ['Sair', () => abre('finais')]).catch(erro); });
    painel.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => abreSecaoFinal(b.dataset.f); b.onpointerenter = e => { if (e.pointerType === 'mouse') parado(l.find(x => x.id === b.dataset.f).fen); }; });
  },
  async tatica() {
    parado('r1bqk2r/pppp1Bpp/2n2n2/2b1p1N1/4P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', 'w'); const t = pref('tema', '');
    painel.innerHTML = `<header><h1>Tática</h1><p class="sub">Problemas do Lichess perto da sua nota.</p></header>${cartaoNota('tatica')}<div class="acoes"><button class="pri" id="tt">Treinar ${t ? TEMAS[t].toLowerCase() : 'misto'}</button></div><div class="degraus"><button id="tq"><b>Tem tática ou não?</b><span>Oito posições. Só metade tem golpe, e ninguém avisa.</span></button><button id="tc"><b>Cálculo</b><span>A linha inteira, sem mover as peças.</span></button><button id="tm"><b>Mates e ameaças</b><span>Ver, responder e criar ameaças de mate.</span></button><button id="tr"><b>Relâmpago</b><span>Três minutos contra o relógio.</span></button></div>${seletorDif()}<h3>Seus temas</h3>${blocoTemas()}<h3>Direto do Lichess</h3>${chips('g', ANGULOS, pref('angulo', 'mix'))}<div class="linha-b lado">${APP ? '<button id="tl">Treinar aqui</button>' : ''}<a class="bt" target="_blank" rel="noopener" href="https://lichess.org/training/${pref('angulo', 'mix')}">Abrir no Lichess</a><a class="bt" target="_blank" rel="noopener" href="https://lichess.org/">Jogar no Lichess</a></div><p class="mini">${APP ? 'Problemas novos, sem fim, inclusive das suas aberturas. Precisa de internet.' : 'No celular, com o app do Lichess instalado, o link costuma abrir direto nele.'}</p><h3>Tema</h3>${chips('t', [['', 'Misto'], ...Object.entries(TEMAS)], t)}${t ? `<div class="linha-b"><button id="tte">Como funciona: ${TEMAS[t].toLowerCase()}</button></div>` : ''}<p class="mini">No misto você não sabe o tema antes, como na partida. O relâmpago usa padrões mais fáceis contra o relógio: serve para o blitz.</p>`;
    ajuda('tatica'); ligaDif(TELAS.tatica); painel.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { setPref('tema', b.dataset.fr); treina('tatica'); }); $('#tt').onclick = () => treina('tatica'); $('#tq').onclick = () => { topo(); comTutorial('temtatica', tela, () => abreTem(tela, () => abre('tatica')).catch(erro)); }; $('#tc').onclick = () => abre('calculo'); $('#tm').onclick = () => abre('mates'); $('#tr').onclick = () => comTutorial('relampago', tela, () => relampago(tela, () => abre('tatica')).catch(erro)); ligaChips('t', 'tema', TELAS.tatica); ligaChips('g', 'angulo', () => { const y = scrollY; TELAS.tatica().then(() => { menu(true); scrollTo({ top: y }); }); });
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
    painel.innerHTML = `<header><h1>Às cegas</h1><p class="sub">${NIVEIS.filter(n => n.feito()).length} de 6 degraus até jogar uma partida sem ver.</p></header><div class="acoes"><button class="pri" data-c="${px}">Seu degrau: ${NIVEIS.find(n => n.id === px).nome}</button></div><div class="degraus">${NIVEIS.map(n => `<button data-c="${n.id}" class="${n.feito() ? 'ok' : n.id === px ? 'atual' : ''}"><b>${n.nome}</b><span>${n.txt} <em>Meta: ${n.meta}.</em></span><small>${n.feito() ? 'firme' : st[n.id] || ''}</small></button>`).join('')}</div><h3>Aquecimento, com o tabuleiro</h3><div class="degraus"><button data-c="alcance"><b>Alcance no tabuleiro</b><span>Marcar casas, contar atacantes e achar peças sem defesa.</span></button></div><div class="linha-b"><button id="cgt">Tutoriais: como funciona cada degrau</button></div>`;
    painel.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const r = () => { topo(); cegasCom(b.dataset.c, b.dataset.c === 'tatica' ? r : () => abre('cegas')); }; r(); });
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
  painel.innerHTML = `<header><h1>Minhas partidas</h1><p class="sub">Os seus erros viram exercícios, com a refutação e a melhor linha.</p></header><p>${u ? 'Ainda não há partidas suas aqui. O app busca as mais recentes e analisa neste aparelho. Leva uns 10 segundos por partida.' : 'Informe o seu usuário do chess.com ou do Lichess para o app buscar as suas partidas.'}</p><div class="acoes"><button class="pri" id="sp">${u ? 'Buscar as minhas partidas' : 'Informar meu usuário'}</button></div>${u && APP ? '<p class="mini perfil" id="perfil"></p>' : ''}<div class="degraus"><button id="pab"><b>Tabuleiro de análise</b><span>Qualquer posição, com o Stockfish ao vivo.</span></button></div>`;
  pintaPerfil(); $('#pab').onclick = () => abre('analise'); $('#sp').onclick = () => { if (!u) return abre('usuarios'); $('#sp').disabled = true; buscaPerfil(pintaPerfil).then(n => { if (atual !== 'partidas' || !$('#sp')) return; if (n) return abre('partidas'); $('#sp').disabled = false; const x = $('#perfil'); if (x) x.insertAdjacentHTML('beforeend', perfil.estado === 'falha' ? ' <b>Confira o usuário e a internet.</b>' : ' <b>Nenhuma partida nova encontrada.</b>'); }); };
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
    const l = await modelos(), px = await proximoModelo(), [g, s] = await Promise.all([quantos('ganhar'), quantos('segurar')]), e = estado('ganhar'), d = estado('segurar'), lv = livrePendente(), pf = { cor: 'w', ...(S.prefs.livrecfg?.v || {}) }, eL = estado('livre'); parado('6k1/2R3pp/8/5PP1/7r/8/5K2/8 w - - 0 1', 'w');
    const meu = (x, y) => x.meus ? `${x.meus} suas` : `${y.v} vencido${y.v === 1 ? '' : 's'}`;
    painel.innerHTML = `<header><h1>Jogar</h1><p class="sub">Desafios contra o Stockfish e partidas de mestres.</p></header>
      <div class="degraus"><button id="jg"><b>Ganhe a posição ganha</b><span>${temJogos() ? 'Posições em que você esteve ganhando e não venceu.' : 'Vantagem no tabuleiro: leve até o fim.'} Três vidas.</span><small>${meu(g, e)}</small></button><button id="js"><b>Segure a posição</b><span>Você está pior. Resista 20 lances ou iguale.</span><small>${meu(s, d)}</small></button><button id="je"><b>Escalada</b><span>Um relógio por posição. Cada acerto, uma mais difícil.</span><small></small></button></div>
      <h3>Força do Stockfish nos desafios</h3>${chips('fd', FORCAS.map((_, i) => [i, nomeForca(i)]), e.nivel)}<p class="mini">Na força total, ele responde com o melhor lance, à profundidade 22. Nas outras, pensa até a 20 e erra de propósito para imitar aquele rating. Duas vitórias seguidas sobem a força; duas derrotas descem, menos na força total.</p>
      <h3>Partidas-modelo</h3><p class="mini">Você joga no lugar do mestre e compara cada lance.</p><div class="indice">${l.map(m => `<button data-mo="${m.id}"><span>${esc(m.nome)}</span><small>${esc(m.heroi)}, ${m.onde.slice(-4)}</small><small>${feitaM(m.id) ? feitaM(m.id).pc + '%' : m.id === px.id ? 'próxima' : ''}</small></button>`).join('')}</div>
      <h3>Partida contra o motor</h3>${lv ? '<div class="linha-b"><button id="jr">Retomar a partida guardada</button></div>' : ''}${chips('cor', [['w', 'Brancas'], ['b', 'Pretas']], pf.cor)}${chips('fl', FORCAS.map((_, i) => [i, nomeForca(i)]), eL.nivel)}<div class="linha-b"><button id="jl">Começar partida</button></div><p class="mini">No fim, a partida abre no tabuleiro de análise.</p>`;
    const volta = () => abre('jogar'), vai = (tut, f) => () => { topo(); comTutorial(tut, tela, () => Promise.resolve(f()).catch(erro)); };
    $('#jg').onclick = vai('p:converter', () => abreDesafio('ganhar', tela, volta)); $('#js').onclick = vai('p:defender', () => abreDesafio('segurar', tela, volta)); $('#je').onclick = vai('p:tempo', () => abreEscalada(tela, volta));
    const re = () => { const y = scrollY; TELAS.jogar().then(() => { menu(true); scrollTo({ top: y }); }); }; painel.querySelectorAll('[data-fd]').forEach(b => b.onclick = () => { const alvo = +b.dataset.fd; mudaForca('ganhar', alvo - e.nivel); mudaForca('segurar', alvo - d.nivel); re(); });
    painel.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { topo(); abreModelo(l.find(m => m.id === b.dataset.mo), tela, volta).catch(erro); });
    painel.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { setPref('livrecfg', { cor: b.dataset.cor }); re(); }); painel.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { mudaForca('livre', +b.dataset.fl - eL.nivel); re(); });
    $('#jl').onclick = () => abrePartidaLivre(tela, volta, { cor: pf.cor }); const r = $('#jr'); if (r) r.onclick = () => abrePartidaLivre(tela, volta, lv);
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
      v.nivel = nivelDe(v.nota, q?.nivel); falta = false; setPref('perfil', v); est(); if (novo) await abre('hoje'); else { await TELAS.usuarios(); menu(true); const n = $('#pfm'); if (n) { n.className = 'msg bom'; n.textContent = `Salvo. Nota de partida: ${v.nota}.`; } } if (mudou && (v.chess || v.lichess)) { perfil.estado = ''; buscaPerfil(pintaPerfil).then(aposBusca); }
    });
  }
});
// Chegaram partidas novas: redesenha só se a tela estiver parada.
const aposBusca = async n => { try { const a = await acompanhaNota(), b = await mede(); if (a) est(); n = n || a || b; } catch (e) { console.error(e); } if (n && !fluxo && ((atual === 'partidas' && ($('#pe') || $('#sp'))) || (atual === 'hoje' && $('#ir')))) TELAS[atual]().then(() => menu(true)); };
const abreSecaoFinal = id => { topo(); selo(null); marcaNav('finais'); return abreFinal(id, tela, () => abreSecaoFinal(proxFinal())); };
let atual = 'hoje'; const marcaNav = t0 => { const t = { calculo: 'tatica', mates: 'tatica', analise: 'partidas', tutoriais: 'hoje', usuarios: 'hoje', progresso: 'hoje' }[t0] || t0; return document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
let falta = APP && !quem() && !conectado() && !conta(); // sem perfil: primeiro diz quem treina. Aparelho já sincronizado recebe o perfil do repositório
export async function abre(t) { atual = falta ? 'usuarios' : TELAS[t] ? t : 'hoje'; fluxo = null; pilha = null; tab.cs.onclick = null; tela.vez(); selo(null); marcaNav(atual); tab.livre = false; tab.semDicas = tab.bloq = tab.pre = null; try { await TELAS[atual](); menu(atual !== 'analise'); } catch (e) { erro(e); } fotoV = foto(); topo(); }
document.querySelectorAll('nav a').forEach(a => a.onclick = e => { e.preventDefault(); const t = a.getAttribute('href').slice(1); try { history.replaceState(null, '', '#' + t); } catch { } abre(t); });
addEventListener('hashchange', () => abre(location.hash.slice(1)));
const est = () => { $('#sinc').textContent = !APP ? { conta: 'Sincronizado', falha: 'Sem conexão' }[sinc.estado] || 'Neste aparelho' : falta ? '' : `${nomeDe(quem())}${sinc.estado === 'chave' ? ' · reconectar' : conta() ? (sinc.estado === 'falha' ? ' · sem conexão' : ' · sincronizado') : ' · trocar'}`; if (APP && !$('#nvt') && !$('#nvs')?.disabled) pintaNuvem(); };
if (APP) $('#sinc').onclick = async () => { if (sinc.estado !== 'chave' || conta()) return abre('usuarios'); await abre('hoje'); const n = $('#nuvem'); if (n) { n.open = true; n.scrollIntoView({ block: 'center' }); } }; // Redesenha a tela Hoje só quando algo mudou de fato, para não trocar o botão embaixo do dedo.
const resumo = () => JSON.stringify([quem(), (jogosNuvem().partidas || []).length, plano().map(b => [b.k, b.feito, b.meta]), proxFinal(), revisoes().length, S.notas, S.dias]); let visto = '', tSinc;
aoSincronizar.add(() => { est(); clearTimeout(tSinc); tSinc = setTimeout(() => { if (fluxo || pilha || !$('main').classList.contains('menu') || !AOVIVO[atual] || !$(AOVIVO[atual])) return; const f = foto(); if (f === fotoV) return; fotoV = f; const y = scrollY; TELAS[atual]().then(() => { menu(true); scrollTo({ top: y }); }); }, 250); });
// Telas que se redesenham quando outro aparelho treina; nunca durante um exercício ou um formulário.
const AOVIVO = { hoje: '#ir', partidas: '#pe', aberturas: '#ap', finais: '#pf', cegas: '.degraus', jogar: '#jg', tatica: '#tt' }, foto = () => JSON.stringify([quem(), (jogosNuvem().partidas || []).length, S.dias, S.notas, S.finais, S.aber, S.cegas, S.erros, S.prefs, Object.keys(S.jogos).length, Object.keys(S.revisao).length]); let fotoV = '';
aoSincronizar.add(() => { if (atual === 'usuarios' && conta() && !falta && $('#ct') && !$('#ctn')?.value && !document.activeElement?.closest?.('#ct')) pintaConta(); }); est();
abre(location.hash.slice(1) || 'hoje'); setTimeout(() => motor.liga().catch(() => { }), 1500);
// No aplicativo: instala o modo sem internet e confere o perfil do chess.com ao abrir e ao voltar.
if (APP) {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
  let ult = 0; const confere = () => { if (Date.now() - ult < 36e5 || document.hidden) return; ult = Date.now(); buscaPerfil(pintaPerfil).then(aposBusca); }; setTimeout(confere, 4000); addEventListener('visibilitychange', confere);
}
