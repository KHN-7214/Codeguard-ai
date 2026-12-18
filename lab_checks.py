"""Use --live only with Docker Desktop and Ollama running locally."""
import json,sys,os,tempfile,subprocess,shutil
from pathlib import Path
from lab import validate,container,ai
examples={
 'C':('main.c','#include <stdio.h>\nint main(){puts("42");}'),
 'C++':('main.cpp','#include <iostream>\nint main(){std::cout<<42;}'),
 'JavaScript':('main.js','console.log(42)'),
 'TypeScript':('main.ts','const x:number=42;console.log(x)'),
 'Python':('main.py','from helper import twice\nn=int(input())\nprint(twice(n))'),
 'Java':('Main.java','public class Main {public static void main(String[] args){System.out.println(42);}}'),
 'Go':('main.go','package main\nimport "fmt"\nfunc main(){fmt.Println(42)}'),
 'C#':('Program.cs','Console.WriteLine(42);'),
 'PHP':('main.php','<?php echo 42;')
}
def example(lang):
    name,src=examples[lang]
    files={name:src}
    if lang=='Python':files['helper.py']='def twice(n):return n*2'
    return dict(entry=name,language=lang,files=files,input='21\n',action='run')
def fixture(job):
    # Only these fixed, trusted examples run here. User programs always go through Docker.
    with tempfile.TemporaryDirectory() as folder:
        p=subprocess.run([sys.executable,'-I',str(Path('lab_guest.py').resolve())],cwd=folder,input=json.dumps(job),capture_output=True,text=True,timeout=45)
        assert p.returncode==0,p.stderr
        return json.loads(p.stdout)
def check(run,langs):
    for lang in langs:
        job=example(lang)
        validate(job)
        result=run(job)
        assert not result['error'] and result['output'].strip()=='42',(lang,result)
        print(lang,'passed',flush=True)
    job=example('Python')
    job['action']='trace'
    r=run(job)
    assert r['output']=='42\n' and r['frames'][-1]['values']['n']=='21',r
    print('Multi-file Python and trace passed')
build_cases={
 'Python':('raise RuntimeError("must not run")','print('),
 'JavaScript':('throw new Error("must not run")','const x = ;'),
 'TypeScript':('throw new Error("must not run")','const n: number = "wrong";'),
 'C':('int main(void){return 7;}','int main(void){return return 1;}'),
 'C++':('int main(){return 7;}','int main(){return return 1;}'),
 'Java':('public class Main {public static void main(String[] a){throw new RuntimeException("must not run");}}','public class Main {int n = ;}'),
 'C#':('throw new Exception("must not run");','int n = ;'),
 'Go':('package main\nfunc main(){panic("must not run")}', 'package main\nfunc main(){x := }'),
 'PHP':('<?php throw new Exception("must not run");','<?php $x = ;')
}
def check_builds(run,langs):
    for lang in langs:
        good,bad=build_cases[lang]
        job=example(lang)
        job.update(action='check',input='',files={job['entry']:good})
        validate(job)
        result=run(job)
        assert result.get('checked') is True and not result['error'],(lang,result)
        job['files'][job['entry']]=bad
        result=run(job)
        assert result.get('checked') is True and result['error'] and result['output'],(lang,result)
        print(lang,'build valid/invalid passed (no execution)',flush=True)

def check_image_guard():
    from unittest.mock import patch
    from types import SimpleNamespace
    job=dict(example('Python'),action='check')
    with patch('lab.subprocess.run',return_value=SimpleNamespace(returncode=0,stdout='sha256:old <no value>')) as inspect,patch('lab.subprocess.Popen') as popen:
        try:container(job)
        except ValueError as exc:assert 'Rebuild' in str(exc)
        else:raise AssertionError('Old image accepted')
        assert not popen.called
    print('Old image rejected before execution')

if __name__=='__main__':
    check_image_guard()
    for lang in examples:validate(example(lang))
    for invalid in ('../main.py','/main.py','-o.c','a b.js'):
        try:validate(dict(example('Python'),files={invalid:'x'},entry=invalid))
        except ValueError:pass
        else:raise AssertionError(invalid)
    if '--csharp' in sys.argv:
        result = container(example('C#'))
        if result.get('error') or result.get('output','').strip() != '42':
            raise SystemExit('C# check failed: ' + str(result))
        print('C# passed')
    elif '--live' in sys.argv:
        check(container,examples)
        check_builds(container,examples)
        for mode in ('solve','debug','cost'):
            answer=ai(dict(example('Python'),action=mode,question='Double an integer. Show an example.'))
            assert answer['output'].strip()
            print(mode,'model responded')
    elif '--build-fixtures' in sys.argv:
        check_builds(fixture,['Python']+[lang for lang,exe in [('C','gcc'),('C++','g++'),('JavaScript','node'),('Java','javac'),('PHP','php'),('TypeScript','tsc'),('C#','dotnet')] if shutil.which(exe)])
    elif '--fixtures' in sys.argv:
        check(fixture,['Python']+[lang for lang,exe in [('C','gcc'),('C++','g++'),('JavaScript','node'),('Java','javac'),('Go','go'),('PHP','php'),('TypeScript','tsc')] if shutil.which(exe) and (exe!='go' or subprocess.run(['go','version'],capture_output=True).stdout.startswith(b'go version'))])
    elif os.name=='posix':
        check(fixture,['Python'])
        check_builds(fixture,['Python'])
    print('Lab checks complete')
