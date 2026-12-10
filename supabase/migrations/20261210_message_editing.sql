-- TEX CHAT upgrade: allow senders to edit their own text messages
alter table public.messages
  add column if not exists edited_at timestamptz;

drop policy if exists "Users edit own text messages" on public.messages;
create policy "Users edit own text messages"
on public.messages
for update
to authenticated
using (
  sender_id = auth.uid()
  and type = 'text'
  and public.is_conversation_member(conversation_id)
)
with check (
  sender_id = auth.uid()
  and type = 'text'
  and public.is_conversation_member(conversation_id)
);
