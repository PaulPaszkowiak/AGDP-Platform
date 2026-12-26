#!/usr/bin/env bash
# Synthetic acceptance test. Never point at a live database.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
tmp=$(mktemp -d)
netid=""
dbid=""
appid=""
cleanup() {
  set +e
  if [[ -n "$appid" ]]; then docker rm -fv "$appid" >/dev/null 2>&1; fi
  if [[ -n "$dbid" ]]; then docker rm -fv "$dbid" >/dev/null; fi
  if [[ -n "$netid" ]]; then docker network rm "$netid" >/dev/null; fi
  rm -f -- "$tmp"/game{1,2}.dump
  if [[ -d "$tmp/build" && ! -L "$tmp/build" ]]; then rm -rf -- "$tmp/build"; fi
  rmdir "$tmp"
}
trap cleanup EXIT
sdk=mcr.microsoft.com/dotnet/sdk:10.0.405
pg=postgres:17.12-bookworm
app=mcr.microsoft.com/dotnet/runtime:10.0
for image in "$sdk" "$pg" "$app"; do
  docker pull "$image" >/dev/null
  docker image inspect -f '{{index .RepoDigests 0}}' "$image"
done
mkdir "$tmp/build"
cp ./*.cs Transfer.csproj packages.lock.json "$tmp/build/"
docker run --rm --user "$(id -u):$(id -g)" -e DOTNET_CLI_TELEMETRY_OPTOUT -e DOTNET_NOLOGO -e HOME=/tmp -e DOTNET_CLI_HOME=/tmp -v "$tmp/build:/src" -w /src "$sdk" sh -ec 'dotnet restore --locked-mode && dotnet publish --no-restore -c Release -o /src/out -p:UseAppHost=false'
mkdir -p "$tmp/build/out/fixture"
cp fixture/*.json "$tmp/build/out/fixture/"
chmod -R a+rX "$tmp/build/out"
netid=$(docker network create --internal "agdp-$(openssl rand -hex 8)")
export POSTGRES_PASSWORD GAME1 GAME2
POSTGRES_PASSWORD=$(openssl rand -hex 32)
GAME1=$(openssl rand -hex 32)
GAME2=$(openssl rand -hex 32)
dbid=$(docker run -d --network "$netid" --network-alias db -e POSTGRES_PASSWORD "$pg")
unset POSTGRES_PASSWORD
sql() { docker exec -i "$dbid" psql -X -q -v ON_ERROR_STOP=1 -U postgres "$@"; }
ready() {
  for i in {1..60}; do
    if docker exec "$dbid" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then return; fi
    sleep 1
  done
  echo 'PostgreSQL not ready' >&2
  exit 1
}
testapp() {
  appid=$(docker create --network "$netid" --user 1654:1654 --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m --cap-drop ALL --security-opt no-new-privileges -e GAME1 -e GAME2 -v "$tmp/build/out:/test:ro" -w /test "$app" dotnet Transfer.dll "$1")
  docker start -a "$appid"
  test "$(docker inspect -f '{{.State.ExitCode}}' "$appid")" = 0
  docker rm "$appid" >/dev/null
  appid=""
}
ready
sql -Atc 'SHOW server_version'
for i in 1 2; do
  var=GAME$i
  sql <<SQL
CREATE ROLE player$i LOGIN PASSWORD '${!var}';
CREATE DATABASE game$i;
REVOKE ALL ON DATABASE game$i FROM PUBLIC;
GRANT CONNECT ON DATABASE game$i TO player$i;
SQL
  sql -d "game$i" <<SQL
CREATE TABLE state(schema_id integer NOT NULL CHECK(schema_id=1), game integer PRIMARY KEY CHECK(game=$i), seq integer NOT NULL CHECK(seq>=0), pos integer NOT NULL CHECK(abs(pos)<=seq));
GRANT SELECT, INSERT, UPDATE ON state TO player$i;
SQL
done
testapp import
docker restart "$dbid" >/dev/null
ready
testapp restart
for i in 1 2; do
  docker exec "$dbid" pg_dump -U postgres -Fc "game$i" > "$tmp/game$i.dump"
done
start=$(date +%s%3N)
for i in 1 2; do
  sql <<SQL
CREATE DATABASE copy$i;
REVOKE ALL ON DATABASE copy$i FROM PUBLIC;
GRANT CONNECT ON DATABASE copy$i TO player$i;
SQL
  docker exec -i "$dbid" pg_restore -U postgres --single-transaction -d "copy$i" < "$tmp/game$i.dump"
done
testapp restore
echo "PASS two DB restores through client health check: $(( $(date +%s%3N) - start )) ms"
