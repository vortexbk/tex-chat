-- TEX CHAT Moments: run once in Supabase Dashboard -> SQL Editor.
-- Moments are visible to signed-in users for 24 hours.

create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '',
  media_path text,
  background text not null default '#6656c9',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint moments_content_required check (length(trim(text)) > 0 or media_path is not null)
);

create index if not exists moments_expires_at_idx on public.moments (expires_at desc);
create index if not exists moments_user_id_idx on public.moments (user_id);

alter table public.moments enable row level security;

grant select, insert, delete on public.moments to authenticated;

drop policy if exists "Signed-in users view active moments" on public.moments;
create policy "Signed-in users view active moments"
on public.moments for select to authenticated
using (expires_at > now());

drop policy if exists "Users publish own moments" on public.moments;
create policy "Users publish own moments"
on public.moments for insert to authenticated
with check (
  user_id = auth.uid()
  and expires_at > now()
  and expires_at <= now() + interval '24 hours 1 minute'
);

drop policy if exists "Users delete own moments" on public.moments;
create policy "Users delete own moments"
on public.moments for delete to authenticated
using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('moments', 'moments', false, 10485760, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "Users upload own moment photos" on storage.objects;
create policy "Users upload own moment photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Signed-in users read moment photos" on storage.objects;
create policy "Signed-in users read moment photos"
on storage.objects for select to authenticated
using (bucket_id = 'moments');

drop policy if exists "Users delete own moment photos" on storage.objects;
create policy "Users delete own moment photos"
on storage.objects for delete to authenticated
using (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);


-- Moment likes: each signed-in user can like a Moment once.
create table if not exists public.moment_likes (
  moment_id uuid not null references public.moments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);

create index if not exists moment_likes_user_id_idx on public.moment_likes (user_id);
alter table public.moment_likes enable row level security;
grant select, insert, delete on public.moment_likes to authenticated;

drop policy if exists "Signed-in users view moment likes" on public.moment_likes;
create policy "Signed-in users view moment likes"
on public.moment_likes for select to authenticated
using (exists (select 1 from public.moments m where m.id = moment_id and m.expires_at > now()));

drop policy if exists "Users like moments as themselves" on public.moment_likes;
create policy "Users like moments as themselves"
on public.moment_likes for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.moments m where m.id = moment_id and m.expires_at > now())
);

drop policy if exists "Users remove own moment likes" on public.moment_likes;
create policy "Users remove own moment likes"
on public.moment_likes for delete to authenticated
using (user_id = auth.uid());
