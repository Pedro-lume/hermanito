// "Tem tática ou não?": como na partida, ninguém avisa. Metade das posições tem golpe, metade pede um lance normal.
import { $, esc, fig, csv, jogo, joga, legais, completaLance, S, salva, marca, conta, agenda, nota, espera, aoTopo } from './nucleo.js';
import { analisar } from './analise.js';
import { escolhe, achar, explicaTema, lancesMeus } from './problemas.js';

const N = 8, baralha = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
export async function abreTem(tela, aoFim) {
  const { tab, painel } = tela, vez = tela.vez(), vivo = () => tela.vale(vez), calmas = await csv('calmas'), vistos = new Set(S.vistos.calmas || []), nt = 3 + (Math.random() * 3 | 0), its = [];
  const perto = l => baralha(l.sort((a, b) => Math.abs(a.rating - alvo) - Math.abs(b.rating - alvo)).slice(0, 40)), alvo = nota('tatica').r, c0 = perto(calmas.filter(x => !vistos.has(x.id))), c = (c0.length >= N ? c0 : perto([...calmas])).slice(0, N - nt); for (const x of c) its.push({ t: 'calma', x });
  for (let i = 0; i < nt * 3 && its.length < N; i++) { const p = await escolhe('tatica', q => lancesMeus(q) <= 3 && !/endgame|mateIn1/.test(q.temas), -100); if (p && !its.some(y => y.x.id === p.id)) its.push({ t: 'golpe', x: p }); } if (!vivo()) return;
  const q = baralha(its); let i = 0, ok = 0, falso = 0, perdeu = 0; tab.bloq = tab.pre = tab.semDicas = null; tab.livre = false;
  const pergunta = async () => {
    aoTopo(); if (i >= q.length) return resumo(); const { t, x } = q[i], golpe = t === 'golpe', seq = golpe ? x.lances.split(' ') : [], g = jogo(x.fen), m0 = joga(g, golpe ? seq[0] : x.antes); const ini = g.fen(), lado = g.turn(); let fase = 'diz', msg = '', cls = '', expl = '', passos = null, aj = false;
    tab.aoJogar = null; tab.destinos = legais(g); tab.mostra(ini, { modo: 'normal', lado, ult: m0 ? [m0.from, m0.to] : null, seco: true });
    const des = () => {
      if (!vivo()) return; painel.innerHTML = `<header><p class="sub">Tem tática ou não? · ${i + 1} de ${q.length}</p>${fase === 'fim' ? `<h2>${golpe ? 'Tinha golpe' : 'Não tinha golpe'}</h2>` : `<p class="pede"><b>Jogam as ${lado === 'w' ? 'brancas' : 'pretas'}.</b> ${fase === 'diz' ? 'Existe um lance que ganha algo à força?' : 'Então jogue o golpe.'}</p>`}</header><div class="msg ${cls}" role="status">${msg}</div>${fase === 'fim' ? `<div class="bloco"><p class="licao">${expl}</p></div>` : ''}
        <div class="acoes ${fase === 'diz' ? 'largas' : ''}">${fase === 'diz' ? '<button id="qs">Tem golpe</button><button id="qn">Lance normal</button>' : fase === 'joga' ? '<button id="qd">Desistir</button>' : `<button class="pri" id="qp">${i + 1 < q.length ? 'Próxima' : 'Ver resultado'}</button>${passos ? '<button id="qv">Ver a linha</button>' : ''}<button id="qan">Analisar</button>`}</div>${fase === 'diz' ? '<ol class="lista"><li>Rei exposto ou sem casas?</li><li>Peça sem defesa ou presa a uma tarefa?</li><li>Xeques, capturas e ameaças, nessa ordem.</li></ol>' : ''}`;
      const c = (s, f) => { const b = $(s, painel); if (b) b.onclick = f; }; c('#qs', () => { fase = 'joga'; joga2(); des(); }); c('#qn', () => fecha(!golpe)); c('#qd', () => fecha(false)); c('#qp', () => { i++; pergunta(); }); c('#qv', roda); c('#qan', () => analisar(tela, { fen: ini, lances: passos?.us || [], k: 0, lado, titulo: 'Tem tática ou não?' }));
    };
    const roda = async () => { const h = jogo(passos.fen); tab.mostra(passos.fen, { lado, seco: true }); for (const u of passos.us) { await espera(650); if (!vivo() || fase !== 'fim') return; const m = joga(h, u); if (!m) return; tab.mostra(h.fen(), { lado, ult: [m.from, m.to] }); } };
    const sans = (fen, us) => { const h = jogo(fen); return us.map(u => joga(h, u)?.san).filter(Boolean).map(s => `<b>${fig(esc(s))}</b>`).join(' '); };
    const fecha = certo => {
      fase = 'fim'; tab.aoJogar = null; const vale = certo && !aj; if (vale) ok++; else if (!certo) golpe ? perdeu++ : falso++; conta(vale); cls = certo ? 'bom' : 'mau';
      if (golpe) { msg = certo ? 'Certo.' : 'Escapou.'; passos = { fen: ini, us: seq.slice(1) }; expl = `${sans(ini, passos.us)}. ${explicaTema(x.temas)}`; agenda('tatica:' + x.id, { modo: 'tatica', id: x.id, tipo: 'normal' }, vale); S.vistos.tatica = [...(S.vistos.tatica || []), x.id].slice(-600); if (!certo) tab.mostra(ini, { lado, seco: true, setas: [[seq[1].slice(0, 2), seq[1].slice(2, 4), 'ok']] }); }
      else { msg = certo ? 'Certo: posição de lance normal.' : 'Não havia ganho forçado.'; const bs = x.boas.split(' '), r = x.ruim.split(' '); passos = { fen: ini, us: r }; expl = `Serviam, por exemplo, ${bs.map(u => sans(ini, [u])).join(', ')}. Na partida real jogaram ${sans(ini, [r[0]])}, que perde para ${(h => { joga(h, r[0]); return sans(h.fen(), r.slice(1, 4)); })(jogo(ini))}.`; S.vistos.calmas = [...(S.vistos.calmas || []), x.id].slice(-600); tab.mostra(ini, { lado, seco: true, setas: bs.map(u => [u.slice(0, 2), u.slice(2, 4), 'ok']) }); }
      if (certo && aj) msg = 'Certo, com ajuda: não soma.'; salva('vistos'); des();
    };
    const joga2 = () => { tab.aoJogar = async (de, para) => { if (fase !== 'joga') return; const u = await completaLance(tab, g, de, para); if (!u || !vivo()) return; const m = joga(g, u); tab.mostra(g.fen(), { lado, ult: [m.from, m.to], seco: true }); fecha(golpe && (u === seq[1] || g.isCheckmate())); }; tab.pinta(); };
    tela.motor?.({ livre: () => fase === 'fim' || aj, usa: () => { aj = true; }, onde: () => ({ fen: ini, lances: fase === 'fim' && passos ? passos.us : [], k: 0, lado, titulo: 'Tem tática ou não?' }) }); des();
  };
  const resumo = () => {
    marca('temtatica'); tab.aoJogar = null; const rec = S.prefs['rec:tem']?.v || 0; if (ok > rec) { S.prefs['rec:tem'] = { v: ok, t: Date.now() }; salva('prefs'); }
    painel.innerHTML = `<header><p class="sub">Tem tática ou não?</p><h2>${ok} de ${q.length}</h2></header><div class="msg ${ok > rec ? 'bom' : ''}">${ok > rec ? 'Novo recorde.' : `Seu recorde é ${rec}.`}</div><p class="licao">${perdeu > falso ? `Você deixou passar ${perdeu} golpe${perdeu > 1 ? 's' : ''}. Antes do lance normal, faça a ronda: xeques, capturas, ameaças.` : falso > perdeu ? `Você viu golpe onde não havia em ${falso} posiç${falso > 1 ? 'ões' : 'ão'}. Calcule a melhor resposta do rival antes de sacrificar.` : ok === q.length ? 'Rodada perfeita: você separou os dois casos.' : 'Os erros se dividiram entre golpes perdidos e golpes que não existiam.'}</p><div class="acoes"><button class="pri" id="qf">Continuar</button><button id="qr">De novo</button></div>`;
    $('#qf', painel).onclick = () => aoFim(true); $('#qr', painel).onclick = () => abreTem(tela, aoFim);
  };
  pergunta();
}
