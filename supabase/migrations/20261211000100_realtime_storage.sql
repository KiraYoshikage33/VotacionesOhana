-- Actualizaciones en directo del panel (cuando alguien vota, el panel se refresca solo)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ballots;
  end if;
end $$;

-- Carpeta pública para las fotos / vídeos / audios de los nominados que subas desde el panel
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('media', 'media', true, 52428800)
    on conflict (id) do nothing;

    create policy "media public read" on storage.objects
      for select using (bucket_id = 'media');
    create policy "media admin insert" on storage.objects
      for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
    create policy "media admin update" on storage.objects
      for update to authenticated using (bucket_id = 'media' and public.is_admin());
    create policy "media admin delete" on storage.objects
      for delete to authenticated using (bucket_id = 'media' and public.is_admin());
  end if;
end $$;
