#!/usr/bin/env bash
# Base del runner dtd-pc dentro de Ubuntu-24.04 (WSL). Corre como root.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

cat > /etc/wsl.conf <<'EOF'
[boot]
systemd=true

[user]
default=root

[interop]
appendWindowsPath=false

[network]
generateResolvConf=false
EOF

# El DNS que WSL tuneliza (10.255.255.254) no responde con NordVPN (NordLynx) activo en Windows, medido el
# 2026-11-13; 1.1.1.1 y 8.8.8.8 sí. Los contenedores heredan este resolv.conf. IPv4 primero: la NAT de WSL no da v6.
rm -f /etc/resolv.conf
printf 'nameserver 1.1.1.1\nnameserver 8.8.8.8\noptions timeout:2 attempts:2\n' > /etc/resolv.conf
grep -q '^precedence ::ffff:0:0/96' /etc/gai.conf || echo 'precedence ::ffff:0:0/96  100' >> /etc/gai.conf

apt-get update -q
apt-get install -yq ca-certificates curl gnupg git jq unzip zip xz-utils build-essential \
  python3 rsync procps psmisc libicu74 tzdata

# Algún paquete de arriba trae systemd-resolved y reemplaza /etc/resolv.conf por su stub (127.0.0.53). Se le dan los
# mismos DNS públicos; Docker toma de /run/systemd/resolve/resolv.conf los de verdad.
if systemctl is-active --quiet systemd-resolved; then
  mkdir -p /etc/systemd/resolved.conf.d
  printf '[Resolve]\nDNS=1.1.1.1 8.8.8.8\nFallbackDNS=1.0.0.1 8.8.4.4\nDomains=~.\n' > /etc/systemd/resolved.conf.d/dtd-runner.conf
  systemctl restart systemd-resolved
  sleep 1
fi
getent hosts download.docker.com >/dev/null

# Docker Engine desde el repo oficial de Docker
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update -q
apt-get install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Node 24 oficial de nodejs.org, verificado contra SHASUMS256
NODE_MAJOR=24
base="https://nodejs.org/dist/latest-v${NODE_MAJOR}.x"
tmp=$(mktemp -d)
curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
tarball=$(grep -oE "node-v[0-9.]+-linux-x64\.tar\.xz" "$tmp/SHASUMS256.txt" | head -1)
curl -fsSL "$base/$tarball" -o "$tmp/$tarball"
(cd "$tmp" && grep " $tarball\$" SHASUMS256.txt | sha256sum -c -)
rm -rf /opt/node && mkdir -p /opt/node
tar -xJf "$tmp/$tarball" -C /opt/node --strip-components=1
for b in node npm npx corepack; do ln -sf /opt/node/bin/$b /usr/local/bin/$b; done
rm -rf "$tmp"
corepack enable --install-directory /usr/local/bin pnpm

# Usuario runner: sin sudo, solo en el grupo docker
if ! id runner >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash runner
fi
usermod -G docker runner
id runner
node -v; docker --version
