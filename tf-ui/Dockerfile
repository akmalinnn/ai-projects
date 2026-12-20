FROM node:22-alpine AS frontend-build

WORKDIR /frontend

COPY tf-ui-viewer-frontend/package.json tf-ui-viewer-frontend/package-lock.json ./
RUN npm ci

COPY tf-ui-viewer-frontend/ ./
RUN npm run build

FROM golang:1.25-alpine AS backend-build

WORKDIR /backend

COPY tf-ui-viewer/go.mod tf-ui-viewer/go.sum ./
RUN go mod download

COPY tf-ui-viewer/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /usr/local/bin/tf-ui-viewer ./cmd/server

FROM alpine:3.21

RUN apk add --no-cache ca-certificates

WORKDIR /app

ENV PORT=7001

COPY --from=backend-build /usr/local/bin/tf-ui-viewer /usr/local/bin/tf-ui-viewer
COPY --from=frontend-build /frontend/dist ./public

EXPOSE 7001

CMD ["tf-ui-viewer"]