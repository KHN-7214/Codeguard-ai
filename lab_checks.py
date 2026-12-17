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
if __name__=='__main__':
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
        for mode in ('solve','debug','cost'):
            answer=ai(dict(example('Python'),action=mode,question='Double an integer. Show an example.'))
            assert answer['output'].strip()
            print(mode,'model responded')
    elif '--fixtures' in sys.argv:
        check(fixture,['Python']+[lang for lang,exe in [('C','gcc'),('C++','g++'),('JavaScript','node'),('Java','javac'),('Go','go'),('PHP','php'),('TypeScript','tsc')] if shutil.which(exe) and (exe!='go' or subprocess.run(['go','version'],capture_output=True).stdout.startswith(b'go version'))])
    elif os.name=='posix':
        check(fixture,['Python'])
    print('Lab checks complete')
