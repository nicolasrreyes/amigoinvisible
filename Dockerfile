# syntax=docker/dockerfile:1

# ---- Etapa de build ----
FROM node:lts-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Etapa de runtime ----
FROM node:lts-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/scripts ./scripts
ENV HOST=0.0.0.0
ENV PORT=4321
ENV DATA_DIR=/app/data
RUN mkdir -p /app/data
EXPOSE 4321
CMD ["node", "./scripts/start.mjs"]
