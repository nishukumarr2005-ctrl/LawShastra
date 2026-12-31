-- Multi-tenancy: every site/workspace gets isolated rows and KV assets.
-- Existing rows are assigned to the default tenant (id = 1), so all current
-- LexQuora data and uploaded PDF/page/image keys keep working unchanged.

CREATE TABLE "Tenant" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "domain" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "plan" TEXT NOT NULL DEFAULT 'STANDARD',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");
CREATE UNIQUE INDEX "Tenant_domain_key" ON "Tenant"("domain");

INSERT INTO "Tenant" ("id", "name", "slug", "domain", "status", "plan", "isDefault", "createdAt", "updatedAt")
VALUES (1, 'LexQuora', 'lexquora', 'lexquora.in', 'ACTIVE', 'STANDARD', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Add tenantId to every tenant-scoped table (backfilled to tenant 1).
ALTER TABLE "User" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "RefreshToken" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Category" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Law" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "LawPdf" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "LawPdfPage" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Subcategory" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Chapter" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Course" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "AuditLog" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "ApiKey" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "CmsSubcategory" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Article" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Page" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Media" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Tag" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "HomepageBlock" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Banner" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "MenuItem" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "VisibilityRule" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SeoEntry" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "AdminRole" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "FeatureFlag" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SiteSetting" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "AdminActivityLog" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Notification" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Backup" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "MaintenanceTask" ADD COLUMN "tenantId" INTEGER NOT NULL DEFAULT 1;

-- Replace global unique indexes with composite (tenantId, ...) uniqueness.
DROP INDEX "User_email_key";
CREATE UNIQUE INDEX "User_tenantId_email_key" ON "User"("tenantId", "email");

DROP INDEX "Category_name_key";
DROP INDEX "Category_slug_key";
CREATE UNIQUE INDEX "Category_tenantId_name_key" ON "Category"("tenantId", "name");
CREATE UNIQUE INDEX "Category_tenantId_slug_key" ON "Category"("tenantId", "slug");

DROP INDEX "Law_slug_key";
CREATE UNIQUE INDEX "Law_tenantId_slug_key" ON "Law"("tenantId", "slug");

DROP INDEX "LawPdf_key_key";
CREATE UNIQUE INDEX "LawPdf_tenantId_key_key" ON "LawPdf"("tenantId", "key");

DROP INDEX "LawPdfPage_key_key";
CREATE UNIQUE INDEX "LawPdfPage_tenantId_key_key" ON "LawPdfPage"("tenantId", "key");

DROP INDEX "ApiKey_keyHash_key";
CREATE UNIQUE INDEX "ApiKey_tenantId_keyHash_key" ON "ApiKey"("tenantId", "keyHash");

DROP INDEX "Article_slug_key";
CREATE UNIQUE INDEX "Article_tenantId_slug_key" ON "Article"("tenantId", "slug");

DROP INDEX "Page_slug_key";
CREATE UNIQUE INDEX "Page_tenantId_slug_key" ON "Page"("tenantId", "slug");

DROP INDEX "Tag_name_key";
DROP INDEX "Tag_slug_key";
CREATE UNIQUE INDEX "Tag_tenantId_name_key" ON "Tag"("tenantId", "name");
CREATE UNIQUE INDEX "Tag_tenantId_slug_key" ON "Tag"("tenantId", "slug");

DROP INDEX "SeoEntry_path_key";
CREATE UNIQUE INDEX "SeoEntry_tenantId_path_key" ON "SeoEntry"("tenantId", "path");

DROP INDEX "AdminRole_name_key";
CREATE UNIQUE INDEX "AdminRole_tenantId_name_key" ON "AdminRole"("tenantId", "name");

DROP INDEX "FeatureFlag_key_key";
CREATE UNIQUE INDEX "FeatureFlag_tenantId_key_key" ON "FeatureFlag"("tenantId", "key");

CREATE UNIQUE INDEX "SiteSetting_tenantId_key" ON "SiteSetting"("tenantId");

-- Scoping indexes
CREATE INDEX "User_tenantId_idx" ON "User"("tenantId");
CREATE INDEX "RefreshToken_tenantId_idx" ON "RefreshToken"("tenantId");
CREATE INDEX "Category_tenantId_idx" ON "Category"("tenantId");
CREATE INDEX "Law_tenantId_idx" ON "Law"("tenantId");
CREATE INDEX "LawPdf_tenantId_idx" ON "LawPdf"("tenantId");
CREATE INDEX "LawPdfPage_tenantId_idx" ON "LawPdfPage"("tenantId");
CREATE INDEX "Subcategory_tenantId_idx" ON "Subcategory"("tenantId");
CREATE INDEX "Chapter_tenantId_idx" ON "Chapter"("tenantId");
CREATE INDEX "Course_tenantId_idx" ON "Course"("tenantId");
CREATE INDEX "AuditLog_tenantId_idx" ON "AuditLog"("tenantId");
CREATE INDEX "ApiKey_tenantId_idx" ON "ApiKey"("tenantId");
CREATE INDEX "CmsSubcategory_tenantId_idx" ON "CmsSubcategory"("tenantId");
CREATE INDEX "Article_tenantId_idx" ON "Article"("tenantId");
CREATE INDEX "Page_tenantId_idx" ON "Page"("tenantId");
CREATE INDEX "Media_tenantId_idx" ON "Media"("tenantId");
CREATE INDEX "Tag_tenantId_idx" ON "Tag"("tenantId");
CREATE INDEX "HomepageBlock_tenantId_idx" ON "HomepageBlock"("tenantId");
CREATE INDEX "Banner_tenantId_idx" ON "Banner"("tenantId");
CREATE INDEX "MenuItem_tenantId_idx" ON "MenuItem"("tenantId");
CREATE INDEX "VisibilityRule_tenantId_idx" ON "VisibilityRule"("tenantId");
CREATE INDEX "SeoEntry_tenantId_idx" ON "SeoEntry"("tenantId");
CREATE INDEX "AdminRole_tenantId_idx" ON "AdminRole"("tenantId");
CREATE INDEX "FeatureFlag_tenantId_idx" ON "FeatureFlag"("tenantId");
CREATE INDEX "SiteSetting_tenantId_idx" ON "SiteSetting"("tenantId");
CREATE INDEX "AdminActivityLog_tenantId_idx" ON "AdminActivityLog"("tenantId");
CREATE INDEX "Notification_tenantId_idx" ON "Notification"("tenantId");
CREATE INDEX "Backup_tenantId_idx" ON "Backup"("tenantId");
CREATE INDEX "MaintenanceTask_tenantId_idx" ON "MaintenanceTask"("tenantId");
