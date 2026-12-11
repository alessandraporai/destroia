-- DestroIA: trava os dados por pessoa e cria os pedidos de acesso.
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.
-- ANTES: crie o seu usuário em Authentication → Users → Add user (aquelavilela@gmail.com, com Auto Confirm).

-- 1) Cada registro passa a ter um dono
alter table public.destroia_estado add column if not exists dono uuid;

-- 2) Seus dados atuais passam para a sua conta
update public.destroia_estado e set id = u.id::text, dono = u.id
  from auth.users u where u.email = 'aquelavilela@gmail.com' and e.id = 'alessandra';
update public.destroia_estado e set id = 'push_' || u.id::text, dono = u.id
  from auth.users u where u.email = 'aquelavilela@gmail.com' and e.id = 'push_alessandra';

-- 3) Tranca: cada pessoa só vê e altera o que é dela
alter table public.destroia_estado enable row level security;
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'destroia_estado' loop
    execute format('drop policy %I on public.destroia_estado', p.policyname);
  end loop;
end $$;
create policy "dono le"     on public.destroia_estado for select to authenticated using (dono = auth.uid());
create policy "dono cria"   on public.destroia_estado for insert to authenticated with check (dono = auth.uid());
create policy "dono altera" on public.destroia_estado for update to authenticated using (dono = auth.uid()) with check (dono = auth.uid());
create policy "dono apaga"  on public.destroia_estado for delete to authenticated using (dono = auth.uid());

-- 4) Pedidos de acesso: qualquer um pede, só você vê
create table if not exists public.destroia_pedidos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  nome text,
  email text not null,
  mensagem text,
  status text not null default 'novo'
);
alter table public.destroia_pedidos enable row level security;
drop policy if exists "qualquer um pede" on public.destroia_pedidos;
drop policy if exists "admin ve" on public.destroia_pedidos;
drop policy if exists "admin altera" on public.destroia_pedidos;
create policy "qualquer um pede" on public.destroia_pedidos for insert to anon, authenticated
  with check (status = 'novo' and length(email) between 5 and 160 and length(coalesce(nome, '')) <= 80 and length(coalesce(mensagem, '')) <= 300);
create policy "admin ve" on public.destroia_pedidos for select to authenticated
  using (auth.jwt() ->> 'email' = 'aquelavilela@gmail.com');
create policy "admin altera" on public.destroia_pedidos for update to authenticated
  using (auth.jwt() ->> 'email' = 'aquelavilela@gmail.com');

-- Conferência: deve mostrar o seu registro com o seu id
select id, dono, atualizado_em from public.destroia_estado;
