-- Pixel-accurate converted HTML layout for bare-act PDFs.
-- Apply once to an existing D1 / SQLite database:
--   wrangler d1 execute DB --remote --file=prisma/migrations/0006_law_pdf_html.sql

ALTER TABLE "Law" ADD COLUMN "pdfHtml" TEXT;
