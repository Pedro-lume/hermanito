// Núcleo: regras, motor, tabelas exatas, progresso e tabuleiro.
import { Chess } from './chess.js';
export { Chess };
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const umaVez = f => { let foi = false; return (...a) => { if (!foi) { foi = true; return f(...a); } }; }; // toque duplo não avança dois passos
export const espera = ms => new Promise(r => setTimeout(r, ms));
export const hoje = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const maisDias = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return hoje(d); };
export const aoTopo = () => { if (innerWidth < 860 && scrollY > 0) scrollTo({ top: 0 }); };
// No celular, os botões de avançar e voltar o lance sobem para junto do tabuleiro.
export const sobePassos = painel => { const p = $('.passos', painel); if (p && innerWidth < 860) { p.classList.add('topo-p'); painel.prepend(p); } };
export const FILAS = '87654321', COLS = 'abcdefgh';
export const CASAS = [...FILAS].flatMap(r => [...COLS].map(c => c + r));
const FIG = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
export const fig = s => String(s).replace(/[KQRBN]/g, c => FIG[c] + '\uFE0E');
export const NOME = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
export const jogo = fen => new Chess(fen.split(' ').length < 5 ? completa(fen) : fen);
export const completa = fen => { const p = fen.split(' '); return [p[0], p[1] || 'w', p[2] || '-', p[3] || '-', p[4] || '0', p[5] || '1'].join(' '); };
export const INI_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const uci = m => m.from + m.to + (m.promotion || '');
export const joga = (g, u) => { try { return g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return null; } };
// A mesma posição com a vez trocada: "e se o outro lado jogasse agora?"
export const passaVez = fen => { const p = completa(fen).split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; return p.join(' '); };

// Espelho (a↔h) e troca de cores: a mesma posição com outra cara, para treinar a ideia e não a memória.
export const espelha = fen => { const [t, ...r] = completa(fen).split(' '); return [t.split('/').map(l => [...l].reverse().join('')).join('/'), ...r].join(' '); };
export const trocaCores = fen => { const [t, v, ...r] = completa(fen).split(' '); return [t.split('/').reverse().map(l => [...l].map(c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()).join('')).join('/'), v === 'w' ? 'b' : 'w', ...r].join(' '); };
export const casaEspelhada = (c, esp, cor) => (esp ? 'abcdefgh'[7 - 'abcdefgh'.indexOf(c[0])] : c[0]) + (cor ? 9 - +c[1] : c[1]);

/* ---------- dados ---------- */
const cache = {};
export const csv = nome => cache[nome] ??= fetch(`dados/${nome}.csv`).then(r => { if (!r.ok) throw Error(r.status); return r.text(); }).then(t => {
  const [cab, ...l] = t.trim().split('\n'); const k = cab.split(';');
  return l.map(x => { const v = x.split(';'), o = {}; k.forEach((c, i) => o[c] = v[i]); if (o.rating) o.rating = +o.rating; return o; });
}).catch(e => { delete cache[nome]; throw e; });
export const json = nome => cache[nome] ??= fetch(`dados/${nome}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { delete cache[nome]; throw e; });

/* ---------- motor (Stockfish leve, dentro da página) ---------- */
class Motor {
  constructor() { this.fila = Promise.resolve(); }
  liga() {
    return this.pronto ??= new Promise((ok, erro) => {
      const w = this.w = new Worker('motor/stockfish-19-lite-single.js');
      const t = setTimeout(() => { this.pronto = null; erro(Error('motor')); }, 45000);
      w.onerror = () => { clearTimeout(t); this.pronto = null; erro(Error('motor')); };
      w.onmessage = e => { const s = String(e.data); if (s === 'uciok') { w.postMessage('setoption name Hash value 32'); w.postMessage('isready'); } if (s === 'readyok') { clearTimeout(t); ok(); } };
      w.postMessage('uci');
    });
  }
  // Devolve { best, cp } com cp do ponto de vista de quem joga (mate = ±10000).
  // Com prof, vai até essa profundidade, e ms vira só o limite de espera: quem julga um lance não pode parar no raso.
  analisa(fen, { ms = 500, so, elo, prof } = {}) {
    this.corta?.(); // o exercício passa na frente da faixa de análise
    const tarefa = async () => {
      await this.liga();
      return new Promise((ok, erro) => {
        const w = this.w, o = { cp: 0 }; const t = setTimeout(() => erro(Error('motor')), ms + 20000);
        w.onmessage = e => {
          const s = String(e.data), m = s.match(/ score (cp|mate) (-?\d+)/);
          if (m && !/bound/.test(s)) { o.cp = m[1] === 'cp' ? +m[2] : (+m[2] > 0 ? 10000 - +m[2] : -10000 - +m[2]); o.pv = (s.match(/ pv (.*)/) || [])[1]; o.prof = +(s.match(/ depth (\d+)/) || [])[1] || 0; }
          if (s.startsWith('bestmove')) { clearTimeout(t); o.best = s.split(' ')[1]; ok(o); }
        };
        w.postMessage(`setoption name UCI_LimitStrength value ${elo ? 'true' : 'false'}`);
        if (elo) w.postMessage(`setoption name UCI_Elo value ${elo}`);
        w.postMessage('position fen ' + completa(fen));
        w.postMessage(`go ${prof ? `depth ${prof} ` : ''}movetime ${ms}` + (so?.length ? ' searchmoves ' + so.join(' ') : ''));
      });
    };
    return this.fila = this.fila.catch(() => { }).then(tarefa);
  }
  // Análise ao vivo: avisa a cada profundidade com as melhores linhas ({ cp, pv }) e devolve a função que para.
  // Vai pelo menos até a profundidade min, demore o que demorar (até o teto), e segue aprofundando até completar ms.
  aoVivo(fen, { multi = 3, min = 20, ms = 15000, teto = 90000, aviso, cortou }) {
    let parou = false, rodando = false; const n = Math.min(multi, jogo(fen).moves().length); if (!n) return () => { };
    const corta = () => { if (parou) return; para(); this.corta = null; cortou?.(); };
    const tarefa = async () => {
      if (parou) return; await this.liga(); if (parou) return;
      await new Promise((ok, erro) => {
        const w = this.w, L = []; let prof = 0, deu = !ms; rodando = true; const t = setTimeout(() => erro(Error('motor')), teto + 20000), chega = () => { if (rodando && !parou && deu && prof >= min) { deu = false; w.postMessage('stop'); } }, t2 = setTimeout(() => { deu = true; chega(); }, ms), t3 = setTimeout(() => rodando && w.postMessage('stop'), teto);
        w.onmessage = e => {
          const s = String(e.data), m = s.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*? pv (.+)/);
          if (m && !parou) { L[m[2] - 1] = { cp: m[3] === 'cp' ? +m[4] : (+m[4] > 0 ? 10000 - +m[4] : -10000 - +m[4]), pv: m[5].trim() }; if (+m[2] === n && L.filter(Boolean).length === n) { prof = +m[1]; aviso(L.slice(), prof, false); chega(); } }
          if (s.startsWith('bestmove')) { [t, t2, t3].forEach(clearTimeout); rodando = false; w.postMessage('setoption name MultiPV value 1'); if (!parou && prof) aviso(L.slice(), prof, true); ok(); }
        };
        w.postMessage('setoption name UCI_LimitStrength value false'); w.postMessage(`setoption name MultiPV value ${n}`); w.postMessage('position fen ' + completa(fen)); w.postMessage('go infinite');
      });
    };
    this.fila = this.fila.catch(() => { }).then(tarefa); this.fila.catch(() => { });
    const para = () => { if (!parou) { parou = true; if (this.corta === corta) this.corta = null; if (rodando) this.w.postMessage('stop'); } }; this.corta = corta; return para;
  }
}
export const motor = new Motor();
// Quanto o rival pensa. Na força total, a profundidade é a força dele. Nas forças limitadas, o Stockfish erra de propósito, mas também precisa de profundidade para chegar perto do número. O piso é 20 em tudo; ms é só o limite de espera.
export const pensaRival = elo => elo ? { prof: 20, ms: 20000, elo } : { prof: 22, ms: 20000 };

/* ---------- tabelas exatas (Syzygy), carregadas sob demanda ---------- */
class Tabelas {
  constructor() { this.end = {}; this.arq = {}; }
  async liga() {
    return this.pronto ??= (async () => {
      const mod = await WebAssembly.compile(await (await fetch('motor/finais.wasm')).arrayBuffer()); const imp = {};
      for (const i of WebAssembly.Module.imports(mod)) (imp[i.module] ??= {})[i.name] = () => 0;
      this.x = (await WebAssembly.instantiate(mod, imp)).exports; this.x._initialize?.();
    })().catch(e => { this.pronto = null; throw e; });
  }
  async carrega(arq, aviso) {
    return this.arq[arq] ??= (async () => {
      await this.liga();
      const r = await fetch(`tabelas/${arq}.json`); if (!r.ok) throw Error(r.status);
      const ler = r.body.getReader(), pedacos = []; let n = 0;
      for (; ;) { const { done, value } = await ler.read(); if (done) break; pedacos.push(value); n += value.length; aviso?.(n); }
      let d = JSON.parse(await new Blob(pedacos).text()); if (!Array.isArray(d)) d = [d];
      for (const t of d) {
        // Fatias da mesma tabela (uma por coluna do peão) completam o mesmo bloco de memória.
        const nova = !(t.n in this.end), p = this.end[t.n] ??= this.x.alloc(t.s);
        for (const [pos, b] of t.p) { const bin = atob(b), m = new Uint8Array(this.x.memory.buffer, p + pos, bin.length); for (let i = 0; i < bin.length; i++) m[i] = bin.charCodeAt(i); }
        if (!nova) continue;
        const nome = new TextEncoder().encode(t.n + '\0'), q = this.x.alloc(16); new Uint8Array(this.x.memory.buffer).set(nome, q);
        this.x.add(q, p, t.s);
      }
      this.x.init();
    })().catch(e => { delete this.arq[arq]; throw e; });
  }
  // 1 vence, 0 empata, -1 perde (de quem joga); null se não houver tabela
  consulta(fen) {
    if (!this.x) return null;
    const [bd, vez] = fen.split(' '); const B = { w: 0n, b: 0n, k: 0n, q: 0n, r: 0n, B: 0n, n: 0n, p: 0n }; let r = 7, f = 0, n = 0;
    for (const c of bd) {
      if (c === '/') { r--; f = 0; } else if (c > '0' && c < '9') f += +c;
      else { const s = 1n << BigInt(r * 8 + f), l = c.toLowerCase(); B[c < 'a' ? 'w' : 'b'] |= s; B[l === 'b' ? 'B' : l] |= s; f++; n++; }
    }
    if (n > 5) return null; if (n === 2) return 0;
    const v = this.x.probe(B.w, B.b, B.k, B.q, B.r, B.B, B.n, B.p, 0, vez === 'w' ? 1 : 0);
    return v < 0 ? null : v === 4 ? 1 : v === 0 ? -1 : 0;
  }
}
export const tabelas = new Tabelas();
export const nPecas = fen => fen.split(' ')[0].replace(/[^a-z]/gi, '').length;
/* Resposta exata para qualquer posição de até 7 peças: a tabela do aparelho até 4, a base pública do Lichess daí em diante (precisa de internet).
   Devolve { r: 1 | 0 | -1 de quem joga, mate, lances: { uci: r } } ou null. */
const exatas = new Map(); let foraAte = 0; const RES = { win: 1, 'syzygy-win': 1, 'maybe-win': 1, 'cursed-win': 0, draw: 0, 'blessed-loss': 0, loss: -1, 'syzygy-loss': -1, 'maybe-loss': -1 };
export async function exata(fen, ms = 2500) {
  const n = nPecas(fen), f = completa(fen), k = f.split(' ').slice(0, 4).join(' '); if (n > 7 || /[KQkq]/.test(f.split(' ')[2])) return null; if (exatas.has(k)) return exatas.get(k);
  if (n <= 4) {
    try { await tabelas.carrega('base'); } catch { return null; } const r = tabelas.consulta(f); if (r === null) return null; const lances = {};
    for (const m of jogo(f).moves({ verbose: true })) { const h = jogo(m.after), v = h.isCheckmate() ? -1 : h.isStalemate() || h.isInsufficientMaterial() ? 0 : tabelas.consulta(m.after); if (v !== null) lances[uci(m)] = -v || 0; }
    const o = { r, lances, local: 1 }; exatas.set(k, o); return o;
  }
  if (navigator.onLine === false || Date.now() < foraAte || globalThis.HERMANITO_SEM_REDE) return null; const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const x = await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(f.replace(/ /g, '_')).replace(/%2F/g, '/'), { signal: c.signal }); if (!x.ok) throw Error(x.status); const d = await x.json(); if (!(d.category in RES)) return null;
    const o = { r: RES[d.category], mate: d.dtm ? Math.ceil(Math.abs(d.dtm) / 2) : 0, lances: Object.fromEntries(d.moves.map(m => [m.uci, -(RES[m.category] ?? 0) || 0])) }; exatas.set(k, o); return o;
  } catch { foraAte = Date.now() + 30000; return null; } finally { clearTimeout(t); }
}

/* ---------- progresso: neste aparelho e sincronizado na conta ---------- */
const vazio = () => ({ finais: {}, notas: {}, revisao: {}, dias: {}, vistos: {}, cegas: {}, prefs: {}, aber: {}, jogos: {}, erros: {} });
export const S = vazio(); 
/* Usuários deste aparelho: cada um tem o próprio progresso. O primeiro usa a chave antiga, para nada se perder. */
const LI = 'hermanito-usuarios', chaveU = id => id === '1' ? 'treinador-xadrez-v1' : 'hermanito-u-' + id;
const leJ = (k, pad) => { try { return JSON.parse(localStorage.getItem(k)) ?? pad; } catch { return pad; } };
const grJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const indice = () => { const i = leJ(LI, null); return i?.lista?.length && i.lista.includes(i.atual) ? i : { atual: '1', lista: ['1'] }; };
export const usuarioId = window.claude?.use ? '1' : indice().atual; const LS = chaveU(usuarioId);
 const sujo = new Set(); let docs = null, relogio; export const aoSincronizar = new Set(), aoSalvar = new Set();
export const sinc = { estado: 'local' };
try { const g = JSON.parse(localStorage.getItem(LS) || 'null'); if (g) for (const k in S) if (g[k]) S[k] = g[k]; } catch { }
// Junta duas versões sem perder treino: por item, fica o mais recente; contagens do dia, a maior.
export function junta(k, a, b) {
  const o = { ...a };
  for (const i in b || {}) {
    const x = a[i], y = b[i];
    if (x === undefined) o[i] = y;
    else if (k === 'dias') { o[i] = { ...x }; for (const m in y) o[i][m] = Math.max(x[m] || 0, y[m] || 0); if (o[i].durT) o[i].dur = (y.durT || 0) > (x.durT || 0) ? y.dur : x.dur; if (o[i].troT) for (const m of ['tema', 'tema2']) { const v = ((y.troT || 0) > (x.troT || 0) ? y : x)[m]; if (v) o[i][m] = v; } } // a duração e o tema valem a última escolha, não o maior número
    else if (k === 'vistos') o[i] = [...new Set([...y, ...x])].slice(-600);
    else if (y && typeof y === 'object') o[i] = (y.t || 0) > (x.t || 0) ? y : x;
  }
  return o;
}
export function salva(...chaves) {
  chaves.forEach(k => sujo.add(k));
  gravaLocal(); aoSalvar.forEach(f => f());
  clearTimeout(relogio); relogio = setTimeout(envia, 1200);
}
export function gravaLocal() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch { } }
let enviando = false;
async function envia() {
  if (!docs || enviando) return; enviando = true;
  try {
    while (sujo.size) { const k = [...sujo][0]; sujo.delete(k); try { await docs[k].set({ json: JSON.stringify(S[k]) }); sinc.estado = 'conta'; } catch { sujo.add(k); sinc.estado = 'falha'; relogio = setTimeout(envia, 20000); break; } }
  } finally { enviando = false; aoSincronizar.forEach(f => f()); }
}
addEventListener('visibilitychange', () => { if (document.hidden && sujo.size) envia(); });
(async () => {
  if (!window.claude?.use) return;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id?.(); if (!db || !id) return;
  const d = {}; let ok = true;
  for (const k in S) {
    d[k] = db.doc(`data/users/${id}/${k}`);
    const recebe = (snap, primeira) => {
      if (!snap.exists) { if (primeira && Object.keys(S[k]).length) sujo.add(k); return; }
      let r; try { r = JSON.parse(snap.data().json); } catch { return; }
      const n = junta(k, S[k], r); if (JSON.stringify(n) !== JSON.stringify(r) && primeira) sujo.add(k);
      S[k] = n; try { localStorage.setItem(LS, JSON.stringify(S)); } catch { }
    };
    try { recebe(await d[k].get(), true); d[k].onSnapshot(s => { recebe(s, false); aoSincronizar.forEach(f => f()); }); } catch { ok = false; }
  }
  if (ok) { docs = d; sinc.estado = 'conta'; if (sujo.size) envia(); aoSincronizar.forEach(f => f()); }
})().catch(() => { });
// Perfil de quem treina: nome, usuários no chess.com e no Lichess e nível.
const normal = v => v ? { nome: v.nome || '', chess: v.chess ?? v.user ?? '', lichess: v.lichess || '', nivel: v.nivel || 'adv', nota: v.nota || 0, notaD: v.notaD || '', auto: v.auto } : null; // v.user: formato antigo
export const quem = () => normal(S.prefs.perfil?.v);
export const nomeDe = p => p ? p.nome || p.chess || p.lichess || 'Sem nome' : 'Sem nome';
// A nota de partidas é o que manda; a faixa só escolhe o conteúdo (lições básicas, problemas fáceis) e tem folga para não ficar trocando.
export const minhaNota = () => { const q = quem(); return q?.nota || ({ ini: 1000, med: 1400 }[q?.nivel] ?? 1850); };
export const nivelDe = (n, antes) => n < (antes === 'ini' ? 1230 : antes ? 1170 : 1200) ? 'ini' : n < (antes === 'adv' ? 1570 : antes ? 1630 : 1600) ? 'med' : 'adv';
export const leFoco = () => leJ(LS + ':foco', null), guardaFoco = v => grJ(LS + ':foco', v);
export const inicial = () => quem()?.nivel === 'ini'; // em torno de 1000
export const basico = () => ['ini', 'med'].includes(quem()?.nivel);
export const temTreino = () => !!(Object.keys(S.dias).length || Object.keys(S.finais).length || Object.values(S.notas).some(x => x.n));
export const usuarios = () => { const i = indice(); return i.lista.map(id => ({ id, atual: id === i.atual, perfil: id === usuarioId ? quem() : normal(leJ(chaveU(id), null)?.prefs?.perfil?.v) })); };
const vaiPara = i => { grJ(LI, i); location.replace(location.pathname); };
export const trocaUsuario = id => vaiPara({ ...indice(), atual: id });
export const novoUsuario = antes => { const i = indice(), id = Date.now().toString(36); antes?.(id); vaiPara({ atual: id, lista: [...i.lista, id] }); };
// Apaga só deste aparelho. Se era o único, sobra um lugar vazio.
export function apagaUsuario(id) { const i = indice(), l = i.lista.filter(x => x !== id); for (const k of [chaveU(id), chaveU(id) + ':jogos', chaveU(id) + ':foco', chaveNuvem(id), chaveConta(id)]) try { localStorage.removeItem(k); } catch { } const lista = l.length ? l : [Date.now().toString(36)]; vaiPara({ lista, atual: i.atual === id ? lista[0] : i.atual }); }
export const chaveConta = id => 'hermanito-conta-' + id;
export const chaveNuvem = id => id === '1' ? 'hermanito-nuvem' : 'hermanito-nuvem-' + id;
// Partidas já analisadas que vieram do repositório privado do usuário
let nuvemJ; export const jogosNuvem = () => nuvemJ ??= leJ(LS + ':jogos', null) || {}; export const guardaJogosNuvem = v => { nuvemJ = v; grJ(LS + ':jogos', v); };
// Fora do Claude (aplicativo próprio) a página tem internet livre e guarda tudo neste aparelho.
export const APP = !window.claude?.use;
export const levaProgresso = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
export function trazProgresso(t) { let r; try { r = JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s/g, ''))))); } catch { throw Error('Esse código não é de progresso ou veio cortado.'); } if (!r || typeof r !== 'object' || !('prefs' in r)) throw Error('Esse código não é de progresso.'); for (const k in S) if (r[k] && typeof r[k] === 'object') S[k] = junta(k, S[k], r[k]); salva(...Object.keys(S)); }
// Voz do próprio aparelho, para treinar sem olhar a tela.
export const temVoz = 'speechSynthesis' in window;
export function fala(t) { if (!temVoz || !S.prefs.voz?.v) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; u.rate = .95; speechSynthesis.speak(u); } catch { } }
export const sanFalado = s => { const N = { K: 'rei', Q: 'dama', R: 'torre', B: 'bispo', N: 'cavalo' }; if (s.startsWith('O-O-O')) return 'roque grande'; if (s.startsWith('O-O')) return 'roque pequeno'; return s.replace(/[KQRBN]/g, c => N[c] + ' ').replace(/x/, ' toma ').replace(/=/, ' promove a ').replace(/\+/, ', xeque').replace(/#/, ', mate').replace(/([a-h])([1-8])/g, '$1 $2').replace(/\s+/g, ' ').trim(); };
export const marca = (modo, n = 1) => { const d = S.dias[hoje()] ??= {}; d[modo] = (d[modo] || 0) + n; salva('dias'); };
export const feitoHoje = modo => S.dias[hoje()]?.[modo] || 0;

/* nota por modo (Elo simples: anda mais no começo) */
// Ponto de partida de cada habilidade, conforme a nota de partidas. As três colunas valem para 1000, 1400 e 1850; entre elas, proporcional.
export const INICIO = { tatica: [1050, 1450, 1850], calculo: [1250, 1500, 1800], mates: [1000, 1400, 1750], ameacas: [1300, 1450, 1750], cegas: [850, 1000, 1200] };
export const FAMILIAS = { peoes: 'Peões', torre: 'Torre', torremenor: 'Torre com peça menor', menores: 'Peças menores', dama: 'Dama' }; // cada família de finais tem a própria nota, com o prefixo fin-
const INI_FIN = [950, 1350, 1750];
const parteDe = m => { const [a, b, c] = INICIO[m] || (m.startsWith('fin-') ? INI_FIN : INICIO.tatica), n = minhaNota(), f = m === 'cegas' ? .4 : .8; return Math.round(Math.max(400, Math.min(2700, n <= 1000 ? a - (1000 - n) * f : n <= 1400 ? a + (b - a) * (n - 1000) / 400 : n <= 1850 ? b + (c - b) * (n - 1400) / 450 : c + (n - 1850) * f))); };
export const partida = parteDe;
export const nota = m => S.notas[m]?.n ? S.notas[m] : { r: parteDe(m), n: 0, t: 0 };
// Acertos e erros do dia e a maior sequência sem errar
export function conta(ok) { marca(ok ? 'certos' : 'erros'); const x = S.prefs.seq || { v: 0, max: 0 }, v = ok ? x.v + 1 : 0; S.prefs.seq = { v, max: Math.max(x.max || 0, v), t: Date.now() }; salva('prefs'); }
// A nota segue o Glicko: cada problema é uma "partida" contra a nota dele. A margem começa em 120, cai com o treino até 60 e cresce com o tempo parado.
const QG = Math.LN10 / 400, MAX_RD = 120, MIN_RD = 60;
const rdDe = m => { const x = S.notas[m]; if (!x?.n) return MAX_RD; const base = x.rd ?? Math.max(MIN_RD, Math.sqrt(1 / (1 / MAX_RD ** 2 + x.n * QG * QG / 4))); return Math.min(MAX_RD, Math.sqrt(base ** 2 + 50 * Math.max(0, (Date.now() - x.t) / 864e5))); };
export const margem = m => Math.round(rdDe(m) / 5) * 5;
export function passoNota(m, rating, acerto) { const esp = 1 / (1 + 10 ** ((rating - nota(m).r) / 400)), v = 1 / (1 / rdDe(m) ** 2 + QG * QG * esp * (1 - esp)); return { esp, d: Math.round(QG * v * (acerto - esp)), rd: Math.max(MIN_RD, Math.sqrt(v)) }; }
export function pontua(modo, rating, acerto) {
  conta(acerto >= 1);
  const x = nota(modo), { d, rd, esp } = passoNota(modo, rating, acerto), t = Date.now(), k = `h:${modo}:${hoje()}`, h = S.notas[k] || { i: x.r, n: 0, s: 0, o: 0 };
  S.notas[modo] = { r: x.r + d, rd: Math.round(rd * 10) / 10, n: x.n + 1, t }; S.notas[k] = { i: h.i, r: x.r + d, n: h.n + 1, s: h.s + acerto, o: h.o + rating, t }; // um registro por dia forma o histórico
  if (acerto >= 1 && rating > (S.notas['m:' + modo]?.r || 0)) S.notas['m:' + modo] = { r: rating, t };
  pontua.esp = Math.round(esp * 100); salva('notas'); return d;
}
export const placarNota = (modo, d, txt) => `<span class="rat"><b>${nota(modo).r}</b> <em class="${d >= 0 ? 'sobe' : 'desce'}">${d >= 0 ? '+' : '−'}${Math.abs(d)}</em></span> <small>${txt}</small>`;
export const PASSOS = [2, 6, 15, 40, 90, 180]; // finais: nunca saem da fila, só voltam mais espaçados
export const PASSOS_P = [3, 14]; // problemas errados: voltam duas vezes e saem da fila
// Revisão espaçada dos problemas: erro volta em 3 dias; acerto limpo, em 14; outro acerto encerra.
export function agenda(chave, info, limpo) {
  const x = S.revisao[chave];
  if (!x && limpo) return;
  const passo = limpo ? (x?.passo ?? -1) + 1 : 0;
  S.revisao[chave] = passo >= PASSOS_P.length ? { fim: 1, t: Date.now() } : { ...info, passo, venc: maisDias(PASSOS_P[passo]), t: Date.now() };
  salva('revisao');
}
export const pendentes = () => Object.entries(S.revisao).filter(([, v]) => !v.fim && v.venc <= hoje()).map(([k, v]) => ({ k, ...v }));

/* ---------- tabuleiro ---------- */
export class Tabuleiro {
  constructor(el) {
    this.el = el; el.className = 'tab'; el.innerHTML = '<div class="casas"></div><svg class="setas" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="promo" hidden></div>';
    this.cs = $('.casas', el); this.orient = 'w'; this.marcas = {}; this.modo = 'normal'; this.sel = null; this.destinos = () => []; this.aoJogar = null; this.aoTocar = null;
    this.cs.addEventListener('touchstart', e => { this.tToque = Date.now(); this.inicia(e, e.changedTouches[0], true); }, { passive: false });
    this.cs.addEventListener('mousedown', e => { if (e.button === 0 && Date.now() - (this.tToque || 0) > 900) this.inicia(e, e, false); }); this.cs.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toca(e.target.closest('button')?.dataset.c); } });
    this.cs.addEventListener('contextmenu', e => e.preventDefault());
    this.monta();
  }
  monta() {
    const o = this.orient === 'w' ? CASAS : [...CASAS].reverse(); this.cs.innerHTML = o.map((c, i) => `<button type="button" data-c="${c}" class="${(COLS.indexOf(c[0]) + +c[1]) % 2 ? 'es' : 'cl'}">${i % 8 === 0 ? `<i class="fl">${c[1]}</i>` : ''}${i > 55 ? `<i class="co">${c[0]}</i>` : ''}<span></span></button>`).join('');
    this.b = {}; for (const x of this.cs.children) this.b[x.dataset.c] = x; this.p = {};
  }
  // opts: lado, ult:[de,para], modo: normal | vazio | discos, marcas:{casa:classe}, setas:[[de,para,classe]]
  mostra(fen, opts = {}) {
    $('.promo', this.el).hidden = true; if (opts.lado && opts.lado !== this.orient) { this.orient = opts.lado; this.monta(); }
    this.fen = fen; if (opts.modo) this.modo = opts.modo; this.ult = opts.ult || null; this.marcas = opts.marcas || {}; this.setas(opts.setas || []); this.sel = null; this.gesto?.(); const pre = this.pre, pecaPre = pre && this.p[pre], semDeslizar = opts.seco || (opts.ult && this.arrastou === opts.ult[1]); this.arrastou = null;
    const novo = {}; let r = 0, f = 0;
    for (const c of fen.split(' ')[0]) { if (c === '/') { r++; f = 0; } else if (c > '0' && c < '9') f += +c; else { novo[COLS[f] + (8 - r)] = (c < 'a' ? 'w' : 'b') + c.toUpperCase(); f++; } }
    for (const c of CASAS) if (this.p[c] !== novo[c]) {
      const s = this.b[c].lastElementChild; s.innerHTML = novo[c] ? `<svg><use href="#p-${novo[c]}"/></svg>` : ''; s.className = novo[c] ? 'pc ' + novo[c][0] : '';
      if (opts.ult && opts.ult[1] === c && this.modo !== 'vazio' && !semDeslizar) this.desliza(opts.ult[0], c);
    }
    this.p = novo; if (pre && this.modo === 'normal' && novo[pre] === pecaPre) this.sel = pre; else this.pre = null; this.el.dataset.modo = this.modo; this.pinta(); this.aoMostrar?.();
  }
  desliza(de, para) {
    const a = this.b[de].getBoundingClientRect(), b = this.b[para].getBoundingClientRect(), s = this.b[para].lastElementChild;
    if (!a.width || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    s.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 170, easing: 'ease-out' });
  }
  pinta() {
    const d = this.sel && this.modo === 'normal' && !this.semDicas?.() ? this.destinos(this.sel) : [];
    for (const c of CASAS) {
      const x = this.b[c], pc = this.p[c], base = (COLS.indexOf(c[0]) + +c[1]) % 2 ? 'es' : 'cl';
      x.className = base + (pc ? ' oc' : '') + (this.ult?.includes(c) ? ' ult' : '') + (this.sel === c ? ' sel' : '') + (d.includes(c) ? (pc ? ' cap' : ' dest') : '') + (this.marcas[c] ? ' ' + this.marcas[c] : '');
      x.setAttribute('aria-label', c + (pc && this.modo === 'normal' ? ', ' + NOME[pc[1].toLowerCase()] + (pc[0] === 'w' ? ' branco' : ' preto') : ''));
    }
  }
  setas(l) {
    this.ls = l;
    const p = c => { let x = COLS.indexOf(c[0]) + .5, y = 8.5 - +c[1]; if (this.orient === 'b') { x = 8 - x; y = 8 - y; } return [x, y]; };
    $('.setas', this.el).innerHTML = '<defs><marker id="pt" viewBox="0 0 4 4" refX="2.2" refY="2" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0 4 2 0 4z" fill="context-stroke"/></marker></defs>' + l.map(([a, b, k]) => { const [x, y] = p(a), [u, v] = p(b), n = Math.hypot(u - x, v - y) || 1; return `<line class="${k || ''}" x1="${x}" y1="${y}" x2="${u - (u - x) / n * .25}" y2="${v - (v - y) / n * .25}" marker-end="url(#pt)"/>`; }).join('');
  }
  // Tudo acontece quando o dedo encosta: o primeiro toque escolhe a peça e mostra os lances, o segundo joga.
  // Soltar só importa para quem arrasta; assim, escorregar, demorar ou perder o fim do toque não anula o lance.
  escolhe(c) { const v = this.livre || this.modo !== 'normal' || this.destinos(c).length; this.sel = v ? c : null; this.pinta(); return !!v; }
  ehDestino(de, c) { return !!de && de !== c && (this.livre || this.modo !== 'normal' || this.destinos(de).includes(c)); }
  executa(de, c) { this.sel = null; this.pinta(); this.aoJogar(de, c); }
  toca(c) { if (c && this.aoMarcar) return this.aoMarcar(c); if (!c || !this.aoJogar) return; if (this.ehDestino(this.sel, c)) return this.executa(this.sel, c); if (this.sel === c) { this.sel = null; return this.pinta(); } this.escolhe(c); }
  casaEm(x, y) { const r = this.cs.getBoundingClientRect(), f = Math.floor((x - r.left) / r.width * 8), l = Math.floor((y - r.top) / r.height * 8); return f < 0 || f > 7 || l < 0 || l > 7 ? null : this.orient === 'w' ? COLS[f] + (8 - l) : COLS[7 - f] + (l + 1); }
  inicia(e, t, dedo) {
    const x = e.target.closest('button'); if (x && this.aoMarcar) { if (e.cancelable) e.preventDefault(); return this.aoMarcar(x.dataset.c); } if (!x || !this.aoJogar) return; this.gesto?.(); // um toque novo sempre vale mais que um antigo que ficou preso
    const de = x.dataset.c, antes = this.sel, solto = this.livre || this.modo !== 'normal';
    if (e.cancelable && (!dedo || solto || antes || this.p[de])) e.preventDefault(); // casa vazia sem peça escolhida continua rolando a página
    if (this.bloq?.()) { if (this.p[de]?.[0] === this.orient) { this.sel = this.pre = de; this.pinta(); } return; } // rival pensando: a escolha fica guardada
    this.pre = null; if (this.ehDestino(antes, de)) return this.executa(antes, de);
    if (dedo && antes && !solto && !this.p[de]) { const c = this.ima(t, this.destinos(antes)); if (c) { e.preventDefault(); return this.executa(antes, c); } }
    if (solto) { if (antes === de) { this.sel = null; this.pinta(); } else this.escolhe(de); return; }
    if (antes !== de && !this.escolhe(de)) return;
    const s = x.lastElementChild, lado = x.offsetWidth, x0 = t.clientX, y0 = t.clientY, id = t.identifier; let andou = false, sobre = null, dist = 0;
    const meu = v => dedo ? [...v.changedTouches].find(k => k.identifier === id) : v, alvo = dedo ? x : window, ev = dedo ? ['touchmove', 'touchend', 'touchcancel'] : ['mousemove', 'mouseup', 'blur'];
    const larga = () => { s.style.transform = s.style.zIndex = ''; if (sobre) this.b[sobre]?.classList.remove('sobre'); this.gesto = null; alvo.removeEventListener(ev[0], mv); alvo.removeEventListener(ev[1], fim); alvo.removeEventListener(ev[2], larga); };
    const mv = v => {
      const k = meu(v); if (!k) return; if (v.cancelable) v.preventDefault(); const dx = k.clientX - x0, dy = k.clientY - y0; dist = Math.hypot(dx, dy); if (!andou && dist < (dedo ? lado * .35 : 5)) return; andou = true;
      s.style.transform = `translate(${dx}px,${dy - (dedo ? lado * .6 : 0)}px) scale(${dedo ? 1.6 : 1.12})`; s.style.zIndex = 8; // no celular a peça sobe acima do dedo
      const q = this.casaEm(k.clientX, k.clientY); if (q !== sobre) { if (sobre) this.b[sobre].classList.remove('sobre'); sobre = q; if (q) this.b[q].classList.add('sobre'); }
    };
    const fim = v => {
      const k = meu(v); if (!k) return; larga(); const q = this.casaEm(k.clientX, k.clientY);
      if (andou) { if (q && dist > lado * (dedo ? .6 : .3) && this.ehDestino(de, q)) { this.arrastou = q; this.executa(de, q); } return; }
      if (antes === de) { this.sel = null; this.pinta(); }
    };
    this.gesto = larga; alvo.addEventListener(ev[0], mv, { passive: false }); alvo.addEventListener(ev[1], fim); alvo.addEventListener(ev[2], larga);
  }
  // Uma casa no celular tem uns 8 mm, menos que o alvo recomendado para o polegar. Se o toque cai numa casa vazia, mas encostado num único destino válido, vale esse destino.
  ima(t, opcoes) {
    const r = this.cs.getBoundingClientRect(), l = r.width / 8, x = (t.clientX - r.left) / l, y = (t.clientY - r.top) / l; if (r.width > 460) return null;
    const d = opcoes.map(c => { let f = COLS.indexOf(c[0]), n = 8 - +c[1]; if (this.orient === 'b') { f = 7 - f; n = 7 - n; } return [Math.hypot(Math.max(f - x, 0, x - f - 1), Math.max(n - y, 0, y - n - 1)), c]; }).sort((a, b) => a[0] - b[0]);
    return d[0] && d[0][0] <= .28 && (!d[1] || d[1][0] - d[0][0] >= .18) ? d[0][1] : null;
  }
  promove(cor) {
    const d = $('.promo', this.el); d.hidden = false; d.innerHTML = '<p>Promover a</p>' + [...'QRBN'].map(p => `<button type="button" data-p="${p.toLowerCase()}" aria-label="${NOME[p.toLowerCase()]}"><svg><use href="#p-${cor}${p}"/></svg></button>`).join('') + '<button type="button" class="canc">Cancelar</button>';
    // Só aceita um toque que começou no próprio menu (detail 0 = teclado).
    let novo = false; d.ontouchstart = d.onmousedown = () => { novo = true; };
    return new Promise(ok => d.onclick = e => { const b = e.target.closest('button'); if (!b || (!novo && e.detail)) return; d.hidden = true; d.onclick = d.ontouchstart = d.onmousedown = null; ok(b.dataset.p || null); });
  }
}
// Pede a promoção quando o lance exige; devolve o lance em uci ou null.
export async function completaLance(tab, g, de, para) {
  const l = g.moves({ square: de, verbose: true }).filter(m => m.to === para); if (!l.length) return null;
  if (l[0].promotion) { const p = await tab.promove(g.turn()); return p ? de + para + p : null; }
  return de + para;
}
export const legais = g => c => [...new Set(g.moves({ square: c, verbose: true }).map(m => m.to))];
