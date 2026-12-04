#!/usr/bin/env bash
# Installs the package on the emulator, opens it and keeps what it saw in out/.
# Fails when the package does not install, does not start or crashes.
set -eu
APK="${1:-out/Makerstall.apk}"
PACKAGE=io.github.juw12.makerstall

# Chrome's welcome screens would cover the site on a fresh emulator.
adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line" || true
adb shell am set-debug-app --persistent com.android.chrome || true

adb install -r "$APK"
adb shell pm list packages | grep -q "$PACKAGE"
adb shell dumpsys package "$PACKAGE" | grep -E "versionName|versionCode|minSdk" | tee out/android-version.txt

adb logcat -c
adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1
sleep 40

adb exec-out screencap -p > out/android-open.png
adb shell dumpsys activity activities | grep -E "ResumedActivity" | tee out/android-resumed.txt
adb shell pm verify-app-links --re-verify "$PACKAGE" || true
sleep 20
adb shell pm get-app-links "$PACKAGE" | tee out/android-links.txt || true
adb exec-out screencap -p > out/android-later.png

adb logcat -d > out/android-logcat.txt
if grep -A 3 "FATAL EXCEPTION" out/android-logcat.txt | grep -q "$PACKAGE"; then
  echo "The app crashed:"
  grep -A 12 "FATAL EXCEPTION" out/android-logcat.txt | head -n 40
  exit 1
fi
grep -Eq "$PACKAGE|com.android.chrome" out/android-resumed.txt || { echo "Neither the app nor the browser is in front."; exit 1; }
echo "Installed, opened, no crash."
