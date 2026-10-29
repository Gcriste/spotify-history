-- Column layouts become the chosen ids only, dropping the per-column `visible`
-- flag that stored every unchosen column alongside a false:
--
--   v1  {"version": 1, "columns": [{"id": "name", "visible": true}, ...]}
--   v2  {"version": 2, "columns": ["name", "favorited", ...]}
--
-- Array order already carried the column order, so keeping the `visible: true`
-- entries in place preserves each layout exactly. The reader is strict v2, so
-- this must be applied before deploying the code that expects it.
--
-- Idempotent: the version guard means a re-run matches nothing.

update table_preferences
set config = jsonb_build_object(
      'version', 2,
      'columns', coalesce((
        select jsonb_agg(entry ->> 'id' order by ordinality)
        from jsonb_array_elements(config -> 'columns')
             with ordinality as elements (entry, ordinality)
        where entry ->> 'visible' = 'true'
      ), '[]'::jsonb)
    ),
    updated_at = now()
where config ->> 'version' = '1'
  and jsonb_typeof(config -> 'columns') = 'array';
