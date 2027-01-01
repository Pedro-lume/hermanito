// Recriar a posição: olhar alguns segundos e remontar. No celular: toque na peça, depois nas casas; nada de arrastar.
import { $, esc, json, csv, jogo, joga, S, salva, marca, conta, minhaNota, espera, aoTopo, INI_FEN, NOME, CASAS, COLS, nPecas } from './nucleo.js';

const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1', PC = 'KQRBNP';
const est = () => S.cegas.recria || { nivel: (n => n < 1200 ? 0 : n < 1600 ? 1 : n < 2000 ? 3 : 5)(minhaNota()), seq: 0, v: 0 };
export const NIVEIS_R = [5, 6, 8, 10, 12, 15, 18, 22, 26, 32]; // peças no tabuleiro
export const pecasR = () => NIVEIS_R[est().nivel];
const TEMPOS = [[5, '5 s'], [10, '10 s'], [20, '20 s'], [0, 'Livre']];
const segs = () => S.prefs.recriaT?.v ?? 10;
const mapa = fen => { const r = {}; let i = 0; for (const c of fen.split(' ')[0].replace(/\//g, '')) if (c > '0' && c < '9') i += +c; else r[CASAS[i++]] = (c < 'a' ? 'w' : 'b') + c.toUpperCase(); return r; };
const fenDe = m => { let s = ''; for (let r = 0; r < 8; r++) { let v = 0; for (let f = 0; f < 8; f++) { const p = m[CASAS[r * 8 + f]]; if (!p) { v++; continue; } if (v) s += v; v = 0; s += p[0] === 'w' ? p[1] : p[1].toLowerCase(); } if (v) s += v; if (r < 7) s += '/'; } return s + ' w - - 0 1'; };

// Posições de partidas de verdade, que têm sentido e por isso dão para guardar em grupos.
async function sorteia(n) {
  const l = [], poe = (fen, txt) => { if (Math.abs(nPecas(fen) - n) <= (n > 24 ? 4 : 1)) l.push({ fen, txt }); };
  for (const x of await json('famosas')) poe(x.fen, `${x.quem}${x.ano ? ', ' + x.ano : ''}`);
  const jq = await json('jogue').catch(() => ({})); for (const f in jq) for (const x of [...(jq[f].ganhar || []), ...(jq[f].segurar || [])]) poe(x.fen, x.txt);
  for (const m of await json('modelos')) { const g = jogo(INI_FEN); for (const s of m.l.split(' ')) { g.move(s); poe(g.fen(), `${m.quem}, ${m.onde}`); } }
  if (l.length < 12) for (const p of (await csv(n < 10 ? 'fin-peoes' : 'taticas')).filter(() => Math.random() < .1)) poe(p.fen, 'Partida do Lichess');
  return l.length ? l[Math.random() * l.length | 0] : { fen: '4k3/pp3ppp/8/8/8/8/PP3PPP/4K3 w - - 0 1', txt: 'Final de peões' };
}
export async function abreRecria(tela, aoFim, pos) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), e = est(), x = pos || await sorteia(NIVEIS_R[e.nivel]); if (!vivo()) return; aoTopo();
  const alvo = mapa(x.fen), total = Object.keys(alvo).length; let m = {}, mao = 'wP', fase = 'antes', t0 = 0, rel = 0; tab.livre = false; tab.bloq = tab.pre = tab.semDicas = tab.aoMarcar = null; tab.aoJogar = null;
  const des = () => {
    if (!vivo()) return;
    if (fase === 'antes') {
      tab.mostra(VAZIO, { modo: 'normal', lado: 'w', seco: true });
      painel.innerHTML = `<header><p class="sub">Recriar a posição${pos ? '' : ` · ${total} peças`}</p><h2>Olhe e remonte</h2></header><p>Procure grupos: a cadeia de peões, o roque, as peças que se defendem. É mais fácil guardar cinco grupos do que ${total} peças.</p><h3>Tempo para olhar</h3><div class="chips" role="group">${TEMPOS.map(([v, t]) => `<button data-s="${v}" aria-pressed="${v === segs()}">${t}</button>`).join('')}</div><div class="acoes"><button class="pri" id="rc-i">Mostrar a posição</button><button id="rc-v">Voltar</button></div>`;
      painel.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.prefs.recriaT = { v: +b.dataset.s, t: Date.now() }; salva('prefs'); des(); }); $('#rc-i', painel).onclick = ve; $('#rc-v', painel).onclick = () => aoFim(false); return;
    }
    const n = Object.keys(m).length;
    if (fase === 'monta') {
      tab.mostra(fenDe(m), { modo: 'normal', lado: 'w', seco: true });
      painel.innerHTML = `<div class="monta" role="group" aria-label="Peças">${['w', 'b'].map(c => `<div>${[...PC].map(p => `<button data-p="${c + p}" aria-pressed="${mao === c + p}" aria-label="${NOME[p.toLowerCase()]} ${c === 'w' ? 'branco' : 'preto'}"><svg aria-hidden="true"><use href="#p-${c + p}"/></svg></button>`).join('')}</div>`).join('')}</div>
        <p class="mini">Escolha a peça e toque nas casas. Toque numa peça já colocada para tirar. <b>${n} de ${total}</b> no tabuleiro.</p><div class="acoes"><button class="pri" id="rc-c">Conferir</button><button id="rc-l">Limpar</button><button id="rc-o">Olhar 3 s</button></div>`;
      painel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { mao = b.dataset.p; painel.querySelectorAll('[data-p]').forEach(y => y.setAttribute('aria-pressed', y === b)); });
      $('#rc-c', painel).onclick = confere; $('#rc-l', painel).onclick = () => { m = {}; des(); }; $('#rc-o', painel).onclick = async () => { espiadas++; tab.aoMarcar = null; tab.mostra(x.fen, { seco: true }); await espera(3000); if (vivo() && fase === 'monta') { liga(); des(); } }; return;
    }
  };
  let espiadas = 0;
  const liga = () => { tab.aoMarcar = c => { if (fase !== 'monta') return; if (m[c]) { if (m[c] === mao) delete m[c]; else m[c] = mao; } else m[c] = mao; if (mao[1] === 'K') for (const k in m) if (k !== c && m[k] === mao) delete m[k]; des(); }; };
  const ve = () => {
    fase = 've'; tab.mostra(x.fen, { modo: 'normal', lado: 'w', seco: true }); const s = segs(); t0 = Date.now();
    painel.innerHTML = `<header><p class="sub">${esc(x.txt || '')}</p><p class="grande" id="rc-t">${s || ''}</p></header><div class="acoes"><button class="pri" id="rc-p">Já guardei</button></div>`; const vai = () => { clearInterval(rel); if (fase !== 've' || !vivo()) return; fase = 'monta'; liga(); des(); };
    $('#rc-p', painel).onclick = vai; if (s) rel = setInterval(() => { if (!vivo()) return clearInterval(rel); const r = Math.ceil(s - (Date.now() - t0) / 1000), y = $('#rc-t', painel); if (y) y.textContent = Math.max(0, r); if (r <= 0) vai(); }, 200);
  };
  const confere = () => {
    fase = 'fim'; tab.aoMarcar = null; const certas = Object.keys(alvo).filter(c => m[c] === alvo[c]).length, aMais = Object.keys(m).filter(c => !alvo[c]).length, pc = Math.max(0, Math.round((certas - aMais) / total * 100)), bom = pc >= 90 && !espiadas, marcas = {}; for (const c of CASAS) if ((m[c] || '') !== (alvo[c] || '')) marcas[c] = 'ruim';
    let nota = ''; if (!pos) { const y = est(), seq = bom ? Math.max(0, y.seq) + 1 : pc < 60 ? Math.min(0, y.seq) - 1 : 0; let nivel = y.nivel; if (seq >= 2 && nivel < NIVEIS_R.length - 1) { nivel++; nota = ` Próximas com ${NIVEIS_R[nivel]} peças.`; } if (seq <= -2 && nivel) { nivel--; nota = ` Voltamos a ${NIVEIS_R[nivel]} peças.`; } S.cegas.recria = { nivel, seq: nivel !== y.nivel ? 0 : seq, v: Math.max(y.v || 0, bom ? total : 0), t: Date.now() }; salva('cegas'); }
    tela.motor?.({ fim: () => true, livre: () => true, onde: () => ({ fen: x.fen, lado: 'w', titulo: x.txt || 'Posição' }) });
    conta(bom); marca('recria'); tab.mostra(x.fen, { modo: 'normal', lado: 'w', seco: true, marcas });
    painel.innerHTML = `<header><p class="sub">Recriar a posição</p><h2>${certas} de ${total} peças no lugar</h2></header><div class="msg ${bom ? 'bom' : ''}">${aMais ? `${aMais} em casa errada. ` : ''}${espiadas ? 'Com espiada: não sobe de nível. ' : ''}${nota}</div><p class="mini">${Object.keys(marcas).length ? 'As casas marcadas são as que faltaram ou sobraram.' : 'Posição perfeita.'} ${esc(x.txt || '')}</p><div class="acoes"><button class="pri" id="rc-n">${pos ? 'Continuar' : 'Próxima'}</button>${pos ? '' : '<button id="rc-v">Encerrar</button>'}<button id="rc-r">Repetir</button></div>`;
    $('#rc-n', painel).onclick = () => aoFim(true, true); const v = $('#rc-v', painel); if (v) v.onclick = () => aoFim(true); $('#rc-r', painel).onclick = () => abreRecria(tela, aoFim, pos ? x : { ...x }).catch(() => { });
  };
  des();
}
