-- StepsTime : base Supabase pour la synchronisation PC ↔ téléphone.
-- À exécuter une fois : Supabase → SQL Editor → New query → coller → Run.
-- Le script peut être relancé sans risque.

-- Une ligne par compte : l'instantané chiffré (AES-GCM) produit dans le navigateur.
-- Supabase ne stocke qu'un texte illisible sans la phrase secrète.
create table if not exists public.sync_state (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  content    text not null,
  updated_at timestamptz not null default now()
);

-- Row Level Security : chaque compte ne voit et ne modifie que sa propre ligne.
alter table public.sync_state enable row level security;

drop policy if exists "sync_state: lecture de sa ligne" on public.sync_state;
create policy "sync_state: lecture de sa ligne" on public.sync_state
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "sync_state: création de sa ligne" on public.sync_state;
create policy "sync_state: création de sa ligne" on public.sync_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "sync_state: mise à jour de sa ligne" on public.sync_state;
create policy "sync_state: mise à jour de sa ligne" on public.sync_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "sync_state: suppression de sa ligne" on public.sync_state;
create policy "sync_state: suppression de sa ligne" on public.sync_state
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Accès par l'API : uniquement aux comptes connectés, jamais aux visiteurs anonymes.
revoke all on public.sync_state from anon;
grant select, insert, update, delete on public.sync_state to authenticated;

-- Realtime : l'autre appareil est prévenu dès qu'une modification arrive.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sync_state'
  ) then
    alter publication supabase_realtime add table public.sync_state;
  end if;
end $$;
