-- A gap that the review before the launch found: the name of a file could hold signs that mean something in
-- an address, such as a question mark. The check of a new file then read another file, or none, and a file
-- with the wrong content stayed. So people may use only plain names, like the ones the app gives.

drop policy "user adds own files" on storage.objects;
create policy "user adds own files" on storage.objects for insert to authenticated with check (
  bucket_id = 'user-files'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and name ~ '^[^/]+/[A-Za-z0-9_-]{1,100}\.[A-Za-z0-9]{1,10}$'
  and (select private.has_open_session())
  and (select storage.operation()) = 'storage.object.upload'
);
