# Only named paths are copied: Docker ignores .dockerignore when it builds from a Git address.
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
# The tag or the commit “About” shows: the CI gives them.
ARG GITHUB_REF_TYPE GITHUB_REF_NAME GITHUB_SHA
RUN npm run build:server

FROM node:26-alpine
WORKDIR /app
COPY package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
USER node
EXPOSE 8080
CMD ["node", "dist-server/main.js"]
