"""Build the Android package for Makerstall.

Runs in GitHub Actions. It asks PWABuilder's packaging service for a signed package that opens
https://juw12.github.io/makerstall/ full screen (a Trusted Web Activity), then keeps only the APK.
The signing key comes from two repository secrets and is never written to the output folder.

Environment: KEYSTORE_B64 (PKCS12 key store, base64), KEY_PASSWORD, KEY_ALIAS.
Output: out/Makerstall.apk, out/Makerstall.apk.sha256, out/assetlinks.json
"""
import hashlib
import io
import json
import os
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://juw12.github.io"
SERVICE = "https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage"
PACKAGE = "io.github.juw12.makerstall"
PAPER = "#f6efe2"


def options(build, keystore, password, alias):
    return {
        "appVersion": "%d.0.0" % build,
        "appVersionCode": build,
        "backgroundColor": PAPER,
        "display": "standalone",
        "enableNotifications": False,
        "enableSiteSettingsShortcut": True,
        "fallbackType": "customtabs",
        "features": {"locationDelegation": {"enabled": False}, "playBilling": {"enabled": False}},
        "host": SITE,
        "iconUrl": SITE + "/makerstall/icons/icon-512.png",
        "maskableIconUrl": SITE + "/makerstall/icons/icon-512.png",
        "monochromeIconUrl": None,
        "includeSourceCode": False,
        "isChromeOSOnly": False,
        "isMetaQuest": False,
        "launcherName": "Makerstall",
        "name": "Makerstall",
        "navigationColor": PAPER,
        "navigationColorDark": PAPER,
        "navigationDividerColor": PAPER,
        "navigationDividerColorDark": PAPER,
        "orientation": "default",
        "packageId": PACKAGE,
        "shortcuts": [],
        "signing": {
            "file": "data:application/octet-stream;base64," + keystore,
            "alias": alias,
            "fullName": "Makerstall",
            "organization": "juw12",
            "organizationalUnit": "",
            "countryCode": "",
            "keyPassword": password,
            "storePassword": password,
        },
        "signingMode": "mine",
        "splashScreenFadeOutDuration": 300,
        "startUrl": "/makerstall/",
        "themeColor": PAPER,
        "themeColorDark": PAPER,
        "webManifestUrl": SITE + "/makerstall/manifest.webmanifest",
        "pwaUrl": SITE + "/makerstall/",
        "minSdkVersion": 24,
    }


def main():
    keystore = "".join(os.environ.get("KEYSTORE_B64", "").split())
    password = os.environ.get("KEY_PASSWORD", "").strip()
    alias = os.environ.get("KEY_ALIAS", "").strip() or "makerstall"
    if not keystore or not password:
        print("KEYSTORE_B64 and KEY_PASSWORD must be set")
        return 1
    build = json.loads((ROOT / "versions.json").read_text(encoding="utf-8"))["releases"][0]["build"]
    request = urllib.request.Request(
        SERVICE,
        data=json.dumps(options(build, keystore, password, alias)).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=600) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        text = error.read().decode("utf-8", "replace")
        print("The packaging service refused (%d):" % error.code)
        print(text.replace(password, "***")[:3000])
        return 1
    out = ROOT / "out"
    out.mkdir(exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(body)) as package:
        names = package.namelist()
        print("In the package:", ", ".join(names))
        apk = next(name for name in names if name.endswith(".apk"))
        data = package.read(apk)
        links = next((name for name in names if name.endswith("assetlinks.json")), None)
        if links:
            (out / "assetlinks.json").write_bytes(package.read(links))
            print(package.read(links).decode("utf-8", "replace"))
    (out / "Makerstall.apk").write_bytes(data)
    digest = hashlib.sha256(data).hexdigest()
    (out / "Makerstall.apk.sha256").write_text(digest + "  Makerstall.apk\n", encoding="utf-8")
    print("Makerstall.apk build %d, %d bytes, sha256 %s" % (build, len(data), digest))
    return 0


if __name__ == "__main__":
    sys.exit(main())
