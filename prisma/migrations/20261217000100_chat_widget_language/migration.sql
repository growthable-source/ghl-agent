-- ChatWidget.language — visitor-facing UI language for the widget chrome.
--   'auto' = follow the visitor's browser, 'en' / 'es' = forced.
-- Existing widgets are backfilled to 'en' so nothing changes for them
-- until an operator picks a language; new widgets default to 'auto'.
-- Idempotent and additive: the config route and PATCH tolerate the
-- column being absent, so it is safe to deploy either side of this.

ALTER TABLE "ChatWidget" ADD COLUMN IF NOT EXISTS "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "ChatWidget" ALTER COLUMN "language" SET DEFAULT 'auto';
