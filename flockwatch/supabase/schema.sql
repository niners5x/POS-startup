-- FlockWatch: user-reported cameras
-- Run this in the Supabase SQL editor for your project.

create extension if not exists "pgcrypto";

create table if not exists public.reported_cameras (
  id uuid primary key default gen_random_uuid(),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  photo_path text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists reported_cameras_created_at_idx
  on public.reported_cameras (created_at desc);

-- Cameras are reported anonymously (no auth screens in the app), so allow
-- anonymous insert + read of reports, but never allow update/delete from
-- the client -- moderation happens from the Supabase dashboard.
alter table public.reported_cameras enable row level security;

create policy "Anyone can read reported cameras"
  on public.reported_cameras for select
  to anon, authenticated
  using (true);

create policy "Anyone can report a camera"
  on public.reported_cameras for insert
  to anon, authenticated
  with check (true);

-- Storage bucket for camera report photos.
insert into storage.buckets (id, name, public)
values ('camera-photos', 'camera-photos', true)
on conflict (id) do nothing;

create policy "Anyone can view camera photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'camera-photos');

create policy "Anyone can upload camera photos"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'camera-photos');
