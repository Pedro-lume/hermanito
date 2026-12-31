// Robô: busca as partidas de um usuário no chess.com e no Lichess, analisa as novas com o Stockfish e grava num arquivo.
// Roda no repositório PRIVADO de quem usa, nunca aqui. Uso: SAIDA=partidas.json CHESSCOM=usuario LICHESS=usuario node robo/atualiza.mjs [arquivo.pgn]
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SAIDA = path.resolve(process.env.SAIDA || 'partidas.json'), MAX = +(process.env.MAX_PARTIDAS || 30), MESES = +(process.env.MESES || 2);
const CHESS = (process.env.CHESSCOM || '').toLowerCase(), LICHESS = (process.env.LICHESS || '').toLowerCase(), EU = [CHESS, LICHESS].filter(Boolean), AGENTE = { 'User-Agent': `herman.ito/12 (${process.env.CONTATO || 'uso pessoal'})` };
if (!EU.length) { console.error('Informe CHESSCOM ou LICHESS.'); process.exit(1); }
// O código do app espera um navegador; aqui bastam estes substitutos.
Object.assign(globalThis, { window: globalThis, localStorage: { getItem: () => null, setItem() { } }, addEventListener() { }, document: { hidden: false, querySelector: () => null } });
const { lePGN, analisaPartida, idDe, mesPGN, lichessPGN } = await import('../js/partidas.js');

class Motor {
  constructor() { this.p = spawn(process.execPath, [path.join(RAIZ, 'motor/stockfish-19-lite-single.js')], { stdio: ['pipe', 'pipe', 'ignore'] }); this.buf = ''; this.p.stdout.on('data', d => { this.buf += d; const l = this.buf.split('\n'); this.buf = l.pop(); l.forEach(x => this.ouve?.(x.trim())); }); }
  manda(s) { this.p.stdin.write(s + '\n'); }
  espera(re, f) { return new Promise((ok, erro) => { const t = setTimeout(() => erro(Error('motor parado')), 60000); this.ouve = x => { f?.(x); if (re.test(x)) { clearTimeout(t); ok(x); } }; }); }
  async liga() { this.manda('uci'); await this.espera(/^uciok/); this.manda('setoption name Hash value 64'); this.manda('isready'); await this.espera(/^readyok/); }
  async analisa(fen, { ms, so, prof }) {
    const o = { cp: 0 }; this.manda('position fen ' + fen); this.manda(`go ${prof ? `depth ${prof} ` : ''}movetime ${ms}` + (so?.length ? ' searchmoves ' + so.join(' ') : ''));
    const b = await this.espera(/^bestmove/, x => { const m = x.match(/ score (cp|mate) (-?\d+)/); if (m && !/bound/.test(x)) { o.cp = m[1] === 'cp' ? +m[2] : +m[2] > 0 ? 10000 - +m[2] : -10000 - +m[2]; o.pv = (x.match(/ pv (.*)/) || [])[1]; } }); o.best = b.split(' ')[1]; return o;
  }
}
const falhas = []; let ok = 0;
const pega = async (nome, url, h = {}) => { try { const r = await fetch(url, { headers: { ...AGENTE, ...h } }); if (r.status === 404) { ok++; return ''; } if (!r.ok) throw Error(`respondeu ${r.status}`); ok++; return await r.text(); } catch (e) { falhas.push(`${nome}: ${e.message}`); return ''; } };
async function busca() {
  if (process.argv[2]) return fs.readFileSync(process.argv[2], 'utf8'); const t = [];
  if (CHESS) for (let i = 0; i < MESES; i++) t.push(await pega('chess.com', mesPGN(CHESS, i))); // um mês por vez, em série, como a API pede
  if (LICHESS) t.push(await pega('Lichess', lichessPGN(LICHESS, 40), { Accept: 'application/x-chess-pgn' }));
  if (!ok) throw Error(falhas.join('; ')); return t.join('\n\n').trim();
}
const ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const velhas = ler(SAIDA)?.partidas || [], ja = new Set(velhas.map(p => p.id)), meu = h => [h.White, h.Black].find(n => EU.includes(n.toLowerCase())), quando = x => x.h.UTCDate + x.h.UTCTime;
const lidas = lePGN(await busca()).filter(x => x.ms.length > 7 && meu(x.h) && !ja.has(idDe(x.h)) && ja.add(idDe(x.h))).sort((a, b) => quando(a) < quando(b) ? 1 : -1).slice(0, MAX);
console.log(`${lidas.length} partida(s) nova(s)`); falhas.forEach(f => console.log('::warning::' + f));
const feitas = []; if (lidas.length) { const m = new Motor(); await m.liga(); for (const x of lidas) { const r = await analisaPartida(x, meu(x.h), m, { rapido: +(process.env.MS || 250), fundo: +(process.env.MS2 || 20000) }); feitas.push(r); console.log(`${r.d}: ${r.mom.length} erro(s)`); } m.p.kill(); }
const ordem = p => p.d + String(p.o || 0).padStart(6, '0'); fs.writeFileSync(SAIDA, JSON.stringify({ quando: new Date().toISOString(), chess: CHESS, lichess: LICHESS, partidas: [...feitas, ...velhas].sort((a, b) => ordem(a) < ordem(b) ? 1 : -1).slice(0, 400) })); process.exit(0);
