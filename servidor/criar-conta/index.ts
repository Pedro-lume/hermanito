// Cria uma conta do herman.ito com usuário e senha, já confirmada: o app não pede nem guarda e-mail.
// É pública por natureza (quem cria ainda não tem conta). Os limites ficam aqui e no teto de contas do banco.
const DOMINIO = 'conta.hermanito.invalid';
const CAB = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json' };
const diz = (status: number, error_code: string, msg = '') => new Response(JSON.stringify({ error_code, msg }), { status, headers: CAB });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CAB });
  if (req.method !== 'POST') return diz(405, 'metodo');
  let b: { usuario?: unknown; senha?: unknown }; try { b = await req.json(); } catch { return diz(400, 'formato'); }
  const u = typeof b?.usuario === 'string' ? b.usuario.trim().toLowerCase() : '', s = typeof b?.senha === 'string' ? b.senha : '';
  if (!/^[a-z0-9_-]([a-z0-9_.-]{1,22})[a-z0-9_-]$/.test(u) || u.includes('..')) return diz(422, 'usuario_invalido');
  if (s.length < 8 || s.length > 72) return diz(422, 'weak_password');
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/admin/users`, { method: 'POST', headers: { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${u}@${DOMINIO}`, password: s, email_confirm: true }) });
  const d = await r.json().catch(() => ({}));
  if (r.ok) return new Response(JSON.stringify({ ok: true }), { status: 201, headers: CAB });
  if (d.error_code === 'email_exists' || d.error_code === 'user_already_exists') return diz(409, 'user_already_exists');
  if (d.error_code === 'weak_password') return diz(422, 'weak_password');
  console.error('criar-conta', r.status, d.error_code, d.msg);
  return diz(r.status === 500 ? 503 : r.status, 'sem_vaga');
});
