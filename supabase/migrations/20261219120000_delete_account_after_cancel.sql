-- A Pro plan already canceled (it ends at the period end and won't charge
-- again) no longer blocks "Delete account": waiting up to a year to erase an
-- account goes against the right to erasure. Before calling this, the app
-- ends that subscription in Stripe right away, so nothing is left running.
-- Only the subscription check changes; grants are kept by CREATE OR REPLACE.
CREATE OR REPLACE FUNCTION "public"."delete_own_account"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- A stolen or forgotten session is not enough: the password must have been
  -- typed in the last 5 minutes. Settings asks for it right before calling.
  if not exists (
    select 1
    from jsonb_array_elements(
      case jsonb_typeof(auth.jwt() -> 'amr')
        when 'array' then auth.jwt() -> 'amr'
        else '[]'::jsonb
      end
    ) as entry
    where entry ->> 'method' = 'password'
      and to_timestamp((entry ->> 'timestamp')::bigint) > now() - interval '5 minutes'
  ) then
    raise exception 'password_required' using errcode = '42501';
  end if;

  -- Stripe would keep charging an account that no longer exists: only a
  -- subscription that will renew blocks the deletion.
  if exists (
    select 1 from public.subscriptions
    where user_id = v_user_id
      and stripe_subscription_id is not null
      and status <> 'canceled'
      and not cancel_at_period_end
  ) then
    raise exception 'active_subscription' using errcode = 'P0001';
  end if;

  delete from auth.users where id = v_user_id;
end;
$$;
