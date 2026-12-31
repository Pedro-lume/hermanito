// Às cegas: do tabuleiro mental (cores, rotas) à partida inteira sem ver as peças.
import { $, esc, fig, jogo, uci, joga, legais, completaLance, csv, motor, S, salva, marca, nota, pontua, placarNota, agenda, espera, aoTopo, fala, temVoz, sanFalado, COLS, CASAS, NOME, Chess, pensaRival } from './nucleo.js';
import { analisar } from './analise.js';
import { abreAlcance } from './alcance.js';
import { escolhe, lancesMeus, achar } from './problemas.js';

const sorteia = l => l[Math.random() * l.length | 0]; const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1';
const corDe = c => (COLS.indexOf(c[0]) + 1 + +c[1]) % 2 === 0 ? 'escura' : 'clara';
// A trilha até a partida inteira sem ver. feito: quando o degrau está firme; o próximo é o primeiro que falta.
export const NIVEIS = [
  { id: 'casas', nome: 'Cor das casas', txt: 'Um minuto dizendo se a casa é clara ou escura.', meta: '30 pontos', feito: () => (S.cegas.casas?.v || 0) >= 30 },
  { id: 'mental', nome: 'Sim ou não, de cabeça', txt: 'Bispo em d2. Toma em f7? Só coordenadas, sem tabuleiro.', meta: '11 de 12 nos três níveis', feito: () => [1, 2, 3].every(n => (S.prefs['rec:mental:' + n]?.v || 0) >= 11) },
  { id: 'rotas', nome: 'Rotas do cavalo', txt: 'O menor caminho entre duas casas.', meta: '5 de 6', feito: () => (S.cegas.rotas?.v || 0) >= 5 },
  { id: 'segue', nome: 'Acompanhar lances', txt: 'De 2 a 24 lances. Diga onde ficou cada peça.', meta: '12 lances sem erro', feito: () => (S.cegas.segue?.v || 0) >= 12 },
  { id: 'tatica', nome: 'Tática às cegas', txt: 'A posição vem em texto. Ache o lance sem ver.', meta: 'nota 1400', feito: () => (S.notas.cegas?.r || 0) >= 1400 && S.notas.cegas.n >= 10 },
  { id: 'partida', nome: 'Partida às cegas', txt: 'Contra o motor, com as peças escondidas.', meta: 'uma partida até o fim', feito: () => !!S.cegas.feitas?.v }];
export const proxCegas = () => (NIVEIS.find(n => !n.feito()) || NIVEIS[3]).id;
const maiuscula = s => s[0].toUpperCase() + s.slice(1);
const teclado = (cor, pc) => `<div class="tec" role="group" aria-label="${cor ? 'Teclado de peças e casas' : 'Teclado de casas'}">${cor ? `<div class="pcs">${[...'KQRBNP'].map(p => `<button data-pc="${p.toLowerCase()}" aria-pressed="${pc === p.toLowerCase()}" aria-label="${maiuscula(NOME[p.toLowerCase()])}"><svg aria-hidden="true"><use href="#p-${cor}${p}"/></svg></button>`).join('')}</div>` : ''}<div>${[...COLS].map(c => `<button data-t="${c}">${c}</button>`).join('')}</div><div>${[...'12345678'].map(c => `<button data-t="${c}">${c}</button>`).join('')}</div></div>`;
// Liga o teclado: junta coluna + fila e entrega a casa pronta.
function ligaTec(el, aoCasa, aoParcial) { let a = ''; el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = b.dataset.t; if (/[a-h]/.test(t)) a = t; else if (a) { const c = a + t; a = ''; return aoCasa(c); } el.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x.dataset.t === a)); aoParcial?.(a); }); }
const salvaRec = (k, v) => { const x = S.cegas[k]?.v || 0; if (v > x) { S.cegas[k] = { v, t: Date.now() }; salva('cegas'); } return v > x; };

/* 1. cor das casas */
function casas(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(); tab.aoJogar = null; tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' }); let n = 0, e = 0, c = sorteia(CASAS); const t0 = Date.now(), DUR = 60;
  painel.innerHTML = `<header><p class="sub">Às cegas · recorde ${S.cegas.casas?.v || 0}</p><p class="grande" id="cg">${c}</p></header><div class="acoes largas"><button data-r="clara">Clara</button><button data-r="escura">Escura</button></div><p class="placar"><b id="cn">0</b> certas <b id="ce">0</b> erros <b id="ct">60</b> s</p><div class="msg" id="cm"></div>`;
  const rel = setInterval(() => {
    if (!tela.vale(vez)) return clearInterval(rel); const r = Math.ceil(DUR - (Date.now() - t0) / 1000); $('#ct', painel).textContent = Math.max(0, r); if (r > 0) return;
    clearInterval(rel); const s = Math.max(0, n - e), rec = salvaRec('casas', s); marca('cegas'); painel.innerHTML = `<header><p class="sub">Cor das casas</p><h2>${s} pontos</h2></header><div class="msg ${rec ? 'bom' : ''}">${n} certas, ${e} erros. ${rec ? 'Novo recorde.' : ''} ${s >= 40 ? 'Está automático.' : s >= 30 ? 'Degrau firme. Acima de 40 fica automático.' : 'A meta é 30 pontos em um minuto.'}</div><div class="acoes"><button class="pri" id="cd">De novo</button><button id="cf">Continuar</button><button id="cq">Sem relógio</button></div>`; $('#cd', painel).onclick = () => casas(tela, aoFim); $('#cq', painel).onclick = () => casasCalmo(tela, aoFim); $('#cf', painel).onclick = () => aoFim(true);
  }, 200);
  painel.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const ok = corDe(c) === b.dataset.r; ok ? n++ : e++; $('#cn', painel).textContent = n; $('#ce', painel).textContent = e; const m = $('#cm', painel); m.className = 'msg ' + (ok ? '' : 'mau'); m.textContent = ok ? '' : porque(c); let x; do x = sorteia(CASAS); while (x === c); c = x; $('#cg', painel).textContent = c; });
}
// A conta por trás da cor: coluna e fila, ímpar ou par.
const porque = c => { const n = COLS.indexOf(c[0]) + 1, p = x => x % 2 ? 'ímpar' : 'par', ig = n % 2 === +c[1] % 2; return `${c} é ${corDe(c)}: ${c[0]} é ${n}, ${p(n)}, e ${c[1]} é ${p(+c[1])}. ${ig ? 'Iguais, escura.' : 'Diferentes, clara.'}`; };
export function casasCalmo(tela, aoFim) {
  const { tab, painel } = tela; tela.vez(); tab.aoJogar = null; let i = 0, ok = 0; const N = 12;
  const nova = () => {
    if (i >= N) { marca('cegas'); painel.innerHTML = `<header><p class="sub">Cor das casas, sem relógio</p><h2>${ok} de ${N}</h2></header><div class="msg ${ok >= 11 ? 'bom' : ''}">${ok >= 11 ? 'A conta está firme. Agora contra o relógio.' : 'Faça mais uma rodada, dizendo a conta em voz alta.'}</div><div class="acoes"><button class="pri" id="cr">${ok >= 11 ? 'Contra o relógio' : 'Mais uma rodada'}</button><button id="cf">Continuar</button></div>`; $('#cr', painel).onclick = () => ok >= 11 ? casas(tela, aoFim) : casasCalmo(tela, aoFim); $('#cf', painel).onclick = () => aoFim(true); return; }
    const c = sorteia(CASAS); tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' }); let foi = false;
    painel.innerHTML = `<header><p class="sub">Cor das casas, sem relógio · ${i + 1} de ${N}</p><p class="grande">${c}</p></header><div class="acoes largas"><button data-r="clara">Clara</button><button data-r="escura">Escura</button></div><div class="msg" id="cm" role="status"></div><div class="acoes"><button class="pri" id="cp" hidden>${i + 1 < N ? 'Próxima' : 'Ver resultado'}</button></div>`;
    painel.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (foi) return; foi = true; i++; const certo = b.dataset.r === corDe(c); if (certo) ok++; const m = $('#cm', painel); m.className = 'msg ' + (certo ? 'bom' : 'mau'); m.textContent = `${certo ? 'Certo. ' : ''}${porque(c)}`; tab.mostra(VAZIO, { modo: 'normal', lado: 'w', marcas: { [c]: 'foco' } }); painel.querySelectorAll('[data-r]').forEach(x => x.disabled = true); $('#cp', painel).hidden = false; });
    $('#cp', painel).onclick = nova;
  };
  nova();
}
/* 2. rotas do cavalo */
const vizinhos = c => { const x = COLS.indexOf(c[0]), y = +c[1]; return [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && a < 8 && b > 0 && b < 9).map(([a, b]) => COLS[a] + b); };
export function distancia(a, b) { let f = [a], d = 0; const v = new Set(f); while (!f.includes(b)) { f = [...new Set(f.flatMap(vizinhos))].filter(x => !v.has(x)); f.forEach(x => v.add(x)); d++; } return d; }
function rotas(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(); tab.aoJogar = null; tab.mostra(VAZIO, { modo: 'oculto', lado: 'w' }); let feitos = 0, certos = 0;
  const novo = () => {
    let a, b, d; do { a = sorteia(CASAS); b = sorteia(CASAS); d = a === b ? 0 : distancia(a, b); } while (d < 2 || d > (certos > 5 ? 5 : 3)); const rota = [a]; let fim = false;
    const des = (msg = '', cls = '') => {
      painel.innerHTML = `<header><p class="sub">Rotas do cavalo · ${feitos + 1} de 6</p><p class="pede"><b>Cavalo de ${a} até ${b}</b> no menor número de lances: ${d}.</p></header><p class="rota">${rota.join(' → ')}${fim ? '' : ' → …'}</p><div class="msg ${cls}" role="status">${msg}</div>${fim ? '' : teclado()}<div class="acoes">${fim ? '<button class="pri" id="rp">Próxima</button>' : '<button id="ra">Apagar</button><button id="rm">Mostrar</button>'}</div>`;
      const c = (i, f) => { const x = $('#' + i, painel); if (x) x.onclick = f; };
      c('ra', () => { if (rota.length > 1) rota.pop(); des(); }); c('rm', () => { const r = [a]; while (r.at(-1) !== b) r.push(vizinhos(r.at(-1)).find(x => distancia(x, b) === d - r.length)); fecha(false, `Uma rota: ${r.join(' → ')}.`, r); });
      c('rp', () => { if (feitos >= 6) { marca('cegas'); salvaRec('rotas', certos); painel.innerHTML = `<header><p class="sub">Rotas do cavalo</p><h2>${certos} de 6</h2></header><div class="acoes"><button class="pri" id="rf">Continuar</button><button id="rd">De novo</button></div>`; $('#rf', painel).onclick = () => aoFim(true); $('#rd', painel).onclick = () => rotas(tela, aoFim); return; } tab.mostra(VAZIO, { modo: 'oculto' }); novo(); });
      ligaTec(painel, x => { if (!vizinhos(rota.at(-1)).includes(x)) return des(`De ${rota.at(-1)} o cavalo não vai a ${x}.`, 'mau'); rota.push(x); if (x === b) return fecha(rota.length - 1 === d, rota.length - 1 === d ? 'Certo, no menor caminho.' : `Chegou em ${rota.length - 1}; dá em ${d}.`, rota); if (rota.length > d) return fecha(false, `Já gastou ${d} lances. Compare no tabuleiro.`, rota); des(); });
    };
    const fecha = (ok, msg, r) => { fim = true; feitos++; if (ok) certos++; tab.mostra(VAZIO, { modo: 'normal', setas: r.slice(1).map((x, i) => [r[i], x, ok ? 'ok' : '']), marcas: { [a]: 'bom', [b]: 'bom' } }); des(msg, ok ? 'bom' : 'mau'); };
    des();
  };
  novo();
}
/* 3. acompanhar lances: você escolhe quantos lances e quanta ajuda; no automático, sobe de um em um */
const AJUDAS = [['setas', 'Seta de cada lance'], ['vazio', 'Tabuleiro vazio'], ['nada', 'Sem tabuleiro']], TAM = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20];
export const nivelSegue = () => Math.min(24, Math.max(2, S.cegas.segue?.nivel || 2));
function segue(tela, aoFim, _p, direto) {
  if (direto) return acompanha(tela, aoFim);
  const { tab, painel } = tela; tela.vez(); tab.aoJogar = null;
  const pf = { n: 'auto', ajuda: 'setas', ...(S.prefs.segue?.v || {}) }, op = (k, v, t) => `<button data-op="${k}" data-v="${v}" aria-pressed="${String(pf[k]) === String(v)}">${t}</button>`;
  tab.mostra(pf.ajuda === 'nada' ? VAZIO : new Chess().fen(), { modo: pf.ajuda === 'nada' ? 'oculto' : 'normal', lado: 'w', seco: true });
  painel.innerHTML = `<header><p class="sub">Às cegas</p><h2>Acompanhar lances</h2></header><p>Você lê os lances um a um, guarda a posição na cabeça e responde onde ficou cada peça.</p><div class="acoes"><button class="pri" id="sa">Começar com ${pf.n === 'auto' ? nivelSegue() : pf.n} lances</button><button id="sv">Voltar</button></div><h3>Quantos lances</h3><div class="chips" role="group">${op('n', 'auto', `Automático (${nivelSegue()})`)}${TAM.map(n => op('n', n, n)).join('')}</div><h3>Ajuda</h3><div class="chips" role="group">${AJUDAS.map(([v, t]) => op('ajuda', v, t)).join('')}${temVoz ? `<button id="vz" aria-pressed="${!!S.prefs.voz?.v}">Ler em voz alta</button>` : ''}</div><p class="mini">Cada jogada conta como um lance: 4 lances são dois das brancas e dois das pretas. No automático, acertar tudo sobe um lance; errar duas ou mais desce um. Comece com a seta e tire a ajuda quando 6 lances ficarem fáceis.</p>`;
  painel.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { pf[b.dataset.op] = b.dataset.op === 'n' && b.dataset.v !== 'auto' ? +b.dataset.v : b.dataset.v; S.prefs.segue = { v: pf, t: Date.now() }; salva('prefs'); segue(tela, aoFim); });
  const vz = $('#vz', painel); if (vz) vz.onclick = () => { S.prefs.voz = { v: !S.prefs.voz?.v, t: Date.now() }; salva('prefs'); segue(tela, aoFim); fala('Voz ligada'); };
  $('#sa', painel).onclick = () => { aoTopo(); acompanha(tela, aoFim); }; $('#sv', painel).onclick = () => aoFim(false);
}
async function acompanha(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(); tab.aoJogar = null; const pf = { n: 'auto', ajuda: 'setas', ...(S.prefs.segue?.v || {}) }, auto = pf.n === 'auto', nv = auto ? nivelSegue() : pf.n;
  const todas = await csv('aberturas'); if (!tela.vale(vez)) return; const c = todas.filter(a => a.lances.split(' ').length >= nv), ab = sorteia(c.length ? c : todas), g = new Chess(), us = ab.lances.split(' ').slice(0, nv), sans = []; let k = 0; tab.mostra(g.fen(), { modo: 'normal', lado: 'w' });
  const num = j => `${j / 2 + .5 | 0}${j % 2 ? '.' : '...'}`; // j = 1 é o primeiro lance das brancas
  const passo = () => {
    painel.innerHTML = `<header><p class="sub">Acompanhar · ${us.length} lances</p>${k ? '' : '<p class="pede">Olhe a posição inicial. As peças somem no primeiro lance.</p>'}</header><p class="grande junto">${k ? `${num(k)} ${fig(esc(sans[k - 1]))}` : 'Pronto?'}</p><div class="trilha" aria-hidden="true">${us.map((_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</div><div class="acoes"><button class="pri" id="sg">${k < us.length ? (k ? 'Próximo lance' : 'Começar') : 'Responder'}</button>${k ? `<button id="sr"${k > 1 ? '' : ' disabled'}>Voltar um</button>` : ''}</div>`;
    $('#sg', painel).onclick = () => { if (k >= us.length) return perguntas(); sans[k] = joga(g, us[k]).san; k++; veLance(); passo(); fala(sanFalado(sans[k - 1])); };
    const r = $('#sr', painel); if (r) r.onclick = () => { g.undo(); k--; sans.length = k; veLance(); passo(); };
  };
  const veLance = () => { const m = us[k - 1]; tab.mostra(VAZIO, { modo: pf.ajuda === 'nada' ? 'oculto' : 'vazio', lado: 'w', setas: pf.ajuda === 'setas' ? [[m.slice(0, 2), m.slice(2, 4), k % 2 ? 'ok' : 'mal']] : [] }); };
  const perguntas = () => {
    const pcs = CASAS.map(c => ({ c, p: g.get(c) })).filter(x => x.p), moveu = [...new Set(g.history({ verbose: true }).map(m => m.to))].filter(c => g.get(c)); const conta = p => pcs.filter(x => x.p.type === p.type && x.p.color === p.color).length;
    const unicas = pcs.filter(x => conta(x.p) === 1 && 'kq'.includes(x.p.type)); const saiu = [...new Set(g.history({ verbose: true }).map(m => m.from))].filter(c => !g.get(c)), m1 = sorteia(moveu), outras = [...moveu.filter(c => c !== m1), ...saiu], moveram = unicas.filter(x => moveu.includes(x.c)); /* pergunta também a casa que ficou vazia */ const pg = [{ t: 'peca', c: m1 }, { t: 'peca', c: sorteia(outras.length ? outras : CASAS.filter(c => !g.get(c))) }, unicas.length ? { t: 'onde', ...sorteia(moveram.length ? moveram : unicas) } : { t: 'peca', c: sorteia(moveu) }].slice(0, nv < 3 ? 2 : 3); let i = 0, ok = 0, marcas = {}; const res = [];
    const nomeP = p => p ? `${NOME[p.type]} ${p.color === 'w' ? (['q', 'r'].includes(p.type) ? 'branca' : 'branco') : (['q', 'r'].includes(p.type) ? 'preta' : 'preto')}` : 'casa vazia';
    const mostra = () => {
      if (i >= pg.length) {
        marca('cegas'); const tudo = ok === pg.length, nn = auto ? Math.min(24, Math.max(2, nv + (tudo ? 1 : pg.length - ok > 1 ? -1 : 0))) : nivelSegue(); S.cegas.segue = { nivel: nn, v: Math.max(S.cegas.segue?.v || 0, tudo ? nv : 0), t: Date.now() }; salva('cegas'); const h = g.history({ verbose: true }).at(-1); tab.mostra(g.fen(), { modo: 'normal', ult: [h.from, h.to], marcas, seco: true });
        painel.innerHTML = `<header><p class="sub">${esc(ab.eco)}</p><h2>${ok} de ${pg.length}</h2></header><p>${esc(ab.nome)}</p><p class="lances">${sans.map((s, j) => (j % 2 ? '' : `<b>${j / 2 + 1}.</b> `) + fig(esc(s))).join(' ')}</p><div class="msg ${tudo ? 'bom' : ''}">${res.join('<br>')}${auto ? `<br>Próxima sequência: ${nn} lances.` : ''}${tudo && nv >= 6 && pf.ajuda !== 'nada' ? '<br>Está fácil: tire uma ajuda na próxima.' : ''}</div><div class="acoes"><button class="pri" id="sf">Continuar</button><button id="sd">Outra</button><button id="so">Ajustar</button></div>`; $('#sf', painel).onclick = () => aoFim(true); $('#sd', painel).onclick = () => { aoTopo(); acompanha(tela, aoFim); }; $('#so', painel).onclick = () => segue(tela, aoFim); return;
      }
      const q = pg[i], t0 = Date.now(), topo = `<header><p class="sub">Pergunta ${i + 1} de ${pg.length}</p>`;
      if (q.t === 'peca') {
        painel.innerHTML = `${topo}<p class="pede"><b>O que há em ${q.c}?</b></p></header><div class="esc">${['w', 'b'].map(k => `<div>${[...'KQRBNP'].map(p => `<button data-p="${k}${p}" aria-label="${nomeP({ type: p.toLowerCase(), color: k })}"><svg><use href="#p-${k}${p}"/></svg></button>`).join('')}</div>`).join('')}<button data-p="" class="vz">Vazia</button></div>`;
        painel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (Date.now() - t0 < 400) return; /* toque duplo não responde a pergunta seguinte */ const p = g.get(q.c), v = p ? p.color + p.type.toUpperCase() : ''; const y = v === b.dataset.p; if (y) ok++; res.push(`${y ? 'Certo' : 'Errado'}: em ${q.c}, ${nomeP(p)}${y ? '' : `; você marcou ${b.getAttribute('aria-label') || 'casa vazia'}`}.`); i++; mostra(); });
      } else { painel.innerHTML = `${topo}<p class="pede"><b>Em que casa está ${'q' === q.p.type ? 'a' : 'o'} ${nomeP(q.p)}?</b></p></header><p class="grande alvo"><svg aria-hidden="true"><use href="#p-${q.p.color}${q.p.type.toUpperCase()}"/></svg><span id="sq" role="status">…</span></p>${teclado()}<div class="acoes"><button class="pri" id="sc" hidden>Confirmar</button></div>`;
        // Coluna e fila em qualquer ordem, corrigíveis; só vale depois de confirmar.
        let col = '', lin = ''; const teclas = painel.querySelectorAll('[data-t]'), sc = $('#sc', painel);
        sc.onclick = () => { const x = col + lin, y = x === q.c; if (!y) marcas = { [q.c]: 'bom', [x]: 'ruim' }; if (y) ok++; res.push(`${y ? 'Certo' : 'Errado'}: ${nomeP(q.p)} em ${q.c}${y ? '' : `; você marcou ${x}`}.`); i++; mostra(); };
        teclas.forEach(b => b.onclick = () => { const t = b.dataset.t; if (/[a-h]/.test(t)) col = t; else lin = t; teclas.forEach(x => x.setAttribute('aria-pressed', x.dataset.t === col || x.dataset.t === lin)); $('#sq', painel).textContent = (col || '…') + (lin || '…'); sc.hidden = !col || !lin; sc.textContent = `Confirmar ${nomeP(q.p)} em ${col + lin}`; });
      }
    };
    mostra();
  };
  passo();
}
/* 4. tática às cegas */
const emTexto = g => ['w', 'b'].map(k => { const l = [...'kqrbnp'].flatMap(t => CASAS.filter(c => { const p = g.get(c); return p && p.color === k && p.type === t; }).sort().map(c => (t === 'p' ? '' : t.toUpperCase()) + c)); return `<p><b>${k === 'w' ? 'Brancas' : 'Pretas'}:</b> ${l.map(fig).join(', ')}</p>`; }).join('');
async function tatica(tela, aoFim, pronto) {
  const { tab, painel } = tela, vez = tela.vez(), p = pronto || await escolhe('cegas'); if (!tela.vale(vez)) return; const seq = p.lances.split(' '), g = jogo(p.fen); joga(g, seq[0]); const ini = g.fen(), lado = g.turn(); let i = 1, limpo = true, espiou = 0, de = '', pc = '', dest = '', vendo = false, fim = false; const sans = []; tab.aoJogar = null; tab.mostra(VAZIO, { modo: 'vazio', lado });
  // O tabuleiro fica vazio, com as coordenadas; um toque nele mostra as peças por 3 s.
  const espia = async () => { if (vendo || fim || !tela.vale(vez)) return; vendo = true; espiou++; tab.mostra(g.fen(), { modo: 'normal', seco: true }); await espera(3000); vendo = false; if (tela.vale(vez) && !fim) tab.mostra(VAZIO, { modo: 'vazio' }); };
  tab.cs.onclick = espia;
  // O lance em construção: "Cavalo e…" ou "g8 → e…"
  const parc = (a = '') => { const n = pc && maiuscula(NOME[pc]); return dest ? `${n} de ${a}… → ${dest}` : pc ? `${n} ${a}…` : de ? `${de} → ${a}…` : a ? a + '…' : ''; };
  const des = (msg = '', cls = '') => {
    painel.innerHTML = `<header><p class="sub">Tática às cegas${pronto ? ' · revisão' : ''}</p>${fim ? `<h2>${limpo ? 'Certo' : 'Para rever'}</h2>` : `<p class="pede"><b>Jogam as ${lado === 'w' ? 'brancas' : 'pretas'}.</b> ${/mate/.test(p.temas) ? `Mate em ${lancesMeus(p)}.` : 'Ache o melhor lance.'}</p>`}</header><div class="texto">${emTexto(jogo(ini))}</div><p class="lances">${sans.map(s => fig(esc(s))).join(' ')}${fim ? '' : ` <b>${parc()}</b>`}</p><div class="msg ${cls}" role="status">${msg}</div>${fim ? '' : teclado(lado, pc)}<div class="acoes">${fim ? `<button class="pri" id="tp">Próximo</button><button id="tan">Analisar</button><a class="bt" target="_blank" rel="noopener" href="https://lichess.org/training/${encodeURIComponent(p.id)}">Abrir no Lichess</a>` : '<button id="te">Espiar 3 s</button><button id="ta">Apagar</button><button id="ts">Ver solução</button>'}</div>`;
    const c = (q, f) => { const x = $('#' + q, painel); if (x) x.onclick = f; };
    c('tp', () => aoFim(limpo)); c('tan', () => analisar(tela, { fen: ini, lances: seq.slice(1), k: 0, lado, titulo: `Problema ${p.rating}` })); c('ta', () => { de = pc = dest = ''; des(); }); c('ts', () => { limpo = false; fecha(); }); c('te', () => { espia(); tab.el.scrollIntoView({ block: 'nearest' }); });
    painel.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { const v = b.dataset.pc; pc = pc === v ? '' : v; de = dest = ''; des(); $(`[data-pc="${v}"]`, painel)?.focus({ preventScroll: true }); });
    ligaTec(painel, async x => {
      let a = de, b = x;
      if (pc) {
        b = dest || x; const n = maiuscula(NOME[pc]), o = [...new Set(g.moves({ verbose: true }).filter(m => m.piece === pc && m.to === b).map(m => m.from))], qual = `${n} de ${o.join(' ou de ')}? Indique a casa de origem.`;
        if (!o.length) { pc = dest = ''; return des(`${n} ${b} não é um lance possível.`, 'mau'); }
        if (dest) { if (!o.includes(x)) return des(qual, 'mau'); a = x; } else if (o.length > 1) { dest = b; return des(qual); } else a = o[0];
      } else if (!de) { const q = g.get(x); if (!q || q.color !== lado) return des(`Não há peça sua em ${x}.`, 'mau'); de = x; return des(); }
      de = pc = dest = ''; const u = await completaLance(tab, g, a, b); if (!u) return des(`${a}–${b} não é um lance possível.`, 'mau'); const m = joga(g, u);
      if (u !== seq[i] && !g.isCheckmate()) { g.undo(); limpo = false; return des(`${fig(esc(m.san))} não é o melhor. Tente de novo.`, 'mau'); }
      sans.push(m.san); i++; if (i >= seq.length || g.isCheckmate()) return fecha(); sans.push(joga(g, seq[i++]).san); des('Certo. Continue.', 'bom');
    }, a => { const x = $('.lances', painel); x.innerHTML = `${sans.map(s => fig(esc(s))).join(' ')} <b>${parc(a)}</b>`; });
  };
  const fecha = () => { fim = true; const h = jogo(ini); sans.length = 0; let u; for (u of seq.slice(1)) { const m = joga(h, u); if (!m) break; sans.push(m.san); } const d = pontua('cegas', p.rating, limpo ? (espiou ? .5 : 1) : 0); S.vistos.cegas = [...(S.vistos.cegas || []), p.id].slice(-600); salva('vistos'); marca('cegas'); agenda('cegas:' + p.id, { modo: 'cegas', id: p.id }, limpo && !espiou); const m1 = seq[1]; tab.mostra(ini, { modo: 'normal', seco: true, setas: [[m1.slice(0, 2), m1.slice(2, 4), 'ok']] }); des(placarNota('cegas', d, `Problema ${p.rating}: você tinha ${pontua.esp}% de chance.${espiou ? ` Com ${espiou} espiada${espiou > 1 ? 's' : ''}.` : ''}`), limpo ? 'bom' : 'mau'); };
  tela.motor?.({ custo: 'erro', livre: () => fim || !limpo, pronto: () => !vendo, usa: () => { limpo = false; }, volta: () => des('Com o Stockfish, este conta como erro. Termine a linha.', 'mau'), onde: () => ({ fen: ini, lances: seq.slice(1, fim ? undefined : i), k: fim ? 0 : i - 1, lado, titulo: `Problema ${p.rating}` }) });
  des('Escolha a peça e a casa de destino, ou a origem e o destino. Toque no tabuleiro para espiar 3 s; com espiada, o acerto vale metade.');
}
/* 5. partida às cegas */
async function partida(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(); tab.aoJogar = null; const pf = S.prefs.partida || { v: 'discos', cor: 'w', elo: 1400 }; const usa = salvaG => { S.prefs.partida = { ...pf, t: Date.now() }; salva('prefs'); };
  const gd = S.cegas.partida?.pgn ? S.cegas.partida : null; tab.mostra(new Chess().fen(), { modo: 'normal', lado: 'w' });
  const op = (n, l) => `<fieldset><legend>${n[1]}</legend>${l.map(([v, t]) => `<label><input type="radio" name="${n[0]}" id="pc-${n[0]}-${v}" value="${v}" ${String(pf[n[0]]) === String(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
  painel.innerHTML = `<header><p class="sub">Às cegas</p><h2>Partida contra o motor</h2></header>${gd ? '<div class="acoes"><button id="pr" class="pri">Retomar a partida em andamento</button></div>' : ''}${op(['v', 'O que você vê'], [['discos', 'Só discos'], ['oculto', 'Tabuleiro vazio']])}${op(['cor', 'Você joga de'], [['w', 'Brancas'], ['b', 'Pretas']])}${op(['elo', 'Força do motor'], [[1320, '1320'], [1400, '1400'], [1600, '1600'], [1800, '1800'], [2000, '2000']])}<div class="acoes"><button id="pi" class="${gd ? '' : 'pri'}">Começar</button></div>`;
  painel.onchange = e => { if (e.target.name in pf) { pf[e.target.name] = e.target.value; usa(); } };
  $('#pi', painel).onclick = () => roda(null); if (gd) $('#pr', painel).onclick = () => roda(gd);
  const roda = async ret => {
    painel.onchange = null; if (!tela.vale(vez)) return; const cfg = ret || { ...pf, espiou: 0 }, g = new Chess(); if (ret?.pgn && ret.pgn !== '-') ret.pgn.split(' ').forEach(u => joga(g, u)); let espiou = cfg.espiou || 0, ocupado = false, fim = false; const elo = +cfg.elo, modo = cfg.v;
    const guarda = () => { S.cegas.partida = fim ? { t: Date.now() } : { pgn: g.history({ verbose: true }).map(uci).join(' ') || '-', v: cfg.v, cor: cfg.cor, elo: cfg.elo, espiou, t: Date.now() }; salva('cegas'); };
    const ver = () => { const h = g.history({ verbose: true }).at(-1); tab.mostra(modo === 'oculto' && !fim ? VAZIO : g.fen(), { modo: fim ? 'normal' : modo === 'oculto' ? 'vazio' : 'discos', lado: cfg.cor, ult: h && fim ? [h.from, h.to] : null, seco: true }); };
    const des = (msg = '', cls = '') => {
      const l = g.history(); painel.innerHTML = `<header><p class="sub">Partida às cegas · motor ${elo} · ${espiou} espiada${espiou === 1 ? '' : 's'}</p>${fim ? `<h2>${msg}</h2>` : `<p class="grande">${l.length ? `${(l.length + 1) / 2 | 0}${l.length % 2 ? '.' : '...'} ${fig(esc(l.at(-1)))}` : 'Sua vez'}</p>`}</header>${fim ? '' : `<div class="msg ${cls}" role="status">${msg}</div>`}<p class="lances">${l.map((s, j) => (j % 2 ? '' : `<b>${j / 2 + 1}.</b> `) + fig(esc(s))).join(' ')}</p><div class="acoes">${fim ? '<button class="pri" id="qf">Continuar</button><button id="qan">Analisar</button><button id="qn">Nova partida</button>' : '<button id="qe">Espiar 3 s</button><button id="qt">Em texto</button><button id="qa">Abandonar</button>'}</div><div class="texto" id="qx"></div>`;
      const c = (q, f) => { const x = $('#' + q, painel); if (x) x.onclick = f; };
      c('qf', () => aoFim(true)); c('qan', () => analisar(tela, { fen: new Chess().fen(), lances: g.history({ verbose: true }).map(uci), k: g.history().length, lado: cfg.cor, titulo: 'Partida às cegas' })); c('qn', () => partida(tela, aoFim)); c('qa', () => acaba('Você abandonou')); c('qt', () => { espiou++; guarda(); $('#qx', painel).innerHTML = emTexto(g); });
      c('qe', async () => { espiou++; guarda(); tab.mostra(g.fen(), { modo: 'normal', seco: true }); await espera(3000); if (tela.vale(vez)) ver(); });
    };
    const acaba = m => { fim = true; marca('cegas'); if (g.isGameOver()) { S.cegas.feitas = { v: (S.cegas.feitas?.v || 0) + 1, t: Date.now() }; } guarda(); ver(); des(m); };
    const checa = () => { if (!g.isGameOver()) return false; acaba(g.isCheckmate() ? (g.turn() === cfg.cor ? 'Mate do motor' : 'Mate. Você ganhou') : 'Empate'); return true; };
    const rival = async () => { ocupado = true; des('O motor pensa…'); try { const a = await motor.analisa(g.fen(), pensaRival(elo)); if (!tela.vale(vez) || fim) return; joga(g, a.best); guarda(); ver(); ocupado = false; if (!checa()) des(g.inCheck() ? 'Xeque.' : 'Toque na casa de origem e na de destino.'); } catch { ocupado = false; des('O motor não respondeu. Recarregue a página: a partida está guardada.', 'mau'); } };
    tab.livre = true; tab.destinos = () => []; tab.aoJogar = async (a, b) => { if (ocupado || fim) return; const u = await completaLance(tab, g, a, b); if (!u) return des(`${a}–${b} não é possível.`, 'mau'); joga(g, u); guarda(); ver(); if (!checa()) rival(); };
    tela.motor?.({ livre: () => fim, pronto: () => fim || !ocupado, usa: () => { espiou++; guarda(); }, volta: () => { ver(); des('A consulta contou como espiada.'); }, onde: () => ({ fen: new Chess().fen(), lances: g.history({ verbose: true }).map(uci), k: g.history().length, lado: cfg.cor, titulo: 'Partida às cegas' }) });
    ver(); des('Toque na casa de origem e na de destino.'); if (g.turn() !== cfg.cor) rival();
  };
}
export const abreCegas = (id, tela, aoFim, prob, direto) => (tela.tab.bloq = tela.tab.semDicas = tela.tab.pre = tela.tab.cs.onclick = null, tela.tab.livre = false, { alcance: () => abreAlcance(tela, aoFim, direto), mental: () => abreAlcance(tela, aoFim, direto, 'mental'), casas, rotas, segue, tatica, partida }[id](tela, aoFim, prob, direto));
export { achar };
