-- Dynamic CMS persistence fields
-- Applied once to existing D1 database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0003_dynamic_cms.sql

ALTER TABLE "HomepageBlock" ADD COLUMN "content" TEXT;

ALTER TABLE "Banner" ADD COLUMN "content" TEXT;
ALTER TABLE "Banner" ADD COLUMN "order" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Banner" ADD COLUMN "startAt" DATETIME;
ALTER TABLE "Banner" ADD COLUMN "endAt" DATETIME;
ALTER TABLE "Banner" ADD COLUMN "deviceTarget" TEXT NOT NULL DEFAULT 'All';

ALTER TABLE "Category" ADD COLUMN "icon" TEXT;
ALTER TABLE "Category" ADD COLUMN "image" TEXT;
ALTER TABLE "Category" ADD COLUMN "accentColor" TEXT;
ALTER TABLE "Category" ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Category" ADD COLUMN "showOnWebsite" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Category" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "Category" ADD COLUMN "parentId" INTEGER;

ALTER TABLE "SeoEntry" ADD COLUMN "image" TEXT;
ALTER TABLE "SeoEntry" ADD COLUMN "canonicalUrl" TEXT;
ALTER TABLE "SeoEntry" ADD COLUMN "nofollow" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "SiteSetting" ADD COLUMN "logoUrl" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "faviconUrl" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "address" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "analyticsId" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "maintenanceMessage" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "defaultCtaLabel" TEXT;
ALTER TABLE "SiteSetting" ADD COLUMN "defaultCtaPath" TEXT;
