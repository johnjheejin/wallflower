# Wallflower

> Nobody stays a wallflower. Scan, and you are on the wall.

Scan a QR at an event, drop your name and one link, and appear on the live attendee wall instantly. The wall stays up after the event so people can find each other later.

Built from scratch at Supabase Builder Day Seoul (10 Dec 2026).

## Supabase
- **Database**: `events`, `attendees` tables with RLS (`supabase/schema.sql`)
- **Realtime**: the wall subscribes to `attendees` inserts (postgres_changes)

## Run
Static site in `public/`. Set your project URL and anon key in `public/config.js`, apply `supabase/schema.sql`, then serve `public/`.
