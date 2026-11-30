FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npx wxt prepare && npm run compile && npm run build

FROM busybox:1.37
COPY --from=build /app/.output/chrome-mv3/ /bundle/
CMD ["sh", "-ec", "test -s /bundle/manifest.json && test -s /bundle/sidepanel.html && cd /export && find . -mindepth 1 -maxdepth 1 -exec rm -rf {} + && cp -R /bundle/. ."]
