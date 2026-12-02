-- Bharat Darshan hardening
-- Run this in the Supabase SQL editor. Re-runnable where noted.

-- Fix 3: Avatar bucket upload limits
-- Re-runnable: updates existing bucket configuration.
update storage.buckets
set
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'avatars';

-- Fix 5b: Trip data shape/size guard
-- Re-runnable: drop constraint before adding.
alter table public.trips
  drop constraint if exists trips_data_shape_check;
alter table public.trips
  add constraint trips_data_shape_check
  check (
    jsonb_typeof(data) = 'object'
    and octet_length(data::text) <= 204800
  );

-- Fix 5b: Server-side length limit for app-written text field
-- Re-runnable: drop constraint before adding.
alter table public.saved_places
  drop constraint if exists saved_places_monument_id_length_check;
alter table public.saved_places
  add constraint saved_places_monument_id_length_check
  check (length(monument_id) <= 128);
