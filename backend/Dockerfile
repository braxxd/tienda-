# Imagen de la API (despliegue local / servidor con Docker).
# go.mod pide Go 1.25; si la imagen base es anterior, GOTOOLCHAIN=auto descarga el toolchain.
FROM golang:1.23-alpine AS build
RUN apk add --no-cache git ca-certificates
ENV GOTOOLCHAIN=auto
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY --from=build /out/api /app/api
RUN mkdir -p /data/adjuntos
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/app/api"]
