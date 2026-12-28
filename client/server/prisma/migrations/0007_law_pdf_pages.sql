-- Rendered page images for uploaded bare-act PDFs.
-- Apply once to an existing D1 / SQLite database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0007_law_pdf_pages.sql

CREATE TABLE "LawPdfPage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lawPdfId" INTEGER NOT NULL,
    "pageNumber" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "width" INTEGER NOT NULL DEFAULT 0,
    "height" INTEGER NOT NULL DEFAULT 0,
    "size" INTEGER NOT NULL DEFAULT 0,
    "text" TEXT,
    CONSTRAINT "LawPdfPage_lawPdfId_fkey" FOREIGN KEY ("lawPdfId") REFERENCES "LawPdf"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "LawPdfPage_key_key" ON "LawPdfPage"("key");
CREATE INDEX "LawPdfPage_lawPdfId_idx" ON "LawPdfPage"("lawPdfId");
