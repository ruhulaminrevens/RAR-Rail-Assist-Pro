"""Build the installable extension ZIP (what a user downloads and loads with "Load unpacked").

Output (in dist/):
  RAR-Rail-Assist-Pro-v<version>-extension.zip   versioned asset
  RAR-Rail-Assist-Pro-extension.zip              same bytes, stable name for /releases/latest/download/
  SHA256SUMS.txt

manifest.json sits at the ZIP root, so Windows "Extract All" gives a folder that can be selected directly.
The archive is reproducible: fixed timestamps and sorted entries (override with SOURCE_DATE_EPOCH).
Standard library only; no network or account access.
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

INSTALL_NOTE = """RAR Rail Assist Pro {version} - Install / ইনস্টল

1. এই ZIP-টি সম্পূর্ণ Extract All করুন এবং folder-টি একটি স্থায়ী জায়গায় রাখুন (পরে মুছবেন না)।
2. Chrome-এ chrome://extensions অথবা Edge-এ edge://extensions খুলুন।
3. Developer mode চালু করুন। আগে থেকে Pro থাকলে: নতুন file আগের Pro folder-এ replace → ↻ Reload → tab Refresh (Remove নয়)।
   প্রথমবার Pro: Original RAR Rail Assist বন্ধ করুন (দুটি একসাথে চালু থাকলে একই tab-এ দুটি panel হবে); settings নিজে থেকে আসে না।
4. "Load unpacked" চাপুন এবং এই folder-টি বেছে নিন (যেখানে manifest.json আছে)।
5. Railway tab Refresh করুন; toolbar-এর RAR icon চাপলে Side Panel খুলবে, সেখানে "{version}" দেখুন।

OTP, passenger information ও payment সবসময় আপনি নিজে সাইটে করবেন।
Full guide: https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro#readme

English: extract the ZIP, open chrome://extensions (or edge://extensions), enable Developer mode,
click "Load unpacked" and select the extracted folder that contains manifest.json.
"""


def main():
    manifest = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))
    numeric = manifest["version"]                      # Chromium needs a numeric version (e.g. 0.99.1)
    version = manifest.get("version_name", numeric)    # display version used for file names (e.g. 1.0.0-beta.1)
    package_version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if version != package_version:
        raise SystemExit(f"manifest version {version} != package.json version {package_version}")

    # Every file the manifest needs must exist; ship every regular file in extension/ (no symlinks).
    needed = {"manifest.json", manifest["background"]["service_worker"]}
    for script in manifest.get("content_scripts", []):
        needed.update(script.get("js", []))
        needed.update(script.get("css", []))
    needed.update(manifest.get("icons", {}).values())
    needed.update(manifest.get("action", {}).get("default_icon", {}).values())
    if manifest.get("side_panel", {}).get("default_path"):
        needed.update({manifest["side_panel"]["default_path"], "sidepanel.js", "sidepanel.css"})
    files = sorted(p for p in EXT.rglob("*") if p.is_file())
    if any(p.is_symlink() for p in EXT.rglob("*")):
        raise SystemExit("Symlinks are not allowed in extension/")
    rel = {p.relative_to(EXT).as_posix() for p in files}
    missing = sorted(needed - rel)
    if missing:
        raise SystemExit(f"Manifest references missing files: {missing}")

    epoch = int(os.environ.get("SOURCE_DATE_EPOCH", "1735689600"))  # 2025-01-01 UTC default
    stamp = time.gmtime(max(epoch, 315532800))[:6]  # ZIP cannot store dates before 1980

    DIST.mkdir(exist_ok=True)
    versioned = DIST / f"{NAME}-v{version}-extension.zip"
    stable = DIST / f"{NAME}-extension.zip"

    def add(archive, name, data):
        info = zipfile.ZipInfo(name, date_time=stamp)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        archive.writestr(info, data, compresslevel=9)

    with zipfile.ZipFile(versioned, "w") as archive:
        for path in files:
            add(archive, path.relative_to(EXT).as_posix(), path.read_bytes())
        add(archive, "INSTALL-README.txt", INSTALL_NOTE.format(version=version).encode("utf-8"))

    with zipfile.ZipFile(versioned) as archive:
        if archive.testzip() is not None:
            raise SystemExit("ZIP integrity check failed")
        names = set(archive.namelist())
        if not needed <= names:
            raise SystemExit(f"ZIP is missing: {sorted(needed - names)}")
        packed = json.loads(archive.read("manifest.json"))
        if packed["version"] != numeric or packed.get("version_name", numeric) != version:
            raise SystemExit("Packaged manifest version mismatch")

    stable.write_bytes(versioned.read_bytes())
    sums = []
    for path in (versioned, stable):
        sums.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}")
    (DIST / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")

    print(json.dumps({"version": version, "files": len(files) + 1, "zip": versioned.name,
                      "stable": stable.name, "bytes": versioned.stat().st_size,
                      "sha256": sums[0].split()[0]}))


if __name__ == "__main__":
    main()
