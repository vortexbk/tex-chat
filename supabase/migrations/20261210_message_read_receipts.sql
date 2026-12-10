-- TEX CHAT: message read receipts
-- Records which conversation members have opened each incoming message.

create table if not exists public.message_reads (
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index if not exists message_reads_conversation_idx
  on public.message_reads (conversation_id, message_id);

alter table public.message_reads enable row level security;

drop policy if exists "Members can view read receipts" on public.message_reads;
create policy "Members can view read receipts"
on public.message_reads for select to authenticated
using (public.is_conversation_member(conversation_id));

drop policy if exists "Members can mark incoming messages read" on public.message_reads;
create policy "Members can mark incoming messages read"
on public.message_reads for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_conversation_member(conversation_id)
  and exists (
    select 1
    from public.messages m
    where m.id = message_id
      and m.conversation_id = message_reads.conversation_id
      and m.sender_id <> auth.uid()
  )
);

-- Add the table to Realtime only if it is not already published.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'message_reads'
  ) then
    alter publication supabase_realtime add table public.message_reads;
  end if;
end $$;


-- Allow signed-in members to read receipts and insert their own rows; RLS limits each action.
grant select, insert on public.message_reads to authenticated;
