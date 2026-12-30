// Alcance das peças: que casas ela domina, o que pode tomar, quem ataca uma casa e o que está sem defesa.
import { $, esc, S, salva, marca, conta, jogo, csv, espera, fala, temVoz, COLS, CASAS, NOME } from './nucleo.js';

const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1', um = l => l[Math.random() * l.length | 0], N = 8;
const DIR = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]], n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] };
DIR.q = DIR.k = [...DIR.b, ...DIR.r];
const xy = c => [COLS.indexOf(c[0]), +c[1]], casa = (x, y) => x < 0 || x > 7 || y < 1 || y > 8 ? null : COLS[x] + y;
const escura = c => (COLS.indexOf(c[0]) + +c[1]) % 2 === 1;
// Casas ao alcance de uma peça. ocup: { casa: 'wP' }. Peça da mesma cor bloqueia; peça rival pode ser tomada e também bloqueia.
export function alcance(tipo, cor, de, ocup = {}) {
  const [x, y] = xy(de), livres = [], toma = [], barra = [], longe = 'brq'.includes(tipo);
  for (const [a, b] of DIR[tipo]) for (let i = 1; i < (longe ? 8 : 2); i++) {
    const c = casa(x + a * i, y + b * i); if (!c) break; const o = ocup[c];
    if (!o) { livres.push(c); continue; } (o[0] === cor ? barra : toma).push(c); break;
  }
  return { livres, toma, barra, todas: [...livres, ...toma] };
}
const paraFen = o => [8, 7, 6, 5, 4, 3, 2, 1].map(r => { let s = '', v = 0; for (const f of COLS) { const p = o[f + r]; if (!p) v++; else { if (v) s += v; v = 0; s += p[0] === 'w' ? p[1] : p[1].toLowerCase(); } } return s + (v || ''); }).join('/') + ' w - - 0 1';
const daFen = g => Object.fromEntries(CASAS.map(c => [c, g.get(c)]).filter(x => x[1]).map(([c, p]) => [c, p.color + p.type.toUpperCase()]));
const nome = (p, art) => { const t = p[1].toLowerCase(), f = 'qr'.includes(t); return `${art ? (f ? 'a ' : 'o ') : ''}${NOME[t]} ${p[0] === 'w' ? (f ? 'branca' : 'branco') : (f ? 'preta' : 'preto')}`; };
const lista = l => { const s = [...l].sort(); return s.length > 1 ? s.slice(0, -1).join(', ') + ' e ' + s.at(-1) : s[0] || ''; };
const REGRA = {
  b: c => `O bispo nunca muda de cor: em ${c} ele só visita casas ${escura(c) ? 'escuras' : 'claras'}.`,
  n: () => 'O cavalo sempre cai em casa da cor oposta. No centro alcança 8 casas; no canto, só 2.',
  r: () => 'A torre alcança 14 casas num tabuleiro vazio, esteja onde estiver.',
  q: () => 'A dama soma a torre e o bispo: confira primeiro a coluna e a fila, depois as duas diagonais.',
  k: () => 'O rei alcança 8 casas no centro, 5 na borda e 3 no canto.'
};
/* ---------- sim ou não, de cabeça: só as coordenadas, sem tabuleiro ---------- */
const alinha = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b); return { c: Math.abs(u - x), f: Math.abs(v - y) }; };
const numa = (t, a, b) => alcance(t, 'w', a).todas.includes(b);
const caminho = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b), n = Math.max(Math.abs(u - x), Math.abs(v - y)); return [...Array(Math.max(0, n - 1))].map((_, i) => casa(x + Math.sign(u - x) * (i + 1), y + Math.sign(v - y) * (i + 1))); };
const pl = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`, cor = c => escura(c) ? 'escura' : 'clara';
// Por que sim ou por que não, pela conta que dá para fazer sem ver o tabuleiro.
function conta1(t, a, b) {
  const { c, f } = alinha(a, b), diag = `De ${a[0]} para ${b[0]}: ${pl(c, 'coluna')}. De ${a[1]} para ${b[1]}: ${pl(f, 'fila')}.`, via = caminho(a, b), passa = via.length ? ` Passa por ${lista(via)}.` : ' As casas são vizinhas.';
  if (t === 'b') return cor(a) !== cor(b) ? `${a} é ${cor(a)} e ${b} é ${cor(b)}. Bispo não troca de cor: nunca chega.` : c === f ? `${diag} Números iguais: é diagonal.${passa}` : `As duas são ${cor(a)}s, mas ${diag.replace('De', 'de')} Números diferentes: não é diagonal.`;
  if (t === 'r') return a[0] === b[0] ? `Mesma coluna, ${a[0]}.${passa}` : a[1] === b[1] ? `Mesma fila, ${a[1]}.${passa}` : `Nem a coluna nem a fila são iguais: a torre não chega em um lance.`;
  if (t === 'q') return a[0] === b[0] ? `Mesma coluna, ${a[0]}.${passa}` : a[1] === b[1] ? `Mesma fila, ${a[1]}.${passa}` : c === f ? `${diag} Números iguais: é diagonal.${passa}` : `${diag} Nem linha reta nem diagonal.`;
  if (t === 'n') return cor(a) === cor(b) ? `As duas são ${cor(a)}s. O cavalo sempre troca de cor: não chega em um lance.` : `${diag} ${c + f === 3 && c && f ? 'Dois e um: é salto de cavalo.' : 'O cavalo precisa de dois e um.'}`;
  return `${diag} ${Math.max(c, f) === 1 ? 'Casa vizinha.' : 'O rei anda uma casa por vez.'}`;
}
const saltos = (a, b) => { let f = [a], d = 0; const v = new Set(f); while (!f.includes(b)) { f = [...new Set(f.flatMap(x => alcance('n', 'w', x).todas))].filter(x => !v.has(x)); f.forEach(x => v.add(x)); d++; } return d; };
export function perguntaMental(nivel, pc) {
  const quer = Math.random() < .5;
  for (let k = 0; k < 4000; k++) {
    const t = nivel === 3 ? (pc === 'n' || pc === 'b' ? pc : um(['n', 'n', 'b'])) : nivel === 2 ? (pc && pc !== 'k' ? pc : um('bbrrqn'.split(''))) : pc || um('bbbnnnrqk'.split('')), a = um(CASAS), b = um(CASAS); if (a === b) continue;
    const { c, f } = alinha(a, b), N = NOME[t], art = 'qr'.includes(t) ? 'A' : 'O', o = { [a]: 'w' + t.toUpperCase() };
    if (nivel === 1) {
      const sim = numa(t, a, b); if (sim !== quer) continue; if (sim && 'brq'.includes(t) && Math.max(c, f) < 2) continue;
      if (!sim && (t === 'b' ? cor(a) !== cor(b) ? Math.random() > .35 : Math.abs(c - f) > 3 : t === 'k' ? Math.max(c, f) > 2 : t === 'n' ? c + f > 5 : Math.min(c, f, Math.abs(c - f)) > 2)) continue; // o "não" precisa ser plausível
      return { t, a, b, sim, o, q: `${N[0].toUpperCase() + N.slice(1)} em ${a}. Toma em ${b}?`, voz: `${N} em ${a[0]} ${a[1]}. Toma em ${b[0]} ${b[1]}?`, ex: conta1(t, a, b) };
    }
    if (nivel === 2) {
      if (!numa(t, a, b)) continue; const via = t === 'n' ? [] : caminho(a, b); if (t !== 'n' && via.length < 2) continue; if (t === 'n' && quer === false) continue;
      const no = quer ? um(CASAS.filter(x => x !== a && x !== b && !via.includes(x) && Math.max(alinha(a, x).c, alinha(a, x).f) < 4)) : um(via), n2 = um(CASAS.filter(x => ![a, b, no, ...via].includes(x))), p2 = [no, n2].filter(x => !/[18]/.test(x)); if (p2.length < 2) continue;
      p2.forEach(x => o[x] = 'bP'); const ord = Math.random() < .5 ? p2 : [...p2].reverse();
      return { t, a, b, sim: quer, o, q: `${N[0].toUpperCase() + N.slice(1)} em ${a}. Peões em ${ord[0]} e ${ord[1]}. ${art} ${N} chega a ${b}?`, voz: `${N} em ${a[0]} ${a[1]}. Peões em ${ord.map(x => x[0] + ' ' + x[1]).join(' e ')}. Chega a ${b[0]} ${b[1]}?`, ex: t === 'n' ? `O cavalo pula: peões não atrapalham. ${conta1(t, a, b)}` : quer ? `${conta1(t, a, b)} Nenhum peão está no caminho.` : `É a linha certa, mas o peão de ${no} está no caminho: ${lista(via)}.` };
    }
    const d = t === 'n' ? saltos(a, b) : 0, sim = t === 'n' ? d === 2 : cor(a) === cor(b); if (sim !== quer || (t === 'n' ? d < 2 : numa('b', a, b))) continue;
    const meio = t === 'n' ? alcance('n', 'w', a).todas.filter(x => numa('n', x, b)) : alcance('b', 'w', a).todas.filter(x => numa('b', x, b));
    return { t, a, b, sim, o, meio: sim ? meio[0] : null, q: `${N[0].toUpperCase() + N.slice(1)} em ${a}. Chega a ${b} em dois lances?`, voz: `${N} em ${a[0]} ${a[1]}. Chega a ${b[0]} ${b[1]} em dois lances?`, ex: t === 'b' ? (sim ? `Mesma cor: o bispo chega, por ${lista(meio)}.` : `${a} é ${cor(a)} e ${b} é ${cor(b)}: em nenhum número de lances.`) : sim ? `Chega, por ${lista(meio)}.` : cor(a) !== cor(b) ? `As cores são diferentes. Em dois saltos o cavalo volta à cor de partida: não dá.` : `A cor permite, mas a distância pede ${d} lances.` };
  }
}
export const TIPOS = [['mental', 'Sim ou não, de cabeça'], ['vazio', 'Tabuleiro vazio'], ['caminho', 'Com peças no caminho'], ['ataca', 'Quem ataca a casa'], ['soltas', 'Peças sem defesa']];
const PECAS = [['', 'Todas'], ['b', 'Bispo'], ['n', 'Cavalo'], ['r', 'Torre'], ['q', 'Dama'], ['k', 'Rei']];

// Uma pergunta: { fen, dica, pede, certas, extra (casas que contam a favor na explicação), explica, mostra }
function sozinha(pc) {
  const t = pc || um('bbnnrqqk'.split('')), de = um(CASAS), cor = um(['w', 'b']), p = cor + t.toUpperCase(), a = alcance(t, cor, de);
  return { fen: paraFen({ [de]: p }), de, nomes: `${nome(p)} em ${de}`, pede: `Marque <b>todas as casas</b> que ${nome(p, 1)} de ${de} alcança.`, certas: a.todas, explica: REGRA[t](de) };
}
function comPecas(pc, poucas) {
  for (; ;) {
    const t = pc || um('bbnnrrqq'.split('')), de = um(CASAS), cor = um(['w', 'b']), p = cor + t.toUpperCase(), o = { [de]: p }, v = alcance(t, cor, de).todas, rival = cor === 'w' ? 'b' : 'w', n = poucas ? 3 : 7;
    const põe = c => { if (!o[c]) o[c] = um([cor, rival, rival]) + um('PPPNBR'.split('').filter(x => x !== 'P' || (c[1] !== '1' && c[1] !== '8'))); };
    for (let i = 0; i < n; i++) põe(um(i < 3 ? v : CASAS)); const a = alcance(t, cor, de, o);
    if (a.toma.length < 1 || a.todas.length < 2) continue;
    return { fen: paraFen(o), de, nomes: Object.entries(o).map(([c, x]) => `${nome(x)} em ${c}`).join('; '), pede: `Marque onde ${nome(p, 1)} de ${de} <b>pode ir</b>, incluindo o que ele${'qr'.includes(t) ? 'a' : ''} pode tomar.`.replace('elea', 'ela'), certas: a.todas, explica: `Pode tomar em ${lista(a.toma)}.${a.barra.length ? ` Fica barrad${'qr'.includes(t) ? 'a' : 'o'} por peça da própria cor em ${lista(a.barra)}.` : ''}${t === 'n' ? ' O cavalo pula: só importa a casa de chegada.' : ' A linha acaba na primeira peça: rival, toma e para; própria, para antes.'}` };
  }
}
async function reais() { return (await csv('calculo')).filter(p => { const n = p.fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length; return n > 12 && n < 27; }); }
async function quemAtaca() {
  const l = await reais();
  for (; ;) {
    const g = jogo(um(l).fen), c = um(CASAS.filter(x => '3456'.includes(x[1]))), w = g.attackers(c, 'w'), b = g.attackers(c, 'b'); if (w.length + b.length < 3 || w.length + b.length > 7 || !w.length || !b.length) continue;
    return { fen: g.fen(), foco: c, pede: `Marque <b>todas as peças que atacam ${c}</b>, das duas cores.`, certas: [...w, ...b], explica: `Brancas: ${w.length} (${lista(w)}). Pretas: ${b.length} (${lista(b)}). ${w.length === b.length ? 'Empate: quem começa a trocar decide.' : `${w.length > b.length ? 'As brancas' : 'As pretas'} têm maioria nessa casa.`} Conte também quem está atrás, na mesma linha.` };
  }
}
async function semDefesa() {
  const l = await reais();
  for (; ;) {
    const g = jogo(um(l).fen), cor = um(['w', 'b']), o = daFen(g), s = Object.keys(o).filter(c => o[c][0] === cor && !'KP'.includes(o[c][1]) && !g.attackers(c, cor).length); if (!s.length || s.length > 4) continue;
    const alvo = s.filter(c => g.attackers(c, cor === 'w' ? 'b' : 'w').length);
    return { fen: g.fen(), lado: cor === 'w' ? 'b' : 'w', pede: `Marque as <b>peças ${cor === 'w' ? 'brancas' : 'pretas'} sem defesa</b>. Peões e rei não contam.`, certas: s, explica: `${s.map(c => `${NOME[o[c][1].toLowerCase()]} de ${c}`).join(', ').replace(/^./, x => x.toUpperCase())}. ${alvo.length ? `Já atacada: ${lista(alvo)}.` : 'Nenhuma está atacada ainda.'} Peça solta é o alvo natural de garfos e ataques duplos.` };
  }
}
const cria = (tipo, pc, vendo) => ({ vazio: () => sozinha(pc), caminho: () => comPecas(pc, !vendo), ataca: quemAtaca, soltas: semDefesa }[tipo]());

export function abreAlcance(tela, aoFim, direto, fixo) {
  const { tab, painel } = tela, vez = tela.vez(), pf = { tipo: 'mental', nivel: '1', pc: '', ver: 'sim', ...(S.prefs.alcance?.v || {}) }, guarda = () => { S.prefs.alcance = { v: pf, t: Date.now() }; salva('prefs'); };
  if (fixo) pf.tipo = fixo; else if (pf.tipo === 'mental') pf.tipo = 'vazio'; const tiposV = TIPOS.filter(t => t[0] !== 'mental'), men = pf.tipo === 'mental';
  tab.aoJogar = null;
  const grupo = (k, tit, itens) => `<h3>${tit}</h3><div class="chips" role="group">${itens.map(([v, t]) => `<button data-op="${k}" data-v="${v}" aria-pressed="${pf[k] === v}">${t}</button>`).join('')}</div>`;
  const menu = () => {
    if (men) return menuMental();
    const ex = alcance('b', 'w', 'a1'); tab.aoMarcar = null; tab.mostra(paraFen({ a1: 'wB' }), { modo: 'normal', lado: 'w', marcas: Object.fromEntries(ex.todas.map(c => [c, 'bom'])), seco: true });
    const pecas = pf.tipo === 'vazio' || pf.tipo === 'caminho', rec = S.prefs['rec:alcance:' + pf.tipo]?.v;
    painel.innerHTML = `<header><p class="sub">Às cegas</p><h2>Alcance no tabuleiro</h2></header><p>Toque nas casas certas e confira. São ${N} por rodada${rec ? `; seu recorde aqui é ${rec}` : ''}.</p><div class="acoes"><button class="pri" id="ai">Começar</button><button id="as">Voltar</button></div>${grupo('tipo', 'O que treinar', tiposV)}${pecas ? grupo('pc', 'Peça', PECAS) + grupo('ver', 'Ajuda', [['sim', 'Vendo as peças'], ['nao', 'Só o texto']]) : ''}<p class="mini">Ordem sugerida: tabuleiro vazio, peças no caminho, os dois sem ver as peças e, por fim, posições de partidas reais.</p>`;
    painel.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { pf[b.dataset.op] = b.dataset.v; guarda(); menu(); });
    $('#ai', painel).onclick = () => rodada(); $('#as', painel).onclick = () => aoFim(false);
  };
  const NIV = [['1', 'Uma peça'], ['2', 'Peões no caminho'], ['3', 'Em dois lances']], NM = 12;
  const menuMental = () => {
    tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' }); const rec = S.prefs['rec:mental:' + pf.nivel]?.v;
    painel.innerHTML = `<header><p class="sub">Às cegas</p><h2>Sim ou não, de cabeça</h2></header><p>“Bispo em d2. Toma em f7?” Você responde só pelas coordenadas, sem ver o tabuleiro. São ${NM} perguntas${rec ? `; seu recorde neste nível é ${rec}` : ''}.</p><div class="acoes"><button class="pri" id="ai">Começar</button><button id="as">Voltar</button></div>${grupo('nivel', 'Nível', NIV)}${grupo('pc', 'Peça', pf.nivel === '3' ? [['', 'As duas'], ['b', 'Bispo'], ['n', 'Cavalo']] : pf.nivel === '2' ? PECAS.slice(0, 5) : PECAS)}${temVoz ? `<h3>Voz</h3><div class="chips"><button id="vz" aria-pressed="${!!S.prefs.voz?.v}">Ler em voz alta</button></div>` : ''}
      <div class="ideia"><b>A conta, sem imagem:</b><br>1. Cor: some coluna (a=1 até h=8) e fila. Soma par é casa escura; ímpar, clara.<br>2. Bispo: cores diferentes, nunca. Cores iguais, compare quantas colunas e quantas filas: números iguais, é diagonal.<br>3. Cavalo: precisa trocar de cor e andar dois e um.<br>4. Torre: mesma letra ou mesmo número.</div>`;
    painel.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { pf[b.dataset.op] = b.dataset.v; if (b.dataset.op === 'nivel') pf.pc = ''; guarda(); menu(); });
    const v = $('#vz', painel); if (v) v.onclick = () => { S.prefs.voz = { v: !S.prefs.voz?.v, t: Date.now() }; salva('prefs'); menu(); fala('Voz ligada'); };
    $('#ai', painel).onclick = () => mental(); $('#as', painel).onclick = () => aoFim(false);
  };
  const mental = () => {
    let i = 0, ok = 0, soma = 0, n = 0; const err = {};
    const prox = () => {
      if (!tela.vale(vez)) return; if (i >= NM) return fim(); const q = perguntaMental(+pf.nivel, pf.pc), t0 = Date.now(), eu = ++n; let foi = false; tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' }); fala(q.voz);
      painel.innerHTML = `<header><p class="sub">Sim ou não · ${i + 1} de ${NM}</p><p class="pergunta">${esc(q.q)}</p></header><div class="acoes largas"><button data-r="1">Sim</button><button data-r="0">Não</button></div>`;
      painel.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
        if (foi) return; foi = true; const certo = (b.dataset.r === '1') === q.sim; soma += Date.now() - t0; if (certo) ok++; else err[q.t] = (err[q.t] || 0) + 1; conta(certo); i++;
        if (!certo) tab.mostra(paraFen(q.o), { modo: 'normal', lado: 'w', seco: true, marcas: { [q.b]: q.sim ? 'bom' : 'ruim' }, setas: q.sim ? (q.meio ? [[q.a, q.meio, 'ok'], [q.meio, q.b, 'ok']] : [[q.a, q.b, 'ok']]) : [] });
        painel.innerHTML = `<header><p class="sub">Sim ou não · ${i} de ${NM}</p><p class="pergunta">${esc(q.q)}</p></header><div class="msg ${certo ? 'bom' : 'mau'}" role="status">${certo ? 'Certo' : 'Errado: a resposta é'}${certo ? ': ' : ' '}${q.sim ? 'sim' : 'não'}.</div><div class="bloco"><p class="licao">${esc(q.ex)}</p></div><div class="acoes"><button class="pri" id="mp">${i < NM ? 'Próxima' : 'Ver resultado'}</button></div>`;
        $('#mp', painel).onclick = prox; if (certo) { await espera(1700); if (n === eu && $('#mp', painel) && i < NM) prox(); }
      });
    };
    const fim = () => {
      marca('cegas'); const k = 'rec:mental:' + pf.nivel, nv = ok > (S.prefs[k]?.v || 0); if (nv) { S.prefs[k] = { v: ok, t: Date.now() }; salva('prefs'); } const s = soma / 1000 / NM, pior = Object.entries(err).sort((a, b) => b[1] - a[1])[0], sobe = ok >= NM - 1 && pf.nivel < 3; tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' });
      painel.innerHTML = `<header><p class="sub">Sim ou não, de cabeça</p><h2>${ok} de ${NM}</h2></header><div class="msg ${ok >= NM - 1 ? 'bom' : ''}">${nv ? 'Novo recorde. ' : ''}${s.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s por resposta. ${ok >= NM - 1 ? (s > 6 ? 'Certeiro. Agora baixe para 6 s.' : 'Rápido e certo.') : pior ? `Mais erros com ${NOME[pior[0]]}: treine só essa peça.` : ''}</div><div class="acoes"><button class="pri" id="mf">Continuar</button>${sobe ? '<button id="ms">Subir de nível</button>' : pior ? `<button id="mx">Só ${NOME[pior[0]]}</button>` : ''}<button id="md">De novo</button></div>`;
      const c = (x, f) => { const b = $(x, painel); if (b) b.onclick = f; }; c('#mf', () => aoFim(true)); c('#md', mental); c('#ms', () => { pf.nivel = String(+pf.nivel + 1); pf.pc = ''; guarda(); mental(); }); c('#mx', () => { pf.pc = pior[0]; guarda(); mental(); }); if (sobe && direto) { pf.nivel = String(+pf.nivel + 1); pf.pc = ''; guarda(); }
    };
    prox();
  };
  const rodada = () => {
    let i = 0, ok = 0; const t0 = Date.now(), vendo = pf.ver === 'sim' || pf.tipo === 'ataca' || pf.tipo === 'soltas';
    const prox = async () => {
      if (i >= N) return fecha(); const q = await cria(pf.tipo, pf.pc, vendo); if (!tela.vale(vez)) return; const sel = new Set(); let fim = false;
      const pinta = () => tab.mostra(vendo ? q.fen : VAZIO, { modo: 'normal', lado: q.lado || 'w', seco: true, marcas: { ...(q.foco ? { [q.foco]: 'alvo' } : {}), ...(!vendo && q.de ? { [q.de]: 'alvo' } : {}), ...Object.fromEntries([...sel].map(c => [c, 'marc'])) } });
      const des = (msg = '', cls = '') => {
        painel.innerHTML = `<header><p class="sub">${TIPOS.find(t => t[0] === pf.tipo)[1]} · ${i + 1} de ${N}</p><p class="pede">${q.pede}</p></header>${!vendo && !fim ? `<p class="lances">${esc(q.nomes[0].toUpperCase() + q.nomes.slice(1))}.</p>` : ''}<div class="msg ${cls}" role="status">${msg}</div>${fim ? `<div class="bloco"><p class="licao">${esc(q.explica)}</p></div>` : ''}<div class="acoes"><button class="pri" id="ac">${fim ? (i + 1 < N ? 'Próxima' : 'Ver resultado') : `Conferir${sel.size ? ` ${sel.size}` : ''}`}</button>${fim ? '' : '<button id="al">Limpar</button>'}</div>`;
        $('#ac', painel).onclick = () => { if (fim) { i++; return prox(); } confere(); }; const l = $('#al', painel); if (l) l.onclick = () => { sel.clear(); pinta(); des(); };
      };
      const confere = () => {
        if (!sel.size) return des('Marque ao menos uma casa.', 'mau'); fim = true; tab.aoMarcar = null; const falta = q.certas.filter(c => !sel.has(c)), sobra = [...sel].filter(c => !q.certas.includes(c)), certo = !falta.length && !sobra.length; if (certo) ok++; conta(certo);
        tab.mostra(q.fen, { modo: 'normal', seco: true, marcas: { ...Object.fromEntries(q.certas.map(c => [c, sel.has(c) ? 'bom' : 'falta'])), ...Object.fromEntries(sobra.map(c => [c, 'ruim'])) } });
        des(certo ? 'Certo, todas.' : `${falta.length ? `Faltou ${lista(falta)}.` : ''} ${sobra.length ? `A mais: ${lista(sobra)}.` : ''}`, certo ? 'bom' : 'mau');
      };
      tab.aoMarcar = c => { if (fim || c === q.de || c === q.foco) return; sel.has(c) ? sel.delete(c) : sel.add(c); pinta(); const b = $('#ac', painel); b.textContent = `Conferir${sel.size ? ` ${sel.size}` : ''}`; const m = $('.msg', painel); m.textContent = ''; m.className = 'msg'; };
      pinta(); des();
    };
    const fecha = () => {
      marca('cegas'); tab.aoMarcar = null; const k = 'rec:alcance:' + pf.tipo, nv = ok > (S.prefs[k]?.v || 0); if (nv) { S.prefs[k] = { v: ok, t: Date.now() }; salva('prefs'); }
      const s = Math.round((Date.now() - t0) / 1000 / N), k2 = tiposV.findIndex(t => t[0] === pf.tipo), sobe = ok >= 7 ? (vendo && k2 < 2 ? { ver: 'nao', t: 'Repetir sem ver as peças' } : tiposV[k2 + 1] ? { tipo: tiposV[k2 + 1][0], ver: 'sim', t: `Subir: ${tiposV[k2 + 1][1].toLowerCase()}` } : null) : null;
      painel.innerHTML = `<header><p class="sub">Alcance das peças</p><h2>${ok} de ${N}</h2></header><div class="msg ${ok >= 7 ? 'bom' : ''}">${nv ? 'Novo recorde. ' : ''}${s} s por pergunta. ${ok >= 7 ? (s > 15 ? 'Certeiro; agora busque velocidade.' : 'Automático. Pode subir.') : 'Fique neste degrau até fazer 7 de 8.'}</div><div class="acoes"><button class="pri" id="af">Continuar</button>${sobe ? `<button id="ab">${sobe.t}</button>` : ''}<button id="ad">De novo</button></div>`;
      $('#af', painel).onclick = () => aoFim(true); $('#ad', painel).onclick = () => rodada(); if (sobe) $('#ab', painel).onclick = () => { const { t, ...m } = sobe; Object.assign(pf, m); guarda(); rodada(); };
      if (sobe && direto) { const { t, ...m } = sobe; Object.assign(pf, m); guarda(); } // na sessão, a próxima vez já vem um degrau acima
    };
    prox().catch(() => { painel.innerHTML = '<div class="msg mau">Não carregou. Verifique a conexão.</div><div class="acoes"><button class="pri" id="ae">Tentar de novo</button></div>'; $('#ae', painel).onclick = () => rodada(); });
  };
  if (direto && men) pf.pc = ''; direto ? (men ? mental() : rodada()) : menu();
}
