# Web Clipboard — Delete on Copy Design

**Intent:** When an item is copied (individually or via Copy All), it is deleted from Supabase. The clipboard is therefore a one-time retrieval: once copied, the clip is gone.

**Why:** Treat clips as ephemeral — retrieve once, then remove from the server so no stale data remains.

**Goals:**
- Individual copy: copy text → delete that clip from Supabase → re-render list
- Copy all: copy all clip texts joined by newlines → delete all clips for that code → re-render list
- Copy happens before delete so the user always has the content even if delete fails
- Error toast if delete fails after copy succeeds

**Non-goals:**
- Editing clips
- Restoring deleted clips
- Confirmation dialogs before deletion

**Anti-goals:**
- Clips remaining in Supabase after being copied
- Losing clipboard content if delete fails

**Constraints:**
- No custom backend server
- Delete operations must use SECURITY DEFINER functions (same pattern as reads)
- Free tier only

**Approach (chosen):**

**Database:**
- `delete_clip_by_id(p_id bigint)` — SECURITY DEFINER function, deletes one row by id
- `delete_clips_by_code(p_code text)` — SECURITY DEFINER function, deletes all rows for a code

**Frontend (`app.js`):**
- Individual copy button click: `navigator.clipboard.writeText(content)` → `supabase.rpc('delete_clip_by_id', { p_code: id })` → `showToast('Copied & deleted')` → `renderClips()`
- Copy All button click: join all clip contents with `\n` → `navigator.clipboard.writeText(allContent)` → `supabase.rpc('delete_clips_by_code', { p_code: code })` → `showToast('Copied & deleted N clips')` → `renderClips()`
- On delete error: `showToast(getErrorMessage(err))` but clipboard already has content

**Migration schema:**

```sql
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
```

**Security note:** Same as existing design — clips are isolated by access code. Anyone with the code can delete clips for that code.

**Parts:**
1. Supabase project: `delete_clip_by_id` and `delete_clips_by_code` SECURITY DEFINER functions
2. Frontend: `app.js` — modify copy handlers and Copy All handler to delete after copy

**Open decisions:**
- Toast message wording ("Copied & deleted" vs "Copied, removed from server")