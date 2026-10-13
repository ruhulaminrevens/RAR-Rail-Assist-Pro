# Releasing

Releases are built by GitHub Actions from a version tag. Nobody uploads a ZIP by hand.

## Checklist

1. Update the version in **both** `extension/manifest.json` and `package.json`. `npm run check` fails if they differ.
2. Update the visible version strings in `extension/assistant.js`: the panel header `Smart family booking · X.Y.Z` and
   `extensionVersion` in the timing environment.
3. Add a section to `CHANGELOG.md` and create `docs/release-notes/vX.Y.Z.md`.
4. Run locally:
   ```bash
   npm ci && npm test && npm run check
   python3 scripts/package_extension.py   # optional local build into dist/
   ```
5. For a change that touches the Run, Continue or checkout path, run a browser check before tagging. The v0.5.2 audit
   evidence pack has a Continue race harness for this.
6. Commit, then tag and push:
   ```bash
   git tag -a vX.Y.Z -m "RAR Rail Assist vX.Y.Z"
   git push origin main vX.Y.Z
   ```
7. The **Release** workflow then:
   - runs the tests and the source check;
   - fails if the tag is not `v` + the manifest version;
   - builds `RAR-Rail-Assist-Pro-vX.Y.Z-extension.zip`, the stable-named `RAR-Rail-Assist-Pro-extension.zip` and
     `SHA256SUMS.txt`;
   - creates the GitHub Release with `docs/release-notes/vX.Y.Z.md` as its notes, or updates the assets if the release
     already exists.
8. Open the release page and confirm the three assets. Then check the stable link:
   `https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip`

## Rules

- Keep the previous release ZIP for rollback; never delete a published release.
- Never mark a change "fixed" without evidence. Keep fixture tests, mock-browser checks and live-site validation clearly separated.
- Keep the scope boundary in [SECURITY.md](../SECURITY.md) unchanged unless the owner explicitly decides otherwise.
