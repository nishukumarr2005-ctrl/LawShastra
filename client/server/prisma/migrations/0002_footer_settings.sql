-- Footer CMS support
-- Adds the footer column/group for menu items and a JSON config column for
-- public footer content (brand copy, newsletter, copyright, social links).
--
-- Apply once to an existing D1 database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0002_footer_settings.sql

ALTER TABLE "MenuItem" ADD COLUMN "section" TEXT NOT NULL DEFAULT 'General';

ALTER TABLE "SiteSetting" ADD COLUMN "footerConfig" TEXT;
