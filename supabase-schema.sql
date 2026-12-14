-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor
create table if not exists public.job_applications (
  id text primary key,
  company text not null,
  role text not null,
  applied_date date,
  interview_at timestamptz,
  status text not null default 'Dilamar',
  source text,
  link text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.wa_notifications (
  id text primary key,
  sender text,
  subject text,
  ai_summary text,
  matched_keywords text,
  wa_target text,
  status text,
  created_at timestamptz default now()
);
