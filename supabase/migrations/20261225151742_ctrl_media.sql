-- Optional, Supabase only. Files are publicly readable. All writes go through
-- the owner-only server endpoint. Do not add anonymous upload policies.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ctrl-media','ctrl-media',true,4194304,array['image/webp'])
on conflict(id) do nothing;
