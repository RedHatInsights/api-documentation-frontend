FROM registry.access.redhat.com/ubi9/nodejs-22@sha256:3e992af3c9326c68aa20a10a92854b7c6ca132c18467f64ddc8cbb6aac976c1e AS builder

USER root

WORKDIR /usr/share/builder

COPY package.json package-lock.json tsconfig.json next.config.ts .eslintrc.json prettier.config.js proxy.mjs ./
COPY src ./src
COPY public ./public
COPY packages ./packages

RUN npm ci

RUN --mount=type=secret,id=api-documentation-frontend-sitemap/PROD_JWT_FETCH_URL \
    --mount=type=secret,id=api-documentation-frontend-sitemap/PROD_CLIENT_ID \
    --mount=type=secret,id=api-documentation-frontend-sitemap/PROD_CLIENT_SECRET \
    --mount=type=secret,id=api-documentation-frontend-sitemap/PROD_INDEX_URL \
    --mount=type=secret,id=api-documentation-frontend-sitemap/sitemap-base-url \
    sh -c 'HYDRA_SYNC_ACTIVE=true \
           JWT_FETCH_URL=$(cat /run/secrets/api-documentation-frontend-sitemap/PROD_JWT_FETCH_URL) \
           CLIENT_ID=$(cat /run/secrets/api-documentation-frontend-sitemap/PROD_CLIENT_ID) \
           CLIENT_SECRET=$(cat /run/secrets/api-documentation-frontend-sitemap/PROD_CLIENT_SECRET) \
           INDEX_URL=$(cat /run/secrets/api-documentation-frontend-sitemap/PROD_INDEX_URL) \
           SITEMAP_BASE_URL=https://developers.redhat.com/api-catalog \
           npm run sitemap'

RUN npm run build

FROM registry.access.redhat.com/ubi9/nginx-124@sha256:d85198402134830d301ac16643a95691a8cc0e40b5f79e388a84737e80c02bba

WORKDIR /usr/share/nginx

COPY --from=builder /usr/share/builder/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;", "-c", "/etc/nginx/nginx.conf"]
