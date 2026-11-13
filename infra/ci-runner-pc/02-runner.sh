#!/usr/bin/env bash
# Descarga y prepara actions/runner para el usuario runner, con ganchos de limpieza. Corre como root.
set -euo pipefail
VER=2.338.2
SHA=baebf204307bac6193480852732f0aba2ae97b6c5597c244f4d5558390147c40
TGZ=actions-runner-linux-x64-${VER}.tar.gz
DIR=/home/runner/actions-runner

mkdir -p /opt/dtd-runner
curl -fsSL "https://github.com/actions/runner/releases/download/v${VER}/${TGZ}" -o "/opt/dtd-runner/${TGZ}"
echo "${SHA}  /opt/dtd-runner/${TGZ}" | sha256sum -c -

install -d -o runner -g runner "$DIR"
sudo -u runner tar -xzf "/opt/dtd-runner/${TGZ}" -C "$DIR"
"$DIR/bin/installdependencies.sh" >/dev/null

# Limpieza entre jobs: contenedores, volúmenes y redes de Docker, workspace y temporales del job.
# Las imágenes quedan (caché de Chatwoot y Postgres); las de más de 7 días sin uso se podan.
cat > /opt/dtd-runner/limpiar.sh <<'EOF'
#!/usr/bin/env bash
# Gancho de actions/runner (ACTIONS_RUNNER_HOOK_JOB_STARTED/COMPLETED). Nunca falla el job.
set -u
echo "dtd-pc: limpieza ($1)"
ids=$(docker ps -aq 2>/dev/null); [ -n "$ids" ] && docker rm -f $ids >/dev/null 2>&1
docker volume prune -af >/dev/null 2>&1
docker network prune -f >/dev/null 2>&1
docker image prune -af --filter "until=168h" >/dev/null 2>&1
docker builder prune -af --filter "until=168h" >/dev/null 2>&1
if [ "$1" = fin ]; then
  [ -n "${GITHUB_WORKSPACE:-}" ] && [ -d "$GITHUB_WORKSPACE" ] && find "$GITHUB_WORKSPACE" -mindepth 1 -delete 2>/dev/null
  [ -n "${RUNNER_TEMP:-}" ] && [ -d "$RUNNER_TEMP" ] && find "$RUNNER_TEMP" -mindepth 1 -delete 2>/dev/null
fi
exit 0
EOF
printf '#!/usr/bin/env bash\nexec /opt/dtd-runner/limpiar.sh inicio\n' > /opt/dtd-runner/hook-inicio.sh
printf '#!/usr/bin/env bash\nexec /opt/dtd-runner/limpiar.sh fin\n' > /opt/dtd-runner/hook-fin.sh
chmod 755 /opt/dtd-runner/*.sh

cat > "$DIR/.env" <<'EOF'
LANG=C.UTF-8
ACTIONS_RUNNER_HOOK_JOB_STARTED=/opt/dtd-runner/hook-inicio.sh
ACTIONS_RUNNER_HOOK_JOB_COMPLETED=/opt/dtd-runner/hook-fin.sh
EOF
chown runner:runner "$DIR/.env"
ls -la "$DIR" | head -5
