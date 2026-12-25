-- Replace enforce_clip_cap RPC with a pre-insert trigger guard.
-- Dropped enforce_clip_cap; no longer called from the frontend.

drop function if exists public.enforce_clip_cap(text);

-- Trigger function: reject insert if the code already has 50 clips.
-- Runs as SECURITY DEFINER so it can count clips despite RLS having
-- no SELECT policy for anon.
create or replace function public.check_clip_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  clip_count integer;
begin
  select count(*) into clip_count
  from public.clips
  where access_code = NEW.access_code;

  if clip_count >= 50 then
    raise exception 'Maximum of 50 clips per access code reached';
  end if;

  return new;
end;
$$;

create trigger clip_cap_trigger
before insert on public.clips
for each row
execute function public.check_clip_cap();
