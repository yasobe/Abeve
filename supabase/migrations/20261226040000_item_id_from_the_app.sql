-- The app chooses the id of a new item. When an answer is lost and the person tries again, the same
-- id arrives twice and the primary key refuses the second row, so nothing is saved twice.
-- App versions that do not send an id keep the default.
grant insert (id) on public.items to authenticated;
