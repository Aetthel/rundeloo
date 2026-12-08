-- Notes: updated_at means "last edited". Pinning, linking or storing an
-- embedding no longer moves a note to the top of the list as if edited.


-- 1. Bumps updated_at only when the title or the content changes; any other
-- update keeps the previous value (a client can't set it by hand either).
CREATE OR REPLACE FUNCTION "public"."set_note_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if new.title is distinct from old.title
     or new.content is distinct from old.content then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;

ALTER FUNCTION "public"."set_note_updated_at"() OWNER TO "postgres";

-- Trigger-only function: nobody should call it through the API.
REVOKE ALL ON FUNCTION "public"."set_note_updated_at"() FROM PUBLIC, "anon", "authenticated";


-- 2. The notes trigger uses it instead of the shared set_updated_at().
-- Every other table keeps set_updated_at().
DROP TRIGGER IF EXISTS "set_updated_at" ON "public"."notes";

CREATE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."notes"
    FOR EACH ROW EXECUTE FUNCTION "public"."set_note_updated_at"();
