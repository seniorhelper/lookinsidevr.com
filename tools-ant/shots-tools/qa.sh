#!/bin/sh
# One QA run: take the shared Chrome lock, start a MUTED headless Chrome (CDP 9793), shoot, kill Chrome, free the lock.
# usage: qa.sh <outDir> <shots.json>   or   qa.sh - ride   (flash-safety ride check, see ridecheck.mjs)
#     (server: python -m http.server 8773 --directory <worktree>, started if not running)
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; LOCK="$ROOT/../CHROME-LOCK"; HERE="$(dirname "$0")"
n=0; while [ -e "$LOCK" ]; do n=$((n+1)); if [ $n -gt 20 ]; then echo "LOCK BUSY: $(cat "$LOCK")"; exit 9; fi; sleep 60; done
echo ant > "$LOCK"
curl -s -o /dev/null http://localhost:8773/ || (python -m http.server 8773 --directory "$ROOT" > /dev/null 2>&1 &)
("/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --mute-audio --use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=user-gesture-required \
  --remote-debugging-port=9793 --user-data-dir="$TEMP/liv-ant-chrome3" --window-size=1280,800 --no-first-run about:blank > /dev/null 2>&1 &)
sleep 4
if [ "$2" = ride ]; then node "$HERE/ridecheck.mjs"; rc=$?; else node "$HERE/shoot.mjs" "$1" "$2"; rc=$?; fi
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"name='chrome.exe'\" | Where-Object { \$_.CommandLine -like '*liv-ant-chrome3*' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1
rm -f "$LOCK"; exit $rc
