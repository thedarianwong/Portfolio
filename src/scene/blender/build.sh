#!/bin/sh
# Rebuild court models: build.sh <script name without .py> ...   (all of them with no arguments)
# Blender writes raw GLBs to $RAW (default /tmp/court-raw); gltf-transform welds and meshopt-compresses them into public/assets/court/.
# No textures, so no KTX2 or WebP. The scene needs GLTFLoader + MeshoptDecoder only.
set -e
export PYTHONDONTWRITEBYTECODE=1
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
RAW="${RAW:-/tmp/court-raw}"
OUT="$ROOT/public/assets/court"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mkdir -p "$RAW" "$OUT"
NAMES="$*"
[ -z "$NAMES" ] && NAMES="hoop ball jumbotron portal bowl jersey tables bench"
for n in $NAMES; do
  rm -f "$RAW"/*.glb.tmp
  "$BLENDER" --background --factory-startup --python "$HERE/$n.py" -- "$RAW" | grep EXPORT
done
cd "$ROOT"
for f in "$RAW"/*.glb; do
  b="$(basename "$f")"
  npx gltf-transform dedup "$f" "$RAW/.t1.glb" >/dev/null
  npx gltf-transform weld "$RAW/.t1.glb" "$RAW/.t2.glb" >/dev/null
  npx gltf-transform meshopt "$RAW/.t2.glb" "$OUT/$b" --level high --quantize-color 10 --quantize-normal 10 >/dev/null
  echo "$b $(wc -c < "$OUT/$b") bytes"
done
rm -f "$RAW"/.t?.glb
