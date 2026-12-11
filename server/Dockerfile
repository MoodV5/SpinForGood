FROM node:24-bookworm-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY public ./public
COPY views ./views
RUN npm run build && npm prune --omit=dev

USER node
CMD ["sh", "-c", "npm run db:setup && exec node dist/main.js"]
