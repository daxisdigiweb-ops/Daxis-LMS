-- Students could not submit a doubt: the app inserts and asks for the new id
-- back (INSERT ... RETURNING), and doubt_visible_to_user(id) re-queries
-- `doubts`, which cannot see the row that is still being inserted.
-- Check the row's own columns instead. Who can see what is unchanged.
alter policy p_doubts_read on public.doubts
  using (public.doubt_row_visible(tenant_id, asked_by, course_id, batch_id, assigned_teacher_id));
