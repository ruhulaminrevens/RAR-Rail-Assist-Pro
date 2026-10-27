"""Build the Firefox (desktop and Android) package of the same extension, for Mozilla signing.

Output (in dist/):
  RAR-Rail-Assist-Pro-v<version>-firefox.zip   upload to addons.mozilla.org as "On your own" (unlisted);
                                               Mozilla returns a signed .xpi that Firefox for Android can install
  SHA256SUMS.txt                               this file's line is added (run after package_extension.py)

The code is identical to the Chrome / Edge package. Only manifest.json differs:
  - background: Firefox runs MV3 background scripts as an event page ("scripts"), not a service worker;
  - browser_specific_settings: a fixed add-on ID (required for signing and for updates of the same add-on),
    minimum Firefox 128 (host permissions granted at install, Android permission UI), and the data-collection
    declaration Mozilla requires from new extensions: none (nothing personal is collected or sent);
  - commands: removed (keyboard shortcuts do not exist on Android; on desktop Firefox the panel buttons remain);
  - v1.0: the native side panel is Chrome / Edge only: `side_panel`, the `sidePanel` permission and the side panel page
    files are left out, and `version_name` (Chromium-only display version) is removed. Firefox keeps the in-page panel.
Standard library only; no network or account access. Reproducible: fixed timestamps, sorted entries.
"""
import hashlib
import json
import os
import pathlib
import time
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
DIST = ROOT / "dist"
NAME = "RAR-Rail-Assist-Pro"
GECKO_ID = "rar-rail-assist-pro@nabiad.com"
MIN_FIREFOX = "128.0"


def firefox_manifest(manifest):
    m = json.loads(json.dumps(manifest))
    m["background"] = {"scripts": [manifest["background"]["service_worker"]]}
    m.pop("commands", None)
    m.pop("side_panel", None)
    m.pop("version_name", None)
    m["permissions"] = [p for p in m.get("permissions", []) if p != "sidePanel"]
    if "action" in m:
        m["action"]["default_title"] = "Show or hide RAR Rail Assist Pro"
    m["browser_specific_settings"] = {
        "gecko": {"id": GECKO_ID, "strict_min_version": MIN_FIREFOX,
                  "data_collection_permissions": {"required": ["none"]}},
        "gecko_android": {"strict_min_version": MIN_FIREFOX},
    }
    return m


def main():
    manifest = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]                      # numeric, what Firefox / AMO sees (e.g. 0.99.1)
    display = manifest.get("version_name", version)    # file name (e.g. 1.0.0-beta.1)
    package_version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if display != package_version:
        raise SystemExit(f"manifest version {display} != package.json version {package_version}")
    if any(p.is_symlink() for p in EXT.rglob("*")):
        raise SystemExit("Symlinks are not allowed in extension/")
    files = sorted(p for p in EXT.rglob("*") if p.is_file() and p.name != "manifest.json" and not p.name.startswith("sidepanel."))
    fx = firefox_manifest(manifest)
    needed = {"manifest.json", *fx["background"]["scripts"]}
    for script in fx.get("content_scripts", []):
        needed.update(script.get("js", []))
    needed.update(fx.get("icons", {}).values())
    rel = {p.relative_to(EXT).as_posix() for p in files} | {"manifest.json"}
    if needed - rel:
        raise SystemExit(f"Manifest references missing files: {sorted(needed - rel)}")

    epoch = int(os.environ.get("SOURCE_DATE_EPOCH", "1735689600"))
    stamp = time.gmtime(max(epoch, 315532800))[:6]
    DIST.mkdir(exist_ok=True)
    out = DIST / f"{NAME}-v{display}-firefox.zip"

    def add(archive, name, data):
        info = zipfile.ZipInfo(name, date_time=stamp)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        archive.writestr(info, data, compresslevel=9)

    with zipfile.ZipFile(out, "w") as archive:
        add(archive, "manifest.json", (json.dumps(fx, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
        for path in files:
            add(archive, path.relative_to(EXT).as_posix(), path.read_bytes())

    with zipfile.ZipFile(out) as archive:
        if archive.testzip() is not None:
            raise SystemExit("ZIP integrity check failed")
        packed = json.loads(archive.read("manifest.json"))
        if (packed["version"] != version or "service_worker" in packed["background"] or "side_panel" in packed
                or "version_name" in packed or "sidePanel" in packed.get("permissions", [])):
            raise SystemExit("Packaged Firefox manifest is wrong")

    digest = hashlib.sha256(out.read_bytes()).hexdigest()
    sums_path = DIST / "SHA256SUMS.txt"
    lines = [l for l in (sums_path.read_text(encoding="utf-8").splitlines() if sums_path.exists() else [])
             if not l.endswith(out.name)]
    sums_path.write_text("\n".join(lines + [f"{digest}  {out.name}"]) + "\n", encoding="utf-8")
    print(json.dumps({"version": version, "display": display, "zip": out.name, "gecko_id": GECKO_ID, "bytes": out.stat().st_size,
                      "sha256": digest}))


if __name__ == "__main__":
    main()
