# Stage 1: Rebuild gosu with patched Go dependencies.
FROM golang:1.27-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS gosu-builder

ENV GOTOOLCHAIN=local \
    GOPROXY=https://proxy.golang.org \
    GOSUMDB=sum.golang.org \
    GOWORK=off \
    CGO_ENABLED=0 \
    GOOS=linux \
    GOARCH=amd64

RUN apk add --no-cache git ca-certificates

WORKDIR /src/gosu

# Retrieve and verify the upstream gosu 1.20 source.
RUN git clone --depth 1 --branch 1.20 \
        https://github.com/tianon/gosu.git . \
    && test "$(git rev-parse HEAD)" = "29b939aa5bd4dc588af765b8248f6e39150d2565"

# Update the affected dependency while retaining the original user library.
RUN go get golang.org/x/sys@v0.44.0 \
        github.com/moby/sys/user@v0.4.1 \
    && go mod tidy \
    && go mod verify \
    && test "$(go list -m -f '{{.Version}}' golang.org/x/sys)" = "v0.44.0" \
    && test "$(go list -m -f '{{.Version}}' github.com/moby/sys/user)" = "v0.4.1"

# Run upstream tests and compile the replacement executable.
RUN go test -mod=readonly ./... \
    && mkdir -p /out \
    && go build -mod=readonly \
        -trimpath \
        -buildvcs=false \
        -ldflags="-s -w" \
        -o /out/gosu . \
    && /out/gosu --version \
    && go version -m /out/gosu \
    && sha256sum /out/gosu

# Stage 2: Preserve the official PostgreSQL runtime.
FROM postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325 AS runtime

# Apply available security updates to affected Alpine packages.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client krb5-libs

# Replace the original bundled gosu executable.
COPY --from=gosu-builder --chown=0:0 --chmod=0755 \
    /out/gosu /usr/local/bin/gosu

# Verify basic user-switching compatibility.
RUN test "$(command -v gosu)" = "/usr/local/bin/gosu" \
    && test "$(gosu postgres id -u)" = "70" \
    && test "$(gosu postgres id -g)" = "70"
