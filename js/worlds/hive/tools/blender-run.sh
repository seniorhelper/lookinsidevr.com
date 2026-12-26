#!/bin/sh
# Runs one Blender script under the shared Blender lock: sh blender-run.sh build_bees.py <work dir>
L="/c/Users/zachw/Desktop/04 GAMES & HACKATHONS/LookInsideVR realism upgrade/BLENDER.lock"; until (set -C; echo hive > "$L") 2>/dev/null; do sleep 30; done; trap 'rm -f "$L"' EXIT INT TERM
"/c/Users/zachw/Tools/blender-4.5.10-windows-x64/blender.exe" -b -P "$1" -- "$2"
