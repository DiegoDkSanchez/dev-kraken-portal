# Keep this tag aligned with @playwright/test in package.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /app/e2e
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV E2E_ARTIFACTS_DIR=/artifacts
CMD ["npm", "test"]
