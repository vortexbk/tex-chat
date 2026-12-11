-- TEX CHAT Upgrade 05: Pin Messages
alter table public.messages
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid references public.profiles(id) on delete set null;

drop policy if exists "Members pin messages" on public.messages;
create policy "Members pin messages"
on public.messages
for update
to authenticated
using (
  public.is_conversation_member(conversation_id)
  and (
    not exists (select 1 from public.conversations c where c.id = conversation_id and c.is_group = true)
    or exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  )
)
with check (
  public.is_conversation_member(conversation_id)
  and (
    not exists (select 1 from public.conversations c where c.id = conversation_id and c.is_group = true)
    or exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  )
);
