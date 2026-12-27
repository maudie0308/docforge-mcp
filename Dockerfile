FROM apify/actor-node:20 AS build
USER root
WORKDIR /opt/docforge
COPY package*.json tsconfig.json ./
RUN npm ci --include=dev --no-audit
COPY src ./src
RUN npm run build

FROM apify/actor-node:20
USER root
WORKDIR /opt/docforge
RUN chown 1000:1000 /opt/docforge
USER 1000:1000
ENV HOME=/opt/docforge
COPY package*.json ./
RUN npm ci --omit=dev --no-audit && npm cache clean --force
COPY --from=build --chown=1000:1000 /opt/docforge/dist ./dist
EXPOSE 8080
CMD ["npm", "start"]
