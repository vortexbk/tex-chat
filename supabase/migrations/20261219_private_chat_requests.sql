-- TEX CHAT: private/public accounts and one-to-one message requests
alter table public.profiles
  add column if not exists account_visibility text not null default 'private';

alter table public.profiles
  drop constraint if exists profiles_account_visibility_check;
alter table public.profiles
  add constraint profiles_account_visibility_check
  check (account_visibility in ('private', 'public'));

create table if not exists public.chat_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint chat_requests_not_self check (sender_id <> recipient_id)
);

create unique index if not exists chat_requests_one_pending_pair
  on public.chat_requests(sender_id, recipient_id)
  where status = 'pending';

create index if not exists chat_requests_recipient_pending
  on public.chat_requests(recipient_id, created_at desc)
  where status = 'pending';

alter table public.chat_requests enable row level security;

drop policy if exists "Users can read their own chat requests" on public.chat_requests;
create policy "Users can read their own chat requests"
  on public.chat_requests for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send chat requests" on public.chat_requests;
create policy "Users can send chat requests"
  on public.chat_requests for insert to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.profiles p
      where p.id = recipient_id and coalesce(p.account_visibility, 'private') = 'private'
    )
  );

create or replace function public.respond_to_chat_request(
  target_request uuid,
  accept_request boolean
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  request_row public.chat_requests%rowtype;
  new_conversation uuid;
  sender_name text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select * into request_row
  from public.chat_requests
  where id = target_request and recipient_id = auth.uid()
  for update;

  if not found then
    raise exception 'Chat request not found.';
  end if;

  if request_row.status <> 'pending' then
    raise exception 'This request has already been handled.';
  end if;

  if not accept_request then
    update public.chat_requests
      set status = 'declined', responded_at = now()
      where id = target_request;
    return null;
  end if;

  select display_name into sender_name
  from public.profiles where id = request_row.sender_id;

  insert into public.conversations (title, is_group, last_message)
  values (coalesce(sender_name, 'TEX CHAT member'), false, '')
  returning id into new_conversation;

  insert into public.conversation_members (conversation_id, user_id)
  values (new_conversation, request_row.sender_id),
         (new_conversation, request_row.recipient_id);

  update public.chat_requests
    set status = 'accepted', responded_at = now()
    where id = target_request;

  return new_conversation;
end;
$$;

revoke all on function public.respond_to_chat_request(uuid, boolean) from public, anon;
grant execute on function public.respond_to_chat_request(uuid, boolean) to authenticated;

grant select, insert, update, delete on public.chat_requests to authenticated;
notify pgrst, 'reload schema';
