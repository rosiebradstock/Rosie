-- Create the votes table
create table votes (
  id bigserial primary key,
  option text not null,
  ip_address text not null unique,
  created_at timestamptz default now()
);

-- Enable Row Level Security
alter table votes enable row level security;

-- Allow anyone to insert (anon key)
create policy "Allow insert" on votes for insert with check (true);

-- Allow anyone to read votes
create policy "Allow select" on votes for select using (true);

-- Enable realtime on the votes table
alter publication supabase_realtime add table votes;
