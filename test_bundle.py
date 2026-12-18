"""Real temporary Git and archive checks; no writes to the user's checkout."""
from pathlib import Path
import io,json,shutil,subprocess,tempfile,zipfile
from release_bundle import ROOT,LIST,MANIFEST,parse_sources,make_bundle,verify_bundle,zip_member

def run(repo,*args):
    subprocess.run(['git','-C',str(repo),*args],check=True,capture_output=True)

def rejects(archive):
    try:verify_bundle(archive)
    except (ValueError,zipfile.BadZipFile):return
    raise AssertionError('Invalid bundle accepted.')

def main():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);repo=root/'repo';repo.mkdir()
        names=parse_sources((ROOT/LIST).read_bytes())
        for name in names:
            path=repo/name;path.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(ROOT/name,path)
        run(repo,'init','-q')
        hooks=root/'empty-hooks';hooks.mkdir()
        run(repo,'config','--local','core.hooksPath',str(hooks))
        run(repo,'config','--local','core.autocrlf','false')
        run(repo,'config','--local','commit.gpgsign','false')
        run(repo,'add','-f','--',*names)
        run(repo,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','Trusted packaging fixture')
        (repo/'.env').write_text('LOCAL_UNTRACKED_FIXTURE=never-export')
        original=subprocess.check_output(['git','-C',str(repo),'show','HEAD:README.md'])
        (repo/'README.md').write_text('Uncommitted change')
        archive=make_bundle(repo,root/'out')
        manifest=verify_bundle(archive)
        assert set(manifest['files'])==set(names)
        assert make_bundle(repo,root/'out')==archive
        with zipfile.ZipFile(archive) as source:
            assert source.read('README.md')==original
            assert '.env' not in source.namelist() and 'frontend/runner.js' not in source.namelist()
            tampered=io.BytesIO()
            with zipfile.ZipFile(tampered,'w') as target:
                for info in source.infolist():
                    data=source.read(info)
                    zip_member(target,info.filename,b'altered' if info.filename=='README.md' else data)
            tampered.seek(0);rejects(tampered)
            traversal=io.BytesIO()
            with zipfile.ZipFile(traversal,'w') as target:
                for info in source.infolist():zip_member(target,info.filename,source.read(info))
                zip_member(target,'../escape.txt',b'bad')
            traversal.seek(0);rejects(traversal)
    print('Real Git source bundle: committed files only, reproducible same-environment export, integrity and traversal rejection passed.')
if __name__=='__main__':main()
