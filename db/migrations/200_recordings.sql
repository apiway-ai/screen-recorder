-- Screen recordings. The video itself lives with Apiway (file_id) or in .data/recordings/<id> (file_id null).
-- Only adds; safe to re-run.
create table if not exists recordings (
  id text primary key,                 -- the share id in /public/v/<id>
  title text not null default '',
  mime text not null,
  bytes bigint not null default 0,
  duration_sec real,
  file_id text,
  views integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists recordings_created_idx on recordings (created_at desc);
