-- Function public.discord_received_items: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.discord_received_items(p_discord_id text, p_team_id integer, p_search text DEFAULT NULL::text)
 RETURNS TABLE(item_name text, shown_name text, slot text, is_placeholder boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with typed as (
    select regexp_replace(lower(coalesce(p_search, '')), '[^a-z0-9]+', '', 'g') as word
  ),
  choices as (
    select c.*,
      regexp_replace(lower(c.shown_name), '[^a-z0-9]+', '', 'g') as shown_word,
      regexp_replace(lower(c.item_name), '[^a-z0-9]+', '', 'g') as item_word
    from public.self_received_choices(public.discord_character(p_discord_id, p_team_id)) c
  )
  select c.item_name, c.shown_name, c.slot, c.is_placeholder
  from choices c
  cross join typed t
  where case when t.word = '' then c.pick is not null
    else strpos(c.shown_word, t.word) > 0 or strpos(c.item_word, t.word) > 0 end
  order by c.pick nulls last, (t.word <> '' and strpos(c.shown_word, t.word) = 1) desc,
    array_position(array['Head', 'Neck', 'Shoulder', 'Back', 'Chest', 'Wrist', 'Hands', 'Waist', 'Legs', 'Feet',
      'Finger', 'Finger 1', 'Finger 2', 'Trinket', 'Trinket 1', 'Trinket 2', 'Weapon', 'One-Hand', 'Two-Hand',
      'Ranged', 'Off Hand', 'Held In Off-hand'], c.slot),
    c.shown_name
  limit 25
$function$;
