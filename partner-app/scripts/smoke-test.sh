#!/usr/bin/env bash
# Installs the APK on the running emulator, opens it and checks that the login screen shows.
set -euo pipefail
mkdir -p smoke
adb install pakkinti-basket-partner.apk
adb logcat -c
adb shell am start -W -n com.pakkintibasket.partner/.MainActivity
found=""
for _ in $(seq 1 20); do
  sleep 3
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || continue
  adb pull /sdcard/ui.xml smoke/ui.xml >/dev/null
  if grep -q "Log in as" smoke/ui.xml; then found=1; break; fi
done
adb exec-out screencap -p > smoke/login.png
adb logcat -d -s AndroidRuntime:E ReactNativeJS:V > smoke/log.txt
cat smoke/log.txt
[ -n "$found" ] || { echo "The login screen did not show."; exit 1; }
echo "The login screen shows."
