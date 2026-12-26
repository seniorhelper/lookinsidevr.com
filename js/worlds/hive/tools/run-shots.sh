#!/bin/sh
# waits politely for the shared Chrome lock, then takes pictures: sh run-shots.sh <outDir> <names>
cd "$(dirname "$0")/../../../.."; while [ -f ../CHROME-LOCK ]; do sleep 2; done; node tools/with-lock.mjs hive node js/worlds/hive/tools/shots.mjs http://127.0.0.1:8791 "$@"
