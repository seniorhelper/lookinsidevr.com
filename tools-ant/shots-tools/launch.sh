#!/bin/sh
# Start the QA server (8785) and a MUTED headless Chrome (9885). Always --mute-audio: the ride plays sound.
cd "$(dirname "$0")/../.." && (python -m http.server 8785 > /dev/null 2>&1 &)
("/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --mute-audio --use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=user-gesture-required \
  --remote-debugging-port=9885 --user-data-dir="$TEMP/liv-ant-chrome" --window-size=1280,800 --no-first-run about:blank > /dev/null 2>&1 &)
