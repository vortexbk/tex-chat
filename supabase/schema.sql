-- TEX CHAT Supabase setup
-- Run this entire file in Supabase Dashboard -> SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'TEX User',
  email text,
  online boolean not null default false,
  last_seen timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  is_group boolean not null default false,
  last_message text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_name text not null,
  text text not null default '',
  type text not null default 'text' check (type in ('text','image','file')),
  file_url text,
  file_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy "Authenticated users can read profiles" on public.profiles for select to authenticated using (true);
create policy "Users manage own profile" on public.profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Members read conversations" on public.conversations for select to authenticated
using (exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = auth.uid()));
create policy "Authenticated create conversation" on public.conversations for insert to authenticated with check (true);
create policy "Members update conversation" on public.conversations for update to authenticated
using (exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = auth.uid()))
with check (exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = auth.uid()));

create policy "Members read membership" on public.conversation_members for select to authenticated
using (exists (select 1 from public.conversation_members mine where mine.conversation_id = conversation_id and mine.user_id = auth.uid()));
create policy "Authenticated add membership" on public.conversation_members for insert to authenticated
with check (user_id = auth.uid() or exists (select 1 from public.conversation_members mine where mine.conversation_id = conversation_id and mine.user_id = auth.uid()));

create policy "Members read messages" on public.messages for select to authenticated
using (exists (select 1 from public.conversation_members cm where cm.conversation_id = conversation_id and cm.user_id = auth.uid()));
create policy "Members send messages" on public.messages for insert to authenticated
with check (sender_id = auth.uid() and exists (select 1 from public.conversation_members cm where cm.conversation_id = conversation_id and cm.user_id = auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-files', 'chat-files', false, 20971520)
on conflict (id) do nothing;

create policy "Chat members can upload files" on storage.objects for insert to authenticated
with check (bucket_id = 'chat-files' and exists (
  select 1 from public.conversation_members cm
  where cm.conversation_id::text = (storage.foldername(name))[1]
  and cm.user_id = auth.uid()
));
create policy "Chat members can read files" on storage.objects for select to authenticated
using (bucket_id = 'chat-files' and exists (
  select 1 from public.conversation_members cm
  where cm.conversation_id::text = (storage.foldername(name))[1]
  and cm.user_id = auth.uid()
));

alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.messages;
