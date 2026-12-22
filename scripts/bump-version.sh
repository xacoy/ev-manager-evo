#!/usr/bin/env bash
# Pone APP_VERSION en index.html con la hora REAL de Canarias (AAAAMMDDHHMM). No escribir la versión a mano.
set -e
cd "$(dirname "$0")/.."
v=$(TZ=Atlantic/Canary date +%Y%m%d%H%M)
sed -i -E "s/^(const APP_VERSION = ')[0-9]+(';)/\1$v\2/" index.html
grep -q "const APP_VERSION = '$v'" index.html || { echo "No se pudo actualizar APP_VERSION" >&2; exit 1; }
echo "APP_VERSION = $v"
