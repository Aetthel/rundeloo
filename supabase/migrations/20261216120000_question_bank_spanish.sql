-- Question bank in both UI languages. The existing columns hold the English
-- text; the new ones hold the Spanish one. Nullable: a question without a
-- translation is shown in English.
-- Nothing else changes: the table stays read-only for users (same policy and
-- grants, which cover new columns).
ALTER TABLE "public"."question_bank"
    ADD COLUMN IF NOT EXISTS "question_es" "text",
    ADD COLUMN IF NOT EXISTS "topic_es" "text",
    ADD COLUMN IF NOT EXISTS "answer_hint_es" "text";
