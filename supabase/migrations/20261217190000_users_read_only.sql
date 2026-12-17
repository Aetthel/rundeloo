-- public.users mirrors auth.users. Its email is unique, so a user who could
-- write someone else's address there would block that person from signing up.
-- The app only updates last_login_at.
REVOKE UPDATE ON TABLE "public"."users" FROM "authenticated";
GRANT UPDATE ("last_login_at") ON TABLE "public"."users" TO "authenticated";
