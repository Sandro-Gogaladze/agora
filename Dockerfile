# Public shop MCP only: the buyer-side tools, served over HTTP (e.g. on Google Cloud Run).
# Copies just what that server needs. The admin/onboarding tools stay out; the recipes and the
# importer's page reader come along so checkout can re-check a product's live page.
# The catalog in data/ is baked in: re-import, push, and Cloud Run rebuilds.
FROM node:24-slim
WORKDIR /app
COPY package.json ./
COPY src/shop ./src/shop
COPY src/mcp ./src/mcp
COPY src/catalog ./src/catalog
COPY src/lib ./src/lib
COPY src/importer ./src/importer
COPY src/pay ./src/pay
COPY data/merchants.json ./data/merchants.json
COPY data/payments.json ./data/payments.json
COPY data/merchant-registry.json ./data/merchant-registry.json
COPY data/catalog ./data/catalog
COPY data/recipes ./data/recipes
COPY data/profiles.json ./data/profiles.json
COPY data/vocab ./data/vocab
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
CMD ["node", "src/shop/http.ts"]
