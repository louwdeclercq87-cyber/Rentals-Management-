# Stage 1: Build the React + Vite frontend
FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY src ./src
RUN npm run build

# Stage 2: Production runtime (Node 24 includes native TypeScript stripping + node:sqlite)
FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY server ./server

RUN mkdir -p /app/data

EXPOSE 8080
CMD ["node", "--no-warnings", "server/index.ts"]
