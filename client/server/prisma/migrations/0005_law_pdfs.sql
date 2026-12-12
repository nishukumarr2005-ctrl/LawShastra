-- Original PDFs attached to legal resources.
-- Apply once to an existing D1 database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0005_law_pdfs.sql
-- Files themselves live in the LEXQUORA_PDFS KV namespace.

CREATE TABLE "LawPdf" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lawId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "label" TEXT,
    "size" INTEGER NOT NULL DEFAULT 0,
    "pageCount" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LawPdf_lawId_fkey" FOREIGN KEY ("lawId") REFERENCES "Law" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "LawPdf_key_key" ON "LawPdf"("key");
CREATE INDEX "LawPdf_lawId_idx" ON "LawPdf"("lawId");
