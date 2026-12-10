-- TEX CHAT Group Admin System
-- Apply this migration in Supabase SQL Editor.

alter table public.conversations
  add column if not exists owner_id uuid references public.profiles(id) on delete set null;

alter table public.conversation_members
  add column if not exists role text not null default 'member';

alter table public.conversation_members
  drop constraint if exists conversation_members_role_check;

alter table public.conversation_members
  add constraint conversation_members_role_check
  check (role in ('owner', 'admin', 'member'));

create index if not exists conversation_members_role_idx
  on public.conversation_members (conversation_id, role);

-- A group can only be created through this function so the creator is assigned as owner.
create or replace function public.create_group(group_title text, member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_conversation_id uuid;
  member_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;
  if nullif(trim(group_title), '') is null then
    raise exception 'Group name is required.';
  end if;

  insert into public.conversations (title, is_group, last_message, owner_id)
  values (trim(group_title), true, '', auth.uid())
  returning id into new_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (new_conversation_id, auth.uid(), 'owner');

  foreach member_id in array coalesce(member_ids, array[]::uuid[]) loop
    if member_id <> auth.uid() then
      insert into public.conversation_members (conversation_id, user_id, role)
      values (new_conversation_id, member_id, 'member')
      on conflict (conversation_id, user_id) do nothing;
    end if;
  end loop;

  return new_conversation_id;
end;
$$;

create or replace function public.manage_group_role(target_conversation uuid, target_user uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
  target_role text;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if new_role not in ('admin', 'member') then raise exception 'Invalid role.'; end if;

  select role into actor_role
  from public.conversation_members
  where conversation_id = target_conversation and user_id = auth.uid();

  select role into target_role
  from public.conversation_members
  where conversation_id = target_conversation and user_id = target_user;

  if actor_role is distinct from 'owner' then raise exception 'Only the group owner can change admin roles.'; end if;
  if target_role is null or target_role = 'owner' then raise exception 'That member cannot be changed.'; end if;

  update public.conversation_members
  set role = new_role
  where conversation_id = target_conversation and user_id = target_user;
end;
$$;

create or replace function public.remove_group_member(target_conversation uuid, target_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
  target_role text;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;

  select role into actor_role from public.conversation_members
  where conversation_id = target_conversation and user_id = auth.uid();

  select role into target_role from public.conversation_members
  where conversation_id = target_conversation and user_id = target_user;

  if actor_role is null or actor_role not in ('owner', 'admin') then raise exception 'Only group admins can remove members.'; end if;
  if target_role is null or target_role = 'owner' then raise exception 'The group owner cannot be removed.'; end if;
  if target_role = 'admin' and actor_role <> 'owner' then raise exception 'Only the owner can remove another admin.'; end if;

  delete from public.conversation_members
  where conversation_id = target_conversation and user_id = target_user;
end;
$$;

create or replace function public.delete_group_message(target_message uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  message_conversation uuid;
  message_sender uuid;
  actor_role text;
  group_flag boolean;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;

  select conversation_id, sender_id into message_conversation, message_sender
  from public.messages where id = target_message;

  if message_conversation is null then raise exception 'Message not found.'; end if;

  select is_group into group_flag from public.conversations where id = message_conversation;
  select role into actor_role from public.conversation_members
  where conversation_id = message_conversation and user_id = auth.uid();

  if actor_role is null then raise exception 'You are not a member of this conversation.'; end if;
  if message_sender <> auth.uid() and not (group_flag and actor_role in ('owner', 'admin')) then
    raise exception 'You cannot delete this message.';
  end if;

  delete from public.messages where id = target_message;
end;
$$;

create or replace function public.rename_group(target_conversation uuid, new_title text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if not exists (
    select 1 from public.conversation_members
    where conversation_id = target_conversation and user_id = auth.uid()
      and role in ('owner', 'admin')
  ) then raise exception 'Only group admins can edit group information.'; end if;
  if nullif(trim(new_title), '') is null then raise exception 'Group name is required.'; end if;

  update public.conversations
  set title = trim(new_title), updated_at = now()
  where id = target_conversation and is_group = true;
end;
$$;

revoke all on function public.create_group(text, uuid[]) from public;
revoke all on function public.manage_group_role(uuid, uuid, text) from public;
revoke all on function public.remove_group_member(uuid, uuid) from public;
revoke all on function public.delete_group_message(uuid) from public;
revoke all on function public.rename_group(uuid, text) from public;

grant execute on function public.create_group(text, uuid[]) to authenticated;
grant execute on function public.manage_group_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.delete_group_message(uuid) to authenticated;
grant execute on function public.rename_group(uuid, text) to authenticated;

-- Prevent ordinary members from setting privileged roles through direct inserts.
drop policy if exists "Authenticated add membership" on public.conversation_members;
create policy "Authenticated add membership" on public.conversation_members
for insert to authenticated
with check (
  role = 'member'
  and (user_id = auth.uid() or public.is_conversation_member(conversation_id))
);

-- The owner_id can only be assigned to the currently signed-in creator.
drop policy if exists "Authenticated create conversation" on public.conversations;
create policy "Authenticated create conversation" on public.conversations
for insert to authenticated
with check (owner_id is null or owner_id = auth.uid());


-- Members may update conversation activity, but only the RPC may change group titles.
revoke update on public.conversations from authenticated;
grant update (last_message, updated_at) on public.conversations to authenticated;
