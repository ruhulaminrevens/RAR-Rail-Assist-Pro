# Releasing

Releases are built by GitHub Actions. Pushing a new manifest version to `main` is enough; nobody uploads a ZIP by hand.

## Checklist

1. Update the version in **both** `extension/manifest.json` and `package.json`. `npm run check` fails if they differ.
   For a pre-release (v1.0): `manifest.version` stays numeric (e.g. `0.99.1`) and `version_name` carries the display version
   (`1.0.0-beta.1`), which must equal `package.json`. Tags, release names and ZIP names use the display version; a version
   with `-beta.N` is published as a GitHub **pre-release** and never becomes "latest" (push its tag from the beta branch).
2. Update the fallback version in `extension/assistant.js`, the `||'X.Y.Z'` after `getManifest` (the display version). The panel reads the
   manifest version at runtime, and `npm run check` fails if the fallback differs from the manifest.
3. Add a section to `CHANGELOG.md` and create `docs/release-notes/vX.Y.Z.md`.
4. Run locally:
   ```bash
   npm ci && npm test && npm run check
   python3 scripts/package_extension.py   # optional local build into dist/
   ```
5. For a change that touches the Run, Continue or checkout path, run a browser check before releasing. The audit evidence pack
   has a Continue race harness (`continue-race.cjs`) for this.
6. Commit and push to `main`:
   ```bash
   git push origin main
   ```
   Pushing a tag `vX.Y.Z` yourself also works, and **Actions → Release → Run workflow** re-publishes the current
   version's assets.
7. The **Release** workflow then:
   - checks whether a release already exists for `v` + the manifest version. If it does, a branch push publishes nothing;
   - fails if the new version has no `docs/release-notes/vX.Y.Z.md`, or if a pushed tag does not match the manifest;
   - runs the tests and the source check;
   - builds `RAR-Rail-Assist-Pro-vX.Y.Z-extension.zip`, the stable-named `RAR-Rail-Assist-Pro-extension.zip` and
     `SHA256SUMS.txt`;
   - creates tag `vX.Y.Z` at that commit and the GitHub Release with `docs/release-notes/vX.Y.Z.md` as its notes, or
     updates the assets when the run comes from a tag push or a manual run.
8. Open the release page and confirm the three assets. Then check the stable link:
   `https://github.com/ruhulaminrevens/RAR-Rail-Assist-Pro/releases/latest/download/RAR-Rail-Assist-Pro-extension.zip`

## Rules

- Keep the previous release ZIP for rollback; never delete a published release.
- Never mark a change "fixed" without evidence. Keep fixture tests, mock-browser checks and live-site validation clearly separated.
- Keep the scope boundary in [SECURITY.md](../SECURITY.md) unchanged unless the owner explicitly decides otherwise.
