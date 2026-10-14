"""Build the full-source (developer) archive from the exact reviewed release file list. No network or account access.
The installable extension ZIP is built separately by package_extension.py."""
import hashlib,json,pathlib,zipfile
root=pathlib.Path(__file__).resolve().parent.parent
files=json.loads((root/'release-files.json').read_text())
version=json.loads((root/'extension'/'manifest.json').read_text())['version']
destination=root.parent/f'RAR-Rail-Assist-Pro-v{version}-source.zip'
with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
    for name in files:
        source=root/name
        if source.is_symlink() or not source.is_file() or root not in source.resolve().parents:
            raise ValueError(f'Unexpected release path: {name}')
        archive.write(source,'RAR-Rail-Assist-Pro/'+name)
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist())==len(files)
print(json.dumps({'path':str(destination),'files':len(files),'bytes':destination.stat().st_size,'sha256':hashlib.sha256(destination.read_bytes()).hexdigest()}))
