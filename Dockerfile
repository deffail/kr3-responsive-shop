FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
COPY internal ./internal
RUN CGO_ENABLED=0 go build -trimpath -o /out/ottisk ./cmd/ottisk

FROM alpine:3.23
WORKDIR /app
RUN mkdir /data && chown 65532:65532 /data && chmod 700 /data
COPY --from=build /out/ottisk /app/ottisk
COPY docs /app/docs
ENV OTTISK_ADDR=0.0.0.0:8080 OTTISK_DATA=/data/ottisk.sqlite
USER 65532:65532
EXPOSE 8080
CMD ["/app/ottisk"]
