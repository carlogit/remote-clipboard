create or replace function public.delete_clip_by_id(p_id bigint)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips where id = p_id;
$$;

create or replace function public.delete_clips_by_code(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips where access_code = p_code;
$$;
