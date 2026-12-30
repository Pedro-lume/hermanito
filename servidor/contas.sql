-- Contas do herman.ito: cada linha é uma parte do progresso de uma pessoa, e só ela lê ou grava.
create table public.progresso (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chave text not null check (chave in ('finais', 'notas', 'revisao', 'dias', 'vistos', 'cegas', 'prefs', 'aber', 'jogos', 'erros')),
  dados jsonb not null default '{}'::jsonb check (octet_length(dados::text) < 1500000),
  v bigint not null default 1,
  em timestamptz not null default now(),
  primary key (user_id, chave)
);
alter table public.progresso enable row level security;
create policy "cada um com o seu" on public.progresso for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.progresso from anon;
grant select, insert, update, delete on public.progresso to authenticated;

-- A versão sobe a cada gravação: é assim que um aparelho percebe que outro gravou antes.
create function public.progresso_versao() returns trigger language plpgsql set search_path = '' as $$
begin
  new.v := old.v + 1; new.em := now(); new.user_id := old.user_id; new.chave := old.chave; return new;
end $$;
create trigger progresso_versao before update on public.progresso for each row execute function public.progresso_versao();
alter publication supabase_realtime add table public.progresso;

-- O endereço do app é público, então há um teto de contas.
create function public.teto_de_contas() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from auth.users) >= 50 then raise exception 'limite de contas atingido'; end if; return new;
end $$;
create trigger teto_de_contas before insert on auth.users for each row execute function public.teto_de_contas();
revoke execute on function public.teto_de_contas() from public, anon, authenticated;

-- A pessoa pode apagar a própria conta e tudo o que há nela.
create function public.apaga_conta() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.apaga_conta() from public, anon;
grant execute on function public.apaga_conta() to authenticated;

-- Contas só nascem pela função criar-conta, que já as confirma. Quem tentar pelo cadastro padrão fica sem confirmação e é recusado no fim da gravação.
create function public.so_conta_confirmada() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where id = new.id and (email_confirmed_at is null or email not like '%@conta.hermanito.invalid')) then raise exception 'crie a conta pelo app'; end if; return null;
end $$;
create constraint trigger so_conta_confirmada after insert on auth.users deferrable initially deferred for each row execute function public.so_conta_confirmada();
revoke execute on function public.so_conta_confirmada() from public, anon, authenticated;
