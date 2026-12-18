"""Local source and built-shell fingerprints; no code or secrets in the report."""
from hashlib import sha256
from pathlib import Path
import re
import subprocess
from release_assets import check_shell
from release_bundle import LIST,parse_sources

ROOT=Path(__file__).resolve().parent

def fingerprint(root,names):
    h=sha256()
    for name in sorted(names):
        p=root/name
        if not p.is_file() or p.is_symlink():raise ValueError('Missing release file: '+name)
        b=p.read_bytes()
        h.update(name.encode('utf-8')+b'\0'+str(len(b)).encode()+b'\0'+b)
    return h.hexdigest()

def shell_fingerprint(root=ROOT):
    folder=Path(root)/'frontend'
    return fingerprint(folder,check_shell(folder))

def identify(root=ROOT):
    root=Path(root)
    names=parse_sources((root/LIST).read_bytes())
    source=fingerprint(root,names)
    shell=shell_fingerprint(root)
    commit=dirty=None
    try:
        def git(*args):
            r=subprocess.run(['git','-C',str(root),*args],capture_output=True,text=True,timeout=6)
            return r.stdout.strip() if r.returncode==0 else None
        candidate=git('rev-parse','--verify','HEAD')
        if candidate and re.fullmatch(r'[a-f0-9]{40}(?:[a-f0-9]{24})?',candidate):
            commit=candidate
            changes=git('status','--porcelain')
            dirty=bool(changes) if changes is not None else None
    except (OSError,subprocess.SubprocessError):pass
    return {'source_sha256':source,'shell_sha256':shell,'git_commit':commit,'git_dirty':dirty}
