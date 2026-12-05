-- View counters for bare acts and articles.
-- Apply once to an existing D1 database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0004_view_counts.sql

ALTER TABLE "Law" ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Article" ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0;
