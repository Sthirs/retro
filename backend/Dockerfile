# Build context: backend/
FROM rust:1.100-slim-trixie@sha256:391b75c3f92c9be38199a8c5b93a4e05394f1b33e288aac99f327706f918a578 AS build
WORKDIR /src

# Dependencies first, compiled against stub crate roots: this layer is reused
# (locally and through the CI layer cache) until Cargo.toml or Cargo.lock
# change, so a source change only recompiles the two workspace crates.
COPY Cargo.toml Cargo.lock ./
COPY migration/Cargo.toml ./migration/
RUN mkdir -p src migration/src \
    && echo 'fn main() {}' > src/main.rs \
    && touch src/lib.rs migration/src/lib.rs \
    && cargo build --release --locked --bin retro-backend \
    && rm -rf src migration/src

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

COPY migration ./migration
COPY src ./src

# COPY keeps the build context's mtimes, which can predate the stub build:
# touch the crate roots so cargo rebuilds both workspace crates.
RUN touch src/main.rs src/lib.rs migration/src/lib.rs \
    && cargo build --release --locked --bin retro-backend \
    && cp target/release/retro-backend /retro-backend

FROM gcr.io/distroless/cc-debian13:nonroot@sha256:147226966a55b5d45e282d5c504872f2b0abcc2ef2a3a7eba44f8e175f872bdd
COPY --from=build /retro-backend /usr/local/bin/retro-backend
USER nonroot
EXPOSE 3000 9090
ENTRYPOINT ["/usr/local/bin/retro-backend"]
CMD ["serve"]
