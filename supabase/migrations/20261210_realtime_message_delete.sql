-- Include full old row data in realtime DELETE events.
-- This lets active group members remove deleted messages from their screens immediately.
alter table public.messages replica identity full;
