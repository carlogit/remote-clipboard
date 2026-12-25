-- Enforce 200-character maximum on clip content at the database level
alter table public.clips
  add constraint clips_content_max_length check (length(content) <= 200);
