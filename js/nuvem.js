// Sincronização entre aparelhos: o progresso vai para um repositório privado no GitHub.
// Cada aparelho guarda a própria chave, fora do progresso, para ela nunca sair daqui na cópia manual.
import { S, junta, gravaLocal, sinc, aoSalvar, aoSincronizar, espera, APP, usuarioId, chaveNuvem, quem, jogosNuvem, guardaJogosNuvem } from './nucleo.js';

const API = 'https://api.github.com', LN = chaveNuvem(usuarioId);
// Guardado neste aparelho: { repo, k }. O formato antigo era só a chave; o repositório era o hermanito-progresso da mesma conta do site.
const lig = () => { let t = ''; try { t = localStorage.getItem(LN) || ''; } catch { } if (!t) return { k: '', repo: '' }; try { const v = JSON.parse(t); if (v?.k) return v; } catch { } return { k: t, repo: `${location.hostname.split('.')[0]}/hermanito-progresso` }; };
export const repo = () => lig().repo;
const arq = n => `${API}/repos/${repo()}/contents/${n}`;
export const LINK_CHAVE = `https://github.com/settings/personal-access-tokens/new?name=herman.ito&description=${encodeURIComponent('Progresso do herman.ito neste aparelho')}&expires_in=none&contents=write`;
const chave = () => lig().k;
export const conectado = () => !!chave();

// Texto igual para conteúdo igual, seja qual for a ordem dos itens; evita gravar à toa.
const ordena = x => Array.isArray(x) ? x.map(ordena) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ordena(x[k])])) : x;
const canon = x => JSON.stringify(ordena(x));
const cifra = t => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const decifra = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function pede(url, { corpo, k = chave() } = {}) {
  const body = corpo && JSON.stringify(corpo), c = new AbortController(), fim = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(url, { method: body ? 'PUT' : 'GET', body, cache: 'no-store', keepalive: !!body && body.length < 6e4, signal: c.signal, headers: { Authorization: `Bearer ${k}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!r.ok) throw Object.assign(Error(`GitHub ${r.status}`), { status: r.status, limite: r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after') });
    return await r.json();
  } finally { clearTimeout(fim); }
}
// Partidas analisadas pelo robô, no mesmo repositório privado. Só baixa quando o arquivo muda.
let vistoJ = 0;
async function puxaJogos() {
  if (Date.now() - vistoJ < 6e5) return; vistoJ = Date.now(); let r; try { r = await pede(arq('partidas.json')); } catch { return; } if (r.sha === jogosNuvem().sha) return;
  const t = r.encoding === 'base64' && r.content ? r.content : (await pede(`${API}/repos/${repo()}/git/blobs/${r.sha}`)).content; let d; try { d = JSON.parse(decifra(t)); } catch { return; } if (!Array.isArray(d?.partidas)) return;
  guardaJogosNuvem({ ...d, sha: r.sha }); if (!quem() && (d.chess || d.lichess)) { S.prefs.perfil = { v: { nome: '', chess: d.chess || '', lichess: d.lichess || '', nivel: 'adv' }, t: Date.now() }; gravaLocal(); }
}
async function le() {
  let r; try { r = await pede(arq('progresso.json')); } catch (e) { if (e.status !== 404) throw e; await pede(`${API}/repos/${repo()}`); return { sha: undefined, dados: {} }; } // o repositório abre, só falta o arquivo
  const t = r.encoding === 'base64' ? r.content : (await pede(`${API}/repos/${repo()}/git/blobs/${r.sha}`)).content; let dados = {}; try { dados = JSON.parse(decifra(t)); } catch { } // ilegível: o histórico do GitHub ainda tem as versões anteriores
  return { sha: r.sha, dados: dados && typeof dados === 'object' ? dados : {} };
}
function aplica(dados) {
  let mudou = false; for (const k in S) if (dados[k] && typeof dados[k] === 'object') { const n = junta(k, S[k], dados[k]); if (canon(n) !== canon(S[k])) { S[k] = n; mudou = true; } }
  if (mudou) gravaLocal();
}

let sha, remoto = null, rodando = null, denovo = false, relogio, desde = 0, ultima = 0;
const avisa = estado => { sinc.estado = estado; aoSincronizar.forEach(f => f()); };
// puxa: lê antes o que os outros aparelhos gravaram
export function sincroniza(puxa = true) {
  if (!chave()) return Promise.resolve(false); if (rodando) { denovo = true; return rodando; }
  clearTimeout(relogio); desde = 0;
  return rodando = (async () => {
    try {
      do {
        denovo = false; let ler = puxa || remoto === null, ok = false;
        for (let t = 0; t < 5 && !ok; t++) {
          if (ler) { const r = await le(); if (!chave()) return false; sha = r.sha; remoto = canon(r.dados); aplica(r.dados); await puxaJogos().catch(() => { }); ler = false; }
          const agora = canon(S), texto = JSON.stringify(S); if (agora === remoto) { ok = true; break; }
          try { const r = await pede(arq('progresso.json'), { corpo: { message: 'Progresso', content: cifra(texto), sha } }); sha = r.content.sha; remoto = agora; ok = true; }
          catch (e) { if (e.status !== 409 && e.status !== 422) throw e; ler = true; await espera(300 + Math.random() * 900); } // outro aparelho gravou antes: junta e tenta de novo
        }
        if (!ok) throw Error('muito disputado'); puxa = false;
      } while (denovo);
      ultima = sinc.quando = Date.now(); avisa('conta'); return true;
    } catch (e) {
      if (!chave()) return false; const semAcesso = [401, 403, 404].includes(e.status) && !e.limite; remoto = null; avisa(semAcesso ? 'chave' : 'falha'); if (!semAcesso) agenda(45000); return false;
    } finally { rodando = null; }
  })();
}
const agenda = ms => { clearTimeout(relogio); relogio = setTimeout(() => sincroniza(false), ms); };
// Grava 15 s depois do último exercício, e no máximo a cada minuto; ao sair do app, na hora.
aoSalvar.add(() => { if (!chave() || sinc.estado === 'chave') return; desde ||= Date.now(); agenda(Math.max(0, Math.min(15000, 60000 - (Date.now() - desde)))); });

export async function conecta(onde, texto) {
  const REPO = onde.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''); if (!/^[\w.-]+\/[\w.-]+$/.test(REPO)) throw Error('Escreva o repositório como usuário/nome.');
  const k = texto.trim(); if (/^gh[a-z]_/.test(k)) throw Error('Essa chave é do tipo antigo e abre a conta toda. Crie uma pelo link acima.'); if (!/^github_pat_\w{20,}$/.test(k)) throw Error('Isso não parece a chave. Ela começa com github_pat_.');
  let r; try { r = await pede(`${API}/repos/${REPO}`, { k }); } catch (e) { throw Error(e.status === 401 ? 'O GitHub não aceitou essa chave. Copie de novo ou crie outra.' : e.status === 404 || e.status === 403 ? `A chave não abre ${REPO}. Confira o nome e se ele foi escolhido em “Only select repositories”.` : 'Não consegui falar com o GitHub. Verifique a internet.'); }
  if (!r.private) throw Error('O repositório do progresso não está privado. Nada foi enviado.');
  const outros = await pede(`${API}/user/repos?visibility=private&per_page=5`, { k }).catch(() => []); if (Array.isArray(outros) && outros.some(x => x.full_name.toLowerCase() !== REPO.toLowerCase())) throw Error('Essa chave abre outros repositórios seus. Por segurança, crie outra com “Only select repositories” e só esse.');
  localStorage.setItem(LN, JSON.stringify({ repo: REPO, k })); vistoJ = 0; remoto = null; if (rodando) await rodando; if (await sincroniza()) return;
  const semAcesso = sinc.estado === 'chave'; if (semAcesso) { desconecta(); throw Error('A chave só consegue ler. Crie outra com a permissão Contents em “Read and write”.'); }
}
export function desconecta() { try { localStorage.removeItem(LN); } catch { } clearTimeout(relogio); remoto = null; sha = undefined; sinc.quando = 0; avisa('local'); }

if (APP) {
  sincroniza(); addEventListener('online', () => sincroniza());
  addEventListener('visibilitychange', () => { if (document.hidden) { if (desde) sincroniza(false); } else if (Date.now() - ultima > 20000) sincroniza(); });
}
