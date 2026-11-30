#!/bin/sh
# start headless Chrome (SwiftShader WebGL) for tools/shot.mjs
D="${TMPDIR:-/tmp}/liv-volcano-chrome"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --enable-webgl --ignore-gpu-blocklist --remote-debugging-port=9772 --window-size=1280,720 --user-data-dir="$D" about:blank > /dev/null 2>&1 &
