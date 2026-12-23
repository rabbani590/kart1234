#!/usr/bin/env bash
# Installs the APK on the running emulator, opens it and checks that the home screen shows.
set -euo pipefail
mkdir -p smoke
adb install pakkinti-basket.apk
adb logcat -c
adb shell am start -W -n com.pakkintibasket.shop/.MainActivity
found=""
for _ in $(seq 1 20); do
  sleep 3
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || continue
  adb pull /sdcard/ui.xml smoke/ui.xml >/dev/null
  if grep -q "Order again" smoke/ui.xml; then
    found=1
    if grep -q "Shop by category" smoke/ui.xml; then echo "Products came from the live server."; break; fi
  fi
done
adb exec-out screencap -p > smoke/home.png
adb logcat -d -s AndroidRuntime:E ReactNativeJS:V > smoke/log.txt
cat smoke/log.txt
[ -n "$found" ] || { echo "The home screen did not show."; exit 1; }
grep -q "Shop by category" smoke/ui.xml || echo "::warning::The app opened, but no products came from the server."
echo "The home screen shows."

# Tapping an alert while the app is closed: Android starts the app with the message's data, as here.
adb shell am force-stop com.pakkintibasket.shop
adb shell am start -W -n com.pakkintibasket.shop/.MainActivity --es google.message_id smoke-1 --es kind offer
for _ in $(seq 1 15); do
  sleep 3
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || continue
  adb pull /sdcard/ui.xml smoke/alert.xml >/dev/null
  if grep -q 'text="Notifications"' smoke/alert.xml; then echo "A tapped alert opens its page."; exit 0; fi
done
adb exec-out screencap -p > smoke/alert.png
echo "A tapped alert did not open its page."; exit 1
