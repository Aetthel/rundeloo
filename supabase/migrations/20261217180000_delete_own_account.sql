-- "Delete account" in Settings. Nobody but the auth admin can delete from
-- auth.users, so this function does it for the caller and only for the caller:
-- it takes no arguments, the account is always the one of the session.
-- Everything else goes with it: public.users and every table below it
-- reference the account with ON DELETE CASCADE.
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

  -- Stripe would keep charging an account that no longer exists.
  if exists (
    select 1 from public.subscriptions
    where user_id = v_user_id
      and stripe_subscription_id is not null
      and status <> 'canceled'
  ) then
    raise exception 'active_subscription' using errcode = 'P0001';
  end if;

  delete from auth.users where id = v_user_id;
end;
$$;

-- Functions are callable by everyone by default: signed-in users only.
REVOKE ALL ON FUNCTION "public"."delete_own_account"() FROM PUBLIC, "anon";
GRANT EXECUTE ON FUNCTION "public"."delete_own_account"() TO "authenticated";
