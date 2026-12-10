-- aftermeet live: events + attendees, realtime attendee wall
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  link text check (link is null or char_length(link) <= 300),
  intro text check (intro is null or char_length(intro) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists attendees_event_idx on public.attendees(event_id, created_at desc);

alter table public.events enable row level security;
alter table public.attendees enable row level security;

grant select, insert on public.events, public.attendees to anon, authenticated;

drop policy if exists "events readable" on public.events;
create policy "events readable" on public.events for select to anon, authenticated using (true);
drop policy if exists "events insertable" on public.events;
create policy "events insertable" on public.events for insert to anon, authenticated with check (char_length(name) between 1 and 80);

drop policy if exists "attendees readable" on public.attendees;
create policy "attendees readable" on public.attendees for select to anon, authenticated using (true);
drop policy if exists "attendees insertable" on public.attendees;
create policy "attendees insertable" on public.attendees for insert to anon, authenticated with check (true);

do $$ begin
  alter publication supabase_realtime add table public.attendees;
exception when duplicate_object then null; end $$;
