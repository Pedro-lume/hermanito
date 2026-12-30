// Contas com usuário e senha: o progresso vai para o servidor e chega aos outros aparelhos na hora.
import { S, junta, gravaLocal, sinc, aoSalvar, aoSincronizar, espera, APP, usuarioId, jogosNuvem, chaveConta } from './nucleo.js';
import { CONTA } from './config.js';

export const temContas = APP && !!CONTA.url;
const LC = chaveConta(usuarioId), CH = Object.keys(S);
let ses = null; try { ses = JSON.parse(localStorage.getItem(LC) || 'null'); } catch { }
const guardaSes = s => { ses = s; try { s ? localStorage.setItem(LC, JSON.stringify(s)) : localStorage.removeItem(LC); } catch { } };
export const conta = () => temContas ? ses?.usuario || '' : '';
const erroH = (r, d) => Object.assign(Error(d?.msg || d?.message || d?.error_description || `erro ${r.status}`), { status: r.status, codigo: d?.error_code || d?.code || d?.error });
async function http(cam, { corpo, metodo, token, cab = {} } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try { const r = await fetch(CONTA.url + cam, { method: metodo || (corpo ? 'POST' : 'GET'), cache: 'no-store', signal: c.signal, body: corpo && JSON.stringify(corpo), headers: { apikey: CONTA.chave, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo ? { 'Content-Type': 'application/json' } : {}), ...cab } }), x = await r.text(); let d = null; try { d = x ? JSON.parse(x) : null; } catch { } if (!r.ok) throw erroH(r, d); return d; }
  finally { clearTimeout(t); }
}
const sessao = (d, usuario) => ({ usuario, uid: d.user.id, acesso: d.access_token, renova: d.refresh_token, vence: Date.now() + (d.expires_in - 60) * 1000 });
let renovando = null;
async function token(forca) {
  if (!forca && Date.now() < ses.vence) return ses.acesso;
  return renovando ??= (async () => { try { const d = await http('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: ses.renova } }); guardaSes(sessao(d, ses.usuario)); fio?.token(); return ses.acesso; } catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) e.sair = true; throw e; } finally { renovando = null; } })();
}
const banco = async (cam, o = {}) => { try { return await http('/rest/v1/' + cam, { ...o, token: await token() }); } catch (e) { if (e.status !== 401) throw e; return http('/rest/v1/' + cam, { ...o, token: await token(true) }); } };

/* ---------- sincronização ---------- */
const ver = {}, env = {}; // versão de cada parte no servidor e o que ela tem
const ordena = x => Array.isArray(x) ? x.map(ordena) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ordena(x[k])])) : x, canon = x => JSON.stringify(ordena(x));
const avisa = estado => { sinc.estado = estado; aoSincronizar.forEach(f => f()); };
function recebe(l) { let mudou = false; for (const { chave: k, dados, v } of l || []) { if (!CH.includes(k)) continue; ver[k] = v; env[k] = canon(dados); const n = junta(k, S[k], dados); if (canon(n) !== canon(S[k])) { S[k] = n; mudou = true; } } if (mudou) gravaLocal(); return mudou; }
async function puxa() {
  const l = await banco('progresso?select=chave,v'), novas = l.filter(x => ver[x.chave] !== x.v).map(x => x.chave); if (!novas.length) return false;
  return recebe(await banco(`progresso?select=chave,dados,v&chave=in.(${novas.join(',')})`));
}
// Grava só as partes que mudaram, e só se ninguém gravou antes; senão junta as duas versões e tenta de novo.
async function envia() {
  for (const k of CH) for (let t = 0; t < 6; t++) {
    const agora = canon(S[k]); if (agora === (env[k] ?? '{}')) break; let l;
    if (ver[k] === undefined) try { l = await banco('progresso?select=v', { corpo: { user_id: ses.uid, chave: k, dados: S[k] }, cab: { Prefer: 'return=representation' } }); } catch (e) { if (e.status !== 409) throw e; l = []; }
    else l = await banco(`progresso?select=v&chave=eq.${k}&v=eq.${ver[k]}`, { metodo: 'PATCH', corpo: { dados: S[k] }, cab: { Prefer: 'return=representation' } });
    if (l?.length) { ver[k] = l[0].v; env[k] = agora; break; }
    const r = await banco(`progresso?select=chave,dados,v&chave=eq.${k}`); if (r.length) recebe(r); else delete ver[k]; await espera(100 + Math.random() * 300);
  }
}
let rodando = null, denovo = false, relogio, tenta = 0;
export function sincronizaConta(ler = true) {
  if (!conta()) return Promise.resolve(false); if (rodando) { denovo = denovo || ler || 'so'; return rodando; } clearTimeout(relogio);
  return rodando = (async () => {
    try { let l = ler, mudou = false; do { denovo = false; if (l) mudou = await puxa() || mudou; await envia(); l = denovo === true; } while (denovo); tenta = 0; sinc.quando = Date.now(); avisa('conta'); fio?.liga(); return true; }
    catch (e) { if (!ses) return false; if (e.sair) { avisa('chave'); return false; } avisa('falha'); relogio = setTimeout(() => sincronizaConta(), Math.min(60000, 3000 * 2 ** tenta++)); return false; }
    finally { rodando = null; }
  })();
}
aoSalvar.add(() => { if (!conta() || sinc.estado === 'chave') return; clearTimeout(relogio); relogio = setTimeout(() => sincronizaConta(false), 700); });

/* ---------- aviso na hora: o servidor avisa cada gravação; se o canal cair, confere a cada 20 s ---------- */
class Fio {
  constructor() { this.n = 0; }
  manda(event, payload, topic = this.topico) { if (this.w?.readyState === 1) this.w.send(JSON.stringify({ topic, event, payload, ref: String(++this.n), join_ref: '1' })); }
  token() { this.manda('access_token', { access_token: ses.acesso }); }
  liga() {
    if (!conta() || document.hidden || (this.w && this.w.readyState < 2)) return; this.vivo = false; this.topico = `realtime:progresso-${ses.uid}`; const w = this.w = new WebSocket(`${CONTA.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(CONTA.chave)}&vsn=1.0.0`);
    w.onopen = async () => { try { await token(); } catch { return w.close(); } this.manda('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'progresso', filter: `user_id=eq.${ses.uid}` }], private: false }, access_token: ses.acesso }); this.bate = setInterval(() => this.manda('heartbeat', {}, 'phoenix'), 25000); };
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.event === 'postgres_changes') { const r = m.payload?.data?.record; if (!r || ver[r.chave] !== r.v) { clearTimeout(this.junto); this.junto = setTimeout(() => sincronizaConta(), 120); } } if (m.topic === this.topico && m.event === 'phx_reply' && m.payload?.status === 'ok') this.vivo = true; if (m.event === 'phx_error' || m.event === 'phx_close') w.close(); };
    w.onclose = () => { clearInterval(this.bate); if (this.w === w) { this.w = null; this.vivo = false; clearTimeout(this.volta); this.volta = setTimeout(() => this.liga(), 5000); } };
  }
  desliga() { const w = this.w; this.w = null; clearTimeout(this.volta); clearInterval(this.bate); w?.close(); }
}
const fio = temContas ? new Fio() : null; export const aoVivoLigado = () => !!fio?.vivo;

/* ---------- entrar, criar, sair ---------- */
const limpa = u => u.trim().toLowerCase(), email = u => `${u}@${CONTA.dominio}`;
export function confereDados(u, s) { if (!/^[a-z0-9_.-]{3,24}$/.test(limpa(u)) || /^[.]|[.]$|[.]{2}/.test(limpa(u))) return 'O usuário precisa de 3 a 24 letras, números, ponto, hífen ou sublinhado.'; if (s.length < 8) return 'A senha precisa de pelo menos 8 caracteres.'; if (new TextEncoder().encode(s).length > 72) return 'A senha é longa demais: use até 72 caracteres.'; return ''; }
const traduz = e => e.codigo === 'sem_vaga' ? 'Não há vaga para novas contas agora.' : ['user_already_exists', 'email_exists'].includes(e.codigo) || /already registered/i.test(e.message) ? 'Esse usuário já existe. Se é você, use Entrar.' : e.codigo === 'invalid_credentials' || e.codigo === 'invalid_grant' ? 'Usuário ou senha errados.' : e.codigo === 'weak_password' ? 'Escolha uma senha mais forte.' : e.status === 429 ? 'Muitas tentativas. Espere um minuto.' : e.status ? `O servidor recusou (${e.status}). Tente de novo.` : 'Sem conexão com o servidor. Verifique a internet.';
// Devolve a sessão pronta e o progresso que já existe na conta, sem mexer em nada ainda.
export async function abreSessao(u, senha, nova) {
  u = limpa(u); try { if (nova) await http('/functions/v1/criar-conta', { corpo: { usuario: u, senha } }); const d = await http('/auth/v1/token?grant_type=password', { corpo: { email: email(u), password: senha } }); if (!d?.access_token) throw Object.assign(Error('sem sessão'), { status: 422 }); const s = sessao(d, u), l = await http('/rest/v1/progresso?select=chave,dados,v', { token: s.acesso }); return { s, l }; } catch (e) { throw Error(traduz(e)); }
}
export async function assume({ s, l }) { for (const k in ver) { delete ver[k]; delete env[k]; } guardaSes(s); for (const p of jogosNuvem().partidas || []) S.jogos[p.id] ??= { ...p, t: 1 }; recebe(l); gravaLocal(); await sincronizaConta(); }
// Entrar sem misturar com quem já treina aqui: a sessão vai para um lugar novo no aparelho.
export const guardaPara = (id, s) => { try { localStorage.setItem(chaveConta(id), JSON.stringify(s)); } catch { } };
export function saiDaConta() { const t = ses?.acesso; fio?.desliga(); guardaSes(null); for (const k in ver) { delete ver[k]; delete env[k]; } avisa('local'); if (t) http('/auth/v1/logout?scope=local', { metodo: 'POST', token: t }).catch(() => { }); }
export async function apagaConta() { await banco('rpc/apaga_conta', { corpo: {} }); fio?.desliga(); guardaSes(null); avisa('local'); }
export async function trocaSenha(s) { try { await http('/auth/v1/user', { metodo: 'PUT', corpo: { password: s }, token: await token() }); } catch (e) { throw Error(traduz(e)); } }

if (temContas) {
  sincronizaConta(); addEventListener('online', () => sincronizaConta());
  addEventListener('visibilitychange', () => { if (document.hidden) { if (conta()) sincronizaConta(false); } else { sincronizaConta(); fio.liga(); } });
  setInterval(() => { if (!document.hidden && conta() && !aoVivoLigado()) sincronizaConta(); }, 20000);
}
