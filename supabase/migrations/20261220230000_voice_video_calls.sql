-- TEX CHAT: secure 1-to-1 voice/video call signalling
-- Apply this migration in the Supabase SQL Editor before enabling the call UI.

create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing'
    check (status in ('ringing', 'accepted', 'rejected', 'ended', 'missed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint call_sessions_distinct_users check (caller_id <> callee_id)
);

create index if not exists call_sessions_callee_status_idx
  on public.call_sessions (callee_id, status, created_at desc);
create index if not exists call_sessions_caller_status_idx
  on public.call_sessions (caller_id, status, created_at desc);

create table if not exists public.call_signals (
  id bigint generated always as identity primary key,
  call_id uuid not null references public.call_sessions(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in ('offer', 'answer', 'ice-candidate')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  constraint call_signals_distinct_users check (sender_id <> recipient_id)
);

create index if not exists call_signals_call_created_idx
  on public.call_signals (call_id, created_at);

alter table public.call_sessions enable row level security;
alter table public.call_signals enable row level security;

drop policy if exists "Call participants can read their calls" on public.call_sessions;
create policy "Call participants can read their calls"
  on public.call_sessions for select to authenticated
  using (auth.uid() = caller_id or auth.uid() = callee_id);

drop policy if exists "Conversation members can start calls" on public.call_sessions;
create policy "Conversation members can start calls"
  on public.call_sessions for insert to authenticated
  with check (
    auth.uid() = caller_id
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = call_sessions.conversation_id
        and cm.user_id = auth.uid()
    )
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = call_sessions.conversation_id
        and cm.user_id = callee_id
    )
  );

drop policy if exists "Call participants can update call status" on public.call_sessions;
create policy "Call participants can update call status"
  on public.call_sessions for update to authenticated
  using (auth.uid() = caller_id or auth.uid() = callee_id)
  with check (auth.uid() = caller_id or auth.uid() = callee_id);

drop policy if exists "Call participants can read signals" on public.call_signals;
create policy "Call participants can read signals"
  on public.call_signals for select to authenticated
  using (
    auth.uid() = sender_id or auth.uid() = recipient_id
  );

drop policy if exists "Call participants can send signals" on public.call_signals;
create policy "Call participants can send signals"
  on public.call_signals for insert to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.call_sessions cs
      where cs.id = call_signals.call_id
        and (
          (cs.caller_id = auth.uid() and cs.callee_id = call_signals.recipient_id)
          or
          (cs.callee_id = auth.uid() and cs.caller_id = call_signals.recipient_id)
        )
    )
  );

-- Realtime is used to deliver ringing events and WebRTC offer/answer/ICE signals.
do $$
begin
  alter publication supabase_realtime add table public.call_sessions;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.call_signals;
exception when duplicate_object then
  null;
end $$;
