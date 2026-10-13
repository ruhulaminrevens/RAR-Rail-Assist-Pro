const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),files=JSON.parse(fs.readFileSync(path.join(root,'release-files.json'),'utf8'));
for(const file of files){assert.ok(!path.isAbsolute(file)&&!file.split('/').includes('..'));assert.ok(fs.lstatSync(path.join(root,file)).isFile(),file);if(/\.(js|cjs)$/.test(file))new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'),'utf8'));
assert.equal(manifest.version,require('../package.json').version);assert.deepEqual(manifest.permissions,['storage']);
assert.deepEqual(manifest.content_scripts.flatMap(c=>c.matches),['https://eticket.railway.gov.bd/*','https://train.shohoz.com/*']);
assert.equal(manifest.externally_connectable,undefined);assert.equal(manifest.web_accessible_resources,undefined);
for(const script of [...manifest.content_scripts.flatMap(c=>c.js),manifest.background.service_worker])assert.ok(files.includes('extension/'+script),script);
for(const file of files.filter(f=>f.endsWith('.html'))){const html=fs.readFileSync(path.join(root,file),'utf8');for(const match of html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)){const ref=match[1];if(/^[a-z]+:/i.test(ref))continue;assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),ref)),`${file}: ${ref}`);}}
assert.ok(!files.some(f=>/node_modules|upload\/|Diagnostics|Setup\.json|\.png$|\.env/i.test(f)));
const fallback=fs.readFileSync(path.join(root,'extension/assistant.js'),'utf8').match(/getManifest\?\.\(\)\.version;\}catch\{return null;\}\}\)\(\)\|\|'([^']+)'/);
assert.ok(fallback&&fallback[1]===manifest.version,'assistant.js fallback version must equal manifest version');
console.log(`Checked ${files.length} release files: JavaScript syntax, manifest, resources and archive allowlist.`);
