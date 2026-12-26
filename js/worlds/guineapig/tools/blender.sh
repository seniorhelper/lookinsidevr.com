#!/bin/bash
# Runs one headless Blender script while holding the shared BLENDER.lock (one Blender at a time on this PC). Test tool, not published.
#   bash js/worlds/guineapig/tools/blender.sh <script.py> [args...]
L="/c/Users/zachw/Desktop/04 GAMES & HACKATHONS/LookInsideVR realism upgrade/BLENDER.lock"; B="/c/Users/zachw/Tools/blender-4.5.10-windows-x64/blender.exe"
for i in $(seq 1 60); do if ( set -o noclobber; echo "fluffles $$" > "$L" ) 2>/dev/null; then got=1; break; fi; echo "blender lock held: $(cat "$L" 2>/dev/null)"; sleep 30; done
[ -n "$got" ] || { echo "no lock"; exit 3; }
trap 'rm -f "$L"' EXIT
S="$1"; shift; "$B" -b --factory-startup -P "$S" -- "$@" 2>&1 | grep -v -E "^(Fra:|Saved:|Blender |Color management|$)" | tail -40
