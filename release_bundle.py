"""Export a local source-only ZIP from committed Git files, with SHA-256 integrity checks.

No deployment, provider calls, browser data, bundled dependencies, or untracked files.
The manifest detects changes to an archive relative to its own records, not authenticity.
"""
import argparse
import hashlib
import io
import json
import re
import stat
import subprocess
import zipfile
from pathlib import Path, PurePosixPath

ROOT=Path(__file__).resolve().parent
LIST='release_sources.txt'
MANIFEST='SOURCE-MANIFEST.json'
MAX_FILE=5_000_000
MAX_TOTAL=20_000_000
MAX_FILES=250
SHA=re.compile(r'^[a-f0-9]{40}(?:[a-f0-9]{24})?$')
ALLOWED_ROOT={'.gitignore','.dockerignore','Dockerfile.lab','LICENSE'}
ALLOWED_EXT={'.py','.mjs','.ts','.tsx','.json','.jsonc','.md','.txt','.yaml','.ps1','.cmd','.html','.js','.css','.svg','.webmanifest','.sql'}
BUILT={'frontend/'+n+'.js' for n in ('review','format','runner','data-tools','cloud')}
BLOCKED={'node_modules','.venv','venv','reports','dist','build','__pycache__','.git','credentials','secrets'}

def git(repo,*args):
    result=subprocess.run(['git','-C',str(repo),*args],capture_output=True,timeout=45)
    if result.returncode:
        raise ValueError('Git operation failed. Use a committed CodeGuard checkout.')
    return result.stdout

def safe(name):
    if not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*',name) or len(name)>160:
        return False
    parts=name.split('/')
    if any(p in ('.','..') or p.endswith('.') or p.lower() in BLOCKED or p.lower().startswith('.env') or re.fullmatch(r'(con|prn|aux|nul|com[1-9]|lpt[1-9])',p.split('.')[0],re.I) for p in parts):return False
    if name in BUILT or re.search(r'(^|[./_-])(secret|secrets|credential|credentials|password|token|backup-export)([./_-]|$)',name,re.I):return False
    return name in ALLOWED_ROOT or name=='.vscode/tasks.json' or (
        len(parts)==1 or (len(parts)==2 and parts[0] in ('frontend','edge'))) and PurePosixPath(name).suffix.lower() in ALLOWED_EXT

def parse_sources(raw):
    names=raw.decode('utf-8').splitlines()
    if not 1<=len(names)<=MAX_FILES or len({n.casefold() for n in names})!=len(names) or not all(safe(n) for n in names):
        raise ValueError('Unsafe, duplicate, or oversized release source list.')
    required={LIST,'README.md','package.json','package-lock.json','requirements.txt','api.py','dev.mjs','frontend/index.html','frontend/sw.js','Start-CodeGuard.ps1','Verify-Windows.ps1','release_bundle.py'}
    if not required<=set(names):
        raise ValueError('Incomplete release source list.')
    return sorted(names)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def zip_member(archive,name,data):
    info=zipfile.ZipInfo(name,date_time=(1980,1,1,0,0,0))
    info.compress_type=zipfile.ZIP_DEFLATED
    info.external_attr=(stat.S_IFREG|0o644)<<16
    archive.writestr(info,data)

def checked_member(archive,info):
    if info.file_size>MAX_FILE or info.flag_bits&1 or info.is_dir():
        raise ValueError('Unexpected or oversized ZIP member.')
    mode=(info.external_attr>>16)&0o170000
    if mode not in (0,stat.S_IFREG):
        raise ValueError('ZIP contains a non-regular member.')
    return archive.read(info)

def make_bundle(repo,folder):
    repo=Path(repo);folder=Path(folder)
    commit=git(repo,'rev-parse','--verify','HEAD').decode().strip()
    if not SHA.fullmatch(commit):raise ValueError('Invalid Git commit.')
    source_raw=git(repo,'show',commit+':'+LIST)
    names=parse_sources(source_raw)
    tree={}
    for entry in git(repo,'ls-tree','-rz','--full-tree',commit).split(b'\0'):
        if not entry:continue
        meta,path=entry.split(b'\t',1)
        mode,kind,blob=meta.decode().split()
        tree[path.decode('utf-8')]=(mode,kind,blob)
    records={}
    files={}
    total=0
    for name in names:
        entry=tree.get(name)
        if not entry or entry[0] not in ('100644','100755') or entry[1]!='blob':
            raise ValueError('Required source missing or not a regular Git file: '+name)
        size=int(git(repo,'cat-file','-s',entry[2]))
        if size>MAX_FILE or total+size>MAX_TOTAL:raise ValueError('Source bundle exceeds limits.')
        data=git(repo,'cat-file','blob',entry[2]);total+=len(data)
        files[name]=data;records[name]={'bytes':len(data),'sha256':digest(data)}
    manifest={'format':'codeguard-source','version':1,'commit':commit,'files':records}
    buffer=io.BytesIO()
    with zipfile.ZipFile(buffer,'w') as archive:
        for name,data in files.items():zip_member(archive,name,data)
        zip_member(archive,MANIFEST,json.dumps(manifest,sort_keys=True,indent=2).encode('utf-8'))
    output=buffer.getvalue()
    verify_bundle(io.BytesIO(output))
    folder.mkdir(parents=True,exist_ok=True)
    path=folder/('CodeGuard-AI-source-'+commit[:12]+'.zip')
    # Existing archives are never overwritten. A matching artifact is reusable.
    if path.exists():
        if path.is_file() and not path.is_symlink() and path.stat().st_size==len(output) and path.read_bytes()==output:return path
        raise ValueError('Archive already exists and differs. Move it aside before exporting.')
    stream=path.open('xb')
    try:
        with stream:stream.write(output)
    except OSError:
        path.unlink(missing_ok=True)
        raise
    return path

def verify_bundle(path):
    with zipfile.ZipFile(path) as archive:
        infos=archive.infolist()
        names=[info.filename for info in infos]
        if len(infos)>MAX_FILES+1 or len({n.casefold() for n in names})!=len(names) or sum(i.file_size for i in infos)>MAX_TOTAL+MAX_FILE:
            raise ValueError('Duplicate or oversized archive.')
        if MANIFEST not in names or LIST not in names or not all(n==MANIFEST or safe(n) for n in names):
            raise ValueError('Unexpected entries or missing manifest.')
        manifest=json.loads(checked_member(archive,archive.getinfo(MANIFEST)))
        if not isinstance(manifest,dict) or manifest.get('format')!='codeguard-source' or manifest.get('version')!=1 or not isinstance(manifest.get('commit'),str) or not SHA.fullmatch(manifest['commit']):
            raise ValueError('Invalid source manifest.')
        files=manifest.get('files')
        allowed=parse_sources(checked_member(archive,archive.getinfo(LIST)))
        if not isinstance(files,dict) or set(files)!=set(allowed) or set(names)!=set(allowed)|{MANIFEST}:
            raise ValueError('Manifest and source list differ.')
        for name in allowed:
            data=checked_member(archive,archive.getinfo(name))
            if files[name]!={'bytes':len(data),'sha256':digest(data)}:
                raise ValueError('Integrity check failed: '+name)
        return manifest

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify',type=Path,help='Verify an existing source archive.')
    parser.add_argument('--output',type=Path,default=ROOT/'dist')
    args=parser.parse_args()
    try:
        if args.verify:
            data=verify_bundle(args.verify)
            print('Source manifest verified:',data['commit'],len(data['files']),'files. This is not a signature or execution test.')
        else:
            if git(ROOT,'status','--porcelain'):raise ValueError('Commit or back up working changes before exporting. No changes were made.')
            path=make_bundle(ROOT,args.output)
            print('Created or reused verified source ZIP:',path)
            print('No dependencies, generated bundles, reports, saved projects or untracked files were included.')
    except (ValueError,OSError,zipfile.BadZipFile,subprocess.SubprocessError,UnicodeError) as exc:
        parser.exit(1,'Export or verification failed: '+str(exc)+'\n')
if __name__=='__main__':main()
