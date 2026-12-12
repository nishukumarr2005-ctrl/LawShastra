/**
 * Cloudflare KV bucket used to persist uploaded bare-act PDFs.
 *
 * The worker entry point injects the binding once at startup (the same pattern
 * used for the D1-backed Prisma client), because service modules cannot import
 * `cloudflare:workers` directly without breaking Node-based tests.
 */
let pdfBucket = null

export const setPdfBucket = (bucket) => {
  pdfBucket = bucket || null
}

export const getPdfBucket = () => pdfBucket
