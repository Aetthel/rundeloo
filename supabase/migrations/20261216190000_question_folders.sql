-- Question bank in folders. The same folders are the topics an application
-- can be tagged with, so its bank and its interview prep show what it needs.

-- 1. Fixed list. New folders go at the end (never reorder or rename).
CREATE TYPE "public"."question_folder" AS ENUM (
    'frontend',
    'javascript',
    'backend',
    'databases',
    'testing',
    'system_design',
    'about_you'
);

-- 2. Every question lives in one folder. Rows already loaded get theirs from
-- their topic, then the column becomes mandatory.
ALTER TABLE "public"."question_bank" ADD COLUMN "folder" "public"."question_folder";

UPDATE "public"."question_bank" SET "folder" = (CASE
    WHEN "question_type" = 'behavioral' THEN 'about_you'
    WHEN "question_type" = 'system_design' THEN 'system_design'
    WHEN "topic" IN ('JavaScript', 'TypeScript') THEN 'javascript'
    WHEN "topic" IN ('APIs', 'Security') THEN 'backend'
    WHEN "topic" = 'Databases' THEN 'databases'
    WHEN "topic" IN ('Testing', 'Git') THEN 'testing'
    ELSE 'frontend'
END)::"public"."question_folder";

ALTER TABLE "public"."question_bank" ALTER COLUMN "folder" SET NOT NULL;

-- 3. Topics of an application, chosen by the user. Empty means not chosen yet.
-- 'about_you' is asked everywhere, so it is never a topic. The existing
-- policies and grants of applications cover the column.
ALTER TABLE "public"."applications"
    ADD COLUMN "question_folders" "public"."question_folder"[] DEFAULT '{}' NOT NULL,
    ADD CONSTRAINT "applications_question_folders_check"
        CHECK (NOT ('about_you' = ANY ("question_folders")));
