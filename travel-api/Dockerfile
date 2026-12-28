FROM mcr.microsoft.com/playwright:v1.52.0-noble

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev && node -e "import('playwright-core').then(async ({ chromium }) => { const fs = await import('node:fs'); const p = chromium.executablePath(); if (!fs.existsSync(p)) { throw new Error('Missing Chromium at ' + p); } console.log('Verified Chromium:', p); })"

ENV NODE_ENV=production
ENV PORT=4010
ENV MAX_CONCURRENT_PAGES=2

EXPOSE 4010

HEALTHCHECK --interval=30s --timeout=8s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4010) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]
