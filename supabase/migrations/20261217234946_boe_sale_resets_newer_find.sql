-- #1519: Record on older find puts the newer find back to Found.
--
-- Two finds of one item at one rank: the newer one is posted and sells, and
-- the guild's rule records the sale on the older find (#1518). The newer row
-- was left at Listed with nothing on the auction house. boe_record_sale now
-- takes the id of the row the officer started from; when it is Listed, the
-- same call puts it back to Found, so the sale and the reset never half
-- happen. Its boe_listings rows stay as they are (the relist history, #745):
-- the next Record Listing starts from Found as usual. Undo Sale on the older
-- find reverts that sale alone and leaves the newer find at Found.
--
-- A new argument is a new signature, hence drop and create, and the grants
-- go with the old function.
drop function public.boe_record_sale(integer, bigint, timestamptz, text);

create function public.boe_record_sale(
  p_id integer,
  p_sale_price bigint,
  p_sold_at timestamptz default null,
  p_buyer_name text default null,
  p_from_id integer default null
)
 RETURNS TABLE(sale_price bigint, finder_payout bigint, guild_cut bigint, ah_fee bigint, sale_channel text, ah_price bigint, buyer_name text, member_rate_pct integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  -- The game's fixed auction house cut (#861), verified against two real
  -- mails. Not a setting: nothing reads it but this function and the
  -- backfill that introduced the column.
  c_ah_fee_pct constant numeric := 5;
  -- Guild rule (#1593): what a guild member pays is rounded down to this,
  -- and the guild takes the difference. boe_items_member_sale_shape holds
  -- the same figure.
  c_member_round_to constant bigint := 1000;
  v_team_id integer;
  v_status text;
  v_item_name text;
  v_floor bigint;
  v_pivot bigint;
  v_rate integer;
  v_channel text;
  v_buyer text;
  v_ah bigint;
  v_paid bigint;
  v_fee bigint;
  v_payout bigint;
  v_from_team_id integer;
  v_from_status text;
  v_from_item_name text;
begin
  -- Both rows are locked up front, lowest id first, so two calls naming the
  -- same pair in opposite directions wait on each other instead of
  -- deadlocking (#1519). Without p_from_id this is the one row, as before.
  perform 1 from public.boe_items b where b.id in (p_id, p_from_id) order by b.id for update;

  select b.team_id, b.status, b.item_name into v_team_id, v_status, v_item_name
  from public.boe_items b where b.id = p_id for update;
  if not found then
    raise exception 'BoE item not found';
  end if;
  if not (v_team_id = any (public.my_guild_permission_team_ids('record_boe')) or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  if v_status <> all (array['found', 'listed']) then
    raise exception 'Cannot record a sale on a % BoE', v_status;
  end if;
  if p_sale_price is null or p_sale_price <= 0 then
    raise exception 'Sale price must be positive';
  end if;

  -- The row the officer pressed Record Sale on, when the sale goes on an
  -- older find instead (#1519). Locked and gated the same way as the sold
  -- row, before anything is written.
  if p_from_id is not null and p_from_id <> p_id then
    select b.team_id, b.status, b.item_name into v_from_team_id, v_from_status, v_from_item_name
    from public.boe_items b where b.id = p_from_id for update;
    if not found then
      raise exception 'BoE item not found';
    end if;
    if not (v_from_team_id = any (public.my_guild_permission_team_ids('record_boe')) or public.is_site_admin()) then
      raise exception 'Not authorized';
    end if;
    -- A newer find already sold, paid or retired (a stale page, a second
    -- officer) means this sale was likely recorded already: stop.
    if v_from_status <> all (array['found', 'listed']) then
      raise exception 'The find you started from is already %', v_from_status;
    end if;
    -- Only a newer find of the same item, the pair the Record Sale warning
    -- offers (olderOpenTwin in the new app): same guild, same name and
    -- track, the same rank or one not recorded, and the sold row found first.
    -- Any other row is refused, so this can never reset an unrelated listing.
    if not exists (
      select 1
      from public.boe_items s
      join public.teams st on st.id = s.team_id
      cross join public.boe_items f
      join public.teams ft on ft.id = f.team_id
      where s.id = p_id and f.id = p_from_id
        and st.guild_id = ft.guild_id
        and lower(s.item_name) = lower(f.item_name)
        and s.track is not distinct from f.track
        and (s.upgrade_rank is null or f.upgrade_rank is null or s.upgrade_rank = f.upgrade_rank)
        and s.found_at < f.found_at
    ) then
      raise exception 'A sale goes on an older find only from a newer find of the same item';
    end if;
  end if;

  if p_buyer_name is not null then
    -- Any run of whitespace, a pasted tab or line break included, becomes one
    -- space; btrim alone takes off spaces only.
    v_buyer := btrim(regexp_replace(p_buyer_name, '\s+', ' ', 'g'));
    if v_buyer = '' then
      raise exception 'Buyer name is required for a sale to a guild member';
    end if;
    if char_length(v_buyer) > 100 then
      raise exception 'Buyer name is too long (100 characters at most)';
    end if;
  end if;

  -- The finding team's guild's settings (#1647).
  select g.boe_payout_floor, g.boe_payout_pivot, g.boe_member_rate_pct into v_floor, v_pivot, v_rate
  from public.teams t join public.guilds g on g.id = t.guild_id
  where t.id = v_team_id;

  if v_buyer is null then
    -- Whole gold, half away from zero: silver and copper are ignored by
    -- decision (a 47,999 sale carries a 2,399g 95s cut in game and 2,400
    -- here), the same rounding the payout uses.
    v_channel := 'auction_house';
    v_fee := round(p_sale_price::numeric * c_ah_fee_pct / 100)::bigint;
    v_ah := null;
    v_paid := p_sale_price;
    v_rate := null;
  else
    -- Nothing went through the auction house. The buyer pays the rate of
    -- what it would have sold for there, rounded down to the thousand in
    -- whole-number arithmetic, and the cut is figured on the auction house
    -- price (#1593).
    v_channel := 'guild_member';
    v_fee := 0;
    v_ah := p_sale_price;
    v_paid := p_sale_price * v_rate / (100 * c_member_round_to) * c_member_round_to;
    if v_paid <= 0 then
      raise exception 'What they pay rounds to zero at this rate';
    end if;
  end if;

  -- Guild rule (#745 comment): 20%-of-gross or the floor, whichever is
  -- larger, rounded to the nearest gold half away from zero, and never more
  -- than what came in net of the fee (#861), so the guild is never out of
  -- pocket on a sub-floor sale. The guild keeps what is left after the fee.
  v_payout := least(v_paid - v_fee, greatest(v_floor, round(p_sale_price::numeric * v_floor / v_pivot)))::bigint;

  update public.boe_items b
  set status = 'sold',
      sold_at = coalesce(p_sold_at, now()),
      sale_price = v_paid,
      finder_payout = v_payout,
      guild_cut = v_paid - v_fee - v_payout,
      ah_fee = v_fee,
      payout_floor = v_floor,
      payout_pivot = v_pivot,
      sale_channel = v_channel,
      ah_price = v_ah,
      buyer_name = v_buyer,
      member_rate_pct = v_rate
  where b.id = p_id;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (v_team_id, auth.uid(), 'BoE Sale Recorded', 'boe_items', p_id,
    to_jsonb(case when v_channel = 'guild_member'
      then v_item_name || ' sold to ' || v_buyer || ' for ' || public.format_boe_gold(v_paid) ||
        'g (' || v_rate || '% of the auction house price ' || public.format_boe_gold(v_ah) ||
        'g, rounded down to the thousand); finder payout ' || public.format_boe_gold(v_payout) || 'g'
      else v_item_name || ' sold for ' || public.format_boe_gold(v_paid) ||
        'g; finder payout ' || public.format_boe_gold(v_payout) || 'g'
    end));

  -- Its listing just sold as the older find, so nothing of it is on the
  -- auction house. Back to Found; its boe_listings rows stay. A Found row
  -- needs nothing, and any other status is left alone.
  if v_from_status = 'listed' then
    update public.boe_items b set status = 'found' where b.id = p_from_id;

    insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
    values (v_from_team_id, auth.uid(), 'BoE Reverted', 'boe_items', p_from_id,
      to_jsonb(v_from_item_name || ': listed back to found (its sale was recorded on the older find)'));
  end if;

  return query select v_paid, v_payout, v_paid - v_fee - v_payout, v_fee,
    v_channel, v_ah, v_buyer, v_rate;
end $function$;

revoke all on function public.boe_record_sale(integer, bigint, timestamptz, text, integer) from public;
revoke execute on function public.boe_record_sale(integer, bigint, timestamptz, text, integer) from anon;
grant execute on function public.boe_record_sale(integer, bigint, timestamptz, text, integer) to authenticated;
