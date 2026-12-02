-- ETA Control Room (multi-user) — initial schema.
-- Every table is private to its owner via row-level security (RLS).
-- Run once in the Supabase SQL editor (or `supabase db push`).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profile: who the user is + the details the agent uses on NDAs and replies.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  legal_name text,            -- printed + signed on NDAs
  title text,                 -- e.g. "Principal"
  company text,               -- buying entity, if any
  address text,
  phone text,
  contact_email text,         -- email shown to brokers (defaults to Gmail)
  buyer_bio text,             -- short background used in replies
  funding text,               -- e.g. "SBA 7(a) + $400K equity"
  timeline text,              -- e.g. "Close within 6 months"
  pof_path text,              -- storage path of proof-of-funds PDF
  agent_enabled boolean not null default false,  -- master switch
  auto_nda boolean not null default true,
  auto_pof boolean not null default true,
  auto_reply boolean not null default true,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One buy box per user.
create table public.buy_boxes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  industries text[] not null default '{}',
  states text[] not null default '{}',          -- 2-letter codes; empty = anywhere
  min_earnings numeric,
  max_earnings numeric,
  min_price numeric,
  max_price numeric,
  max_multiple numeric,
  min_margin numeric,                           -- fraction, 0.15 = 15%
  exclude_keywords text[] not null default '{}',
  notes text,
  updated_at timestamptz not null default now()
);

-- Listings found for the user (alert emails, pasted links, samples).
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null default 'manual',        -- alert_email | url | sample | manual
  url text,
  title text not null,
  location text,
  state text,
  industry text,
  asking numeric,
  cash_flow numeric,
  revenue numeric,
  description text,
  broker_name text,
  broker_email text,
  score int,                                    -- 0..100 vs buy box
  score_reason text,
  status text not null default 'new',           -- new | selected | reached_out | skipped | needs_you
  status_note text,
  found_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, url)
);

-- Outreach (one row per listing reached out on) — mirrors the Inquiry model.
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  name text not null,
  location text,
  state text,
  region text,
  industry text,
  stage text not null default 'Inquiry sent',   -- Inquiry sent | NDA received | NDA signed | CIM received | No response | Passed
  asking numeric,
  revenue numeric,
  sde numeric,
  ebitda numeric,
  earnings_type text,
  date_inquired date default current_date,
  date_nda_signed date,
  date_cim_received date,
  listing_url text,
  broker text,
  broker_firm text,
  broker_email text,
  broker_phone text,
  outreach_path text,
  gmail_thread_id text,
  deal_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deals (a CIM was received) — mirrors the Deal model.
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  inquiry_id uuid references public.inquiries (id) on delete set null,
  name text not null,
  location text,
  state text,
  region text,
  industry text,
  status text not null default 'New',
  asking numeric,
  earnings_2025 numeric,
  earnings_2024 numeric,
  ttm_earnings numeric,
  earnings_type text,
  revenue_2025 numeric,
  real_estate text,
  date_received date default current_date,
  next_deadline date,
  deadline_note text,
  notes text,
  description text,
  broker text,
  broker_firm text,
  broker_phone text,
  broker_email text,
  cim_path text,                 -- storage path of the CIM PDF
  cim_link text,                 -- data-room link when no PDF
  ai_summary text,
  ai_red_flags jsonb,            -- [{flag, detail, severity}]
  buy_box_score int,
  buy_box_reason text,
  gmail_thread_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.inquiries
  add constraint inquiries_deal_fk foreign key (deal_id) references public.deals (id) on delete set null;

-- Gmail connection. Server-only (no RLS policies => clients can't read tokens).
create table public.gmail_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  google_email text not null,
  refresh_token_enc text not null,   -- AES-GCM, key only in server env
  history_id text,
  last_checked_at timestamptz,
  status text not null default 'active',  -- active | error | revoked
  status_detail text,
  created_at timestamptz not null default now()
);

-- Emails the agent has seen (dedupe + audit).
create table public.emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gmail_message_id text not null,
  thread_id text,
  from_addr text,
  subject text,
  snippet text,
  received_at timestamptz,
  category text,                 -- nda | pof_request | cim | listing_alert | broker_other | ignore
  handled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, gmail_message_id)
);

-- Everything the agent did (activity log + "Needs you" queue).
create table public.actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,            -- nda_signed | pof_sent | reply_sent | cim_saved | listing_added | reach_out | needs_you | error
  status text not null default 'done',   -- done | needs_you | failed | dismissed
  summary text not null,
  detail jsonb,
  thread_id text,
  email_id uuid references public.emails (id) on delete set null,
  listing_id uuid references public.listings (id) on delete set null,
  deal_id uuid references public.deals (id) on delete set null,
  file_path text,
  created_at timestamptz not null default now()
);

create index on public.listings (user_id, found_on desc);
create index on public.inquiries (user_id, date_inquired desc);
create index on public.deals (user_id, date_received desc);
create index on public.emails (user_id, received_at desc);
create index on public.actions (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row-level security: owner-only on every user table.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.buy_boxes enable row level security;
alter table public.listings enable row level security;
alter table public.inquiries enable row level security;
alter table public.deals enable row level security;
alter table public.gmail_connections enable row level security;
alter table public.emails enable row level security;
alter table public.actions enable row level security;

create policy "own profile" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['buy_boxes','listings','inquiries','deals','emails','actions'] loop
    execute format(
      'create policy "own rows" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
-- gmail_connections: intentionally no policies (service role only).

-- New user => empty profile + buy box.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, contact_email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email);
  insert into public.buy_boxes (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Private file buckets; files live under "<user_id>/..." and only the owner
-- can read/write them.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pof',  'pof',  false, 26214400, array['application/pdf']),
  ('cims', 'cims', false, 52428800, array['application/pdf']),
  ('ndas', 'ndas', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

create policy "own files read" on storage.objects for select
  using (bucket_id in ('pof','cims','ndas') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files write" on storage.objects for insert
  with check (bucket_id in ('pof','cims','ndas') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update
  using (bucket_id in ('pof','cims','ndas') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete
  using (bucket_id in ('pof','cims','ndas') and (storage.foldername(name))[1] = auth.uid()::text);
