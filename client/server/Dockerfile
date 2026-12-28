# Production Node.js + PDF-to-HTML Conversion Service
FROM node:20-bookworm-slim

ENV NODE_ENV=production \
    PORT=5000 \
    PDF_MAX_SIZE_MB=25 \
    PDF_MAX_CONCURRENCY=2 \
    PDF_CONVERSION_TIMEOUT_MS=60000 \
    PDF_OCR_LANGUAGE=eng \
    PDF2HTMLEX_BIN=pdf2htmlEX

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-eng \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-noto-core \
    fontconfig \
    libfontconfig1 \
    libfreetype6 \
    && rm -rf /var/lib/apt/lists/*

# Optional: install pinned pdf2htmlEX release on linux/amd64 when available;
# the converter automatically falls back to the built-in pdfjs-hybrid engine if absent.
ARG TARGETARCH
ARG PDF2HTMLEX_VERSION=0.18.8.rc1
RUN if [ "$TARGETARCH" = "amd64" ]; then \
      curl -fsSL "https://github.com/pdf2htmlEX/pdf2htmlEX/releases/download/v${PDF2HTMLEX_VERSION}/pdf2htmlEX-${PDF2HTMLEX_VERSION}-master-20200630-Debian-buster-x86_64.deb" -o /tmp/pdf2htmlex.deb \
      && (apt-get update && apt-get install -y --no-install-recommends /tmp/pdf2htmlex.deb || true) \
      && rm -f /tmp/pdf2htmlex.deb && rm -rf /var/lib/apt/lists/*; \
    fi

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY prisma ./prisma
COPY src ./src

RUN npx prisma generate || true \
    && chown -R node:node /app

USER node
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:5000/api/health || exit 1

CMD ["node", "src/server.js"]
