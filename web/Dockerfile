# Production image of the site. Build from the web folder:
#   docker build -t sindico-web web
# nginx serves the built site and sends /api to the API container, so the browser talks to one address only.
FROM node:22-alpine AS build
WORKDIR /web
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack pnpm install --frozen-lockfile
COPY . .
RUN corepack pnpm build

FROM nginx:1.29-alpine
# Where /api goes. The defaults are the "api" container of deploy/docker-compose.prod.yml. On Azure the API
# has an address of its own: API_PUBLIC=https://<address of the API> makes the page call it directly, and
# API_UPSTREAM=https://<api host> with API_HOST=<api host> only keep nginx able to start (see docs/deploy-azure.md).
# Only variables that start with API_ are replaced in the templates, so nginx's own $variables stay as written.
ENV API_UPSTREAM=http://api:8080 \
    API_HOST='$host' \
    API_PUBLIC= \
    NGINX_ENVSUBST_FILTER=^API_
COPY nginx.conf /etc/nginx/templates/default.conf.template
# Becomes /etc/nginx/conf.d/security-headers.inc, which nginx.conf includes (it does not end in .conf, so nginx
# does not load it a second time by itself).
COPY security-headers.inc.template /etc/nginx/templates/security-headers.inc.template
COPY --from=build /web/dist /usr/share/nginx/html
# The commit the image was built from, served at /version.txt: a deploy uses it to tell the new version from the old one.
ARG VERSION=
RUN echo "$VERSION" > /usr/share/nginx/html/version.txt
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:80/healthz || exit 1
