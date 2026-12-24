FROM apify/actor-node:20 AS build
WORKDIR /usr/src/app
COPY --chown=myuser:myuser package*.json tsconfig.json ./
RUN npm ci --include=dev --no-audit
COPY --chown=myuser:myuser src ./src
RUN npm run build && npm prune --omit=dev --no-audit

FROM apify/actor-node:20
WORKDIR /usr/src/app
COPY --from=build --chown=myuser:myuser /usr/src/app/node_modules ./node_modules
COPY --from=build --chown=myuser:myuser /usr/src/app/dist ./dist
COPY --chown=myuser:myuser package*.json ./
CMD ["npm", "start"]
