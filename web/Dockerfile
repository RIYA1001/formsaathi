FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs forms.mjs index.html app.mjs language.mjs i18n.mjs styles.css ./
COPY api ./api
CMD ["node", "server.mjs"]
