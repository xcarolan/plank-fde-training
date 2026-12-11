// Run in order at startup. Every statement must be safe to run again, because
// they run on every start against a database that may already have them.
export const schema = [
  `create table if not exists requests (
    id uuid primary key default gen_random_uuid(),
    seq bigint generated always as identity,
    title text not null,
    details text not null default '',
    team text not null,
    priority text not null,
    status text not null default 'Open',
    created_at timestamptz not null default now()
  )`,
];
