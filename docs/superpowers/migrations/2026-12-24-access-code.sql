-- Rename the isolation column
alter table public.clips rename column user_handle to access_code;

-- Enable RLS
alter table public.clips enable row level security;

-- Allow unauthenticated inserts
create policy "Anyone can insert"
on public.clips for insert
to anon
with check (true);

-- Read function — the only read path
create or replace function public.get_clip_by_code(p_code text)
returns setof public.clips
language sql
security definer
set search_path = public
as $$
  select *
  from public.clips
  where access_code = p_code
    and length(p_code) >= 12
  order by created_at desc;
$$;

-- Cap enforcement function — drops oldest clips when a code exceeds 50
create or replace function public.enforce_clip_cap(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips
  where access_code = p_code
    and id in (
      select id from public.clips
      where access_code = p_code
      order by created_at desc
      offset 50
    );
$$;
