const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),files=JSON.parse(fs.readFileSync(path.join(root,'release-files.json'),'utf8'));
for(const file of files){assert.ok(!path.isAbsolute(file)&&!file.split('/').includes('..'));assert.ok(fs.lstatSync(path.join(root,file)).isFile(),file);if(/\.(js|cjs)$/.test(file))new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'),'utf8'));
// v1.0: Chromium needs a numeric version; the display version (version_name) equals package.json (e.g. 1.0.0-beta.1).
assert.match(manifest.version,/^\d+(\.\d+){1,3}$/,'manifest.version must be numeric');
const displayVersion=manifest.version_name||manifest.version;assert.equal(displayVersion,require('../package.json').version);
if(manifest.version_name)assert.match(manifest.version_name,/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/,'version_name');
assert.deepEqual(manifest.permissions,['storage','sidePanel']);
assert.deepEqual(manifest.host_permissions,['https://eticket.railway.gov.bd/*','https://train.shohoz.com/*']);
assert.equal(manifest.side_panel?.default_path,'sidepanel.html');assert.ok(files.includes('extension/sidepanel.html'),'side panel page is packaged');
assert.deepEqual(manifest.content_scripts.flatMap(c=>c.matches),['https://eticket.railway.gov.bd/*','https://train.shohoz.com/*']);
assert.equal(manifest.externally_connectable,undefined);assert.equal(manifest.web_accessible_resources,undefined);
for(const script of [...manifest.content_scripts.flatMap(c=>c.js),manifest.background.service_worker])assert.ok(files.includes('extension/'+script),script);
for(const file of files.filter(f=>f.endsWith('.html'))){const html=fs.readFileSync(path.join(root,file),'utf8');for(const match of html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)){const ref=match[1];if(/^[a-z]+:/i.test(ref))continue;assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),ref)),`${file}: ${ref}`);}}
assert.ok(!files.some(f=>/node_modules|upload\/|Diagnostics|Setup\.json|\.env/i.test(f)||(/\.png$/i.test(f)&&!/^extension\/icons\/icon-\d+\.png$/.test(f))));
// Icons: every size the manifest declares must be shipped, be a PNG, and have exactly that pixel size.
const iconRefs=[...Object.entries(manifest.icons||{}),...Object.entries(manifest.action?.default_icon||{})];
assert.ok(['16','32','48','128'].every(k=>manifest.icons?.[k]),'manifest icons 16/32/48/128 are required');
for(const [size,file] of iconRefs){assert.ok(files.includes('extension/'+file),file);const png=fs.readFileSync(path.join(root,'extension',file));
  assert.equal(png.subarray(1,4).toString('latin1'),'PNG',file);assert.equal(png.readUInt32BE(16),Number(size),file);assert.equal(png.readUInt32BE(20),Number(size),file);}
// Every relative link in a packaged Markdown or HTML file must point at a file that is itself in the package, so the
// extracted source archive has no broken links (anchors are ignored; absolute URLs are not checked).
const packaged=new Set(files);let links=0;
for(const file of files.filter(f=>/\.(md|html)$/.test(f))){
  const text=fs.readFileSync(path.join(root,file),'utf8');
  const refs=file.endsWith('.md')?[...text.matchAll(/\]\(([^)\s]+)\)/g)].map(m=>m[1]):[...text.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(m=>m[1]);
  for(const raw of refs){if(/^[a-z][a-z0-9+.-]*:/i.test(raw)||raw.startsWith('#'))continue;const ref=decodeURI(raw.split('#')[0]);if(!ref)continue;
    const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),ref));links++;
    assert.ok(packaged.has(target),`${file} links to ${raw}, which is not in the release package`);}
}
const fallback=fs.readFileSync(path.join(root,'extension/assistant.js'),'utf8').match(/return m\?\.version_name\|\|m\?\.version;\}catch\{return null;\}\}\)\(\)\|\|'([^']+)'/);
assert.ok(fallback&&fallback[1]===displayVersion,'assistant.js fallback version must equal the display version');
console.log(`Checked ${files.length} release files: JavaScript syntax, manifest, resources, ${links} relative document links and archive allowlist.`);
