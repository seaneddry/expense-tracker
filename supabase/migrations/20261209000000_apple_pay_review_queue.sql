-- Apple Pay: entries waiting for a category, and the reminder job ----------------
-- Already applied to the live project, together with the Edge Functions in
-- supabase/functions (log-applepay, categorize, review-push). Kept here so the
-- database can be rebuilt.

-- One row per Apple Pay entry that was saved without a known category. log-applepay adds the row
-- (due about 90 seconds after the tap); review-push sends the "tap to choose a category" reminder
-- when it is due, unless the entry was categorised in the meantime, and marks it sent.
-- Server-only: RLS is on, there are no policies, and the table is revoked from anon and
-- authenticated, so only the service role can touch it.
create table if not exists public.review_queue (
  transaction_id uuid primary key references public.transactions(id) on delete cascade,
  due_at         timestamptz not null,
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.review_queue enable row level security;
revoke all on public.review_queue from anon, authenticated;

create index if not exists review_queue_pending_idx
  on public.review_queue (due_at) where sent_at is null;

-- Every minute, call review-push, but only when an entry is due a reminder.
select cron.schedule(
  'review-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://sqtfdpxhtnspdnthabwj.supabase.co/functions/v1/review-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select cron_secret from public.push_config where id = 1)),
    body    := '{}'::jsonb
  )
  where exists (
    select 1 from public.review_queue
    where sent_at is null
      and due_at <= now()
      and due_at > now() - interval '1 hour'
  );
  $$
);
