FROM node:24-bookworm-slim

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json tsconfig.base.json ./
COPY --chown=node:node apps/web/package.json apps/web/
COPY --chown=node:node packages/core/package.json packages/core/
COPY --chown=node:node packages/tests/package.json packages/tests/
RUN npm ci

COPY --chown=node:node apps/web/ apps/web/
COPY --chown=node:node packages/core/ packages/core/
RUN npm run build

ENV NODE_ENV=production
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["sh", "-c", "npm --prefix /app run db:migrate && exec ../../node_modules/.bin/next start --hostname 0.0.0.0"]
