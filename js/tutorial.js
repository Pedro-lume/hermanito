// Tutoriais: como funciona cada exercício, os temas táticos, os padrões de mate e as lições de estratégia.
import { json, S, salva } from './nucleo.js';
import { abreLicao, lida } from './teoria.js';

export const tutoriais = () => json('tutoriais');
export const viu = id => lida('tut:' + id);
const marcaVisto = id => { S.prefs['lida:tut:' + id] = { v: 1, t: Date.now() }; salva('prefs'); };
export async function abreTutorial(id, tela, fim, sair) {
  const { licoes, grupos } = await tutoriais(), l = licoes[id]; if (!l) return fim[1]();
  return abreLicao({ chave: 'tut:' + id, licao: l, nome: l.nome, sub: grupos.find(g => g.itens.includes(id))?.nome || 'Tutorial', lado: l.lado, fim, sair }, tela);
}
// Na primeira vez de cada exercício, o tutorial vem antes; dá para pular, e ele não volta sozinho.
export const comTutorial = (id, tela, comeca) => viu(id) ? comeca() : abreTutorial(id, tela, ['Treinar agora', comeca], ['Pular', () => { marcaVisto(id); comeca(); }]);
