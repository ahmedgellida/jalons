-- Time-Out : suppression du compte depuis l'application (Paramètres → Mon compte).
-- À exécuter une fois : Supabase → SQL Editor → New query → coller → Run. Relançable sans risque.
-- Chaque utilisateur connecté ne peut supprimer que son propre compte ; ses données en ligne
-- (synchronisation, appareils et rappels) partent avec lui.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  delete from public.sync_state where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
