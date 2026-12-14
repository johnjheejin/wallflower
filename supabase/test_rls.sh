#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

tmp=$(mktemp -d)
container=
cleanup() {
  if [[ -n $container ]]; then docker rm -f "$container" >/dev/null; fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
container=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust \
  postgres:16-alpine -c wal_level=logical)

for ((i = 0; i < 30; i++)); do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null

psql() {
  docker exec -i -e 'PGOPTIONS=-c client_min_messages=warning' "$container" \
    psql -XqAt -v ON_ERROR_STOP=1 -U postgres "$@"
}

assert_count() {
  local actual
  actual=$(psql -c "set role anon; select count(*) from public.attendees
    where event_id = (select id from public.events where slug = '$1');")
  if [[ $actual != "$2" ]]; then
    printf '%s: expected %s attendees, got %s\n' "$1" "$2" "$actual" >&2
    exit 1
  fi
}

assert_cap_error() {
  if [[ $(<"$1") != *'ERROR:  Event attendee limit reached'* ]]; then
    printf 'Expected the attendee cap error, got:\n%s\n' "$(<"$1")" >&2
    exit 1
  fi
}

psql <<'SQL'
create role anon;
create role authenticated;
create publication supabase_realtime;
SQL
psql < schema.sql
psql < schema.sql
echo 'PASS: schema applied twice'

psql <<'SQL'
set role anon;
insert into public.events (slug, name) values
  ('first', 'First event'), ('second', 'Second event'), ('concurrent', 'Concurrent event');
insert into public.attendees (event_id, name, link, intro)
values ((select id from public.events where slug = 'first'), 'First RSVP', null, null);
insert into public.attendees (event_id, name)
select id, 'Guest ' || n from public.events cross join generate_series(2, 500) n
where slug = 'first';
SQL
assert_count first 500
echo 'PASS: anon can RSVP up to 500 attendees'

if psql -c "set role anon; insert into public.attendees (event_id, name)
  select id, 'Over capacity' from public.events where slug = 'first';" 2>"$tmp/overflow"; then
  echo 'Expected the 501st RSVP to fail' >&2
  exit 1
fi
assert_cap_error "$tmp/overflow"
assert_count first 500
echo 'PASS: the 501st anon RSVP is rejected'

psql <<'SQL'
set role anon;
insert into public.attendees (event_id, name)
select id, 'Second event RSVP' from public.events where slug = 'second';
insert into public.attendees (event_id, name)
select id, 'Guest ' || n from public.events cross join generate_series(1, 498) n
where slug = 'concurrent';
SQL
assert_count second 1
echo 'PASS: anon can still RSVP to a different event'

pids=()
for ((i = 0; i < 10; i++)); do
  psql -c "set role anon; insert into public.attendees (event_id, name)
    select id, 'Concurrent guest $i' from public.events where slug = 'concurrent';
    select pg_sleep(0.25);" >"$tmp/rsvp-$i" 2>&1 &
  pids+=("$!")
done
accepted=0
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then
    accepted=$((accepted + 1))
  else
    assert_cap_error "$tmp/rsvp-$i"
  fi
done
if [[ $accepted != 2 ]]; then
  printf 'Expected 2 successful concurrent RSVPs, got %s\n' "$accepted" >&2
  exit 1
fi
assert_count concurrent 500
echo 'PASS: 10 concurrent anon RSVPs at 498 yield 2 accepted, 8 rejected, and exactly 500 attendees'
