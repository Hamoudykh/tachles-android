#!/usr/bin/env bash
# Two test versions of the app: 1 is installed on the virtual phone, 9 is the newer one it should update to.
# WEB=<address> tests against another copy of the web app than the live one.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p dist-test
npx cap sync android > /dev/null
[ -z "${WEB:-}" ] || sed -i "s#https://tachles-app.web.app#$WEB#" android/app/src/main/assets/capacitor.config.json
for v in 1 9; do
  (cd android && ./gradlew :app:assembleDebug -PversionCode=$v -PapkUrl=http://localhost:8000/Tachles.apk --console=plain -q)
  cp android/app/build/outputs/apk/debug/app-debug.apk dist-test/v$v.apk
done
npx cap sync android > /dev/null
