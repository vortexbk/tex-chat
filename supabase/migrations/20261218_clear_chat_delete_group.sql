-- TEX CHAT: Clear chat for one member and delete groups.
-- Run this migration once in Supabase SQL Editor.

alter table public.conversation_members
  add column if not exists cleared_at timestamptz;

create or replace function public.clear_chat_for_me(target_conversation uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  cleared_time timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  update public.conversation_members
  set cleared_at = cleared_time
  where conversation_id = target_conversation
    and user_id = auth.uid();

  if not found then
    raise exception 'You are not a member of this conversation.';
  end if;

  return cleared_time;
end;
$$;

create or replace function public.delete_group(target_conversation uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not exists (
    select 1
    from public.conversations c
    join public.conversation_members cm on cm.conversation_id = c.id
    where c.id = target_conversation
      and c.is_group = true
      and cm.user_id = auth.uid()
      and cm.role = 'owner'
  ) then
    raise exception 'Only the group owner can delete this group.';
  end if;

  delete from public.message_reads
  where conversation_id = target_conversation;

  delete from public.message_reactions
  where message_id in (
    select id from public.messages where conversation_id = target_conversation
  );

  delete from public.messages
  where conversation_id = target_conversation;

  delete from public.conversation_members
  where conversation_id = target_conversation;

  delete from public.conversations
  where id = target_conversation and is_group = true;
end;
$$;

revoke all on function public.clear_chat_for_me(uuid) from public;
revoke all on function public.delete_group(uuid) from public;
grant execute on function public.clear_chat_for_me(uuid) to authenticated;
grant execute on function public.delete_group(uuid) to authenticated;
