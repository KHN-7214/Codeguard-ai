"""Entrypoint for the disposable Linux container only."""
import json, os, sys, subprocess, resource
from pathlib import Path

def csharp_commands(sources):
    # Invoke the SDK compiler as an application. No MSBuild, restore or
    # NuGet first-run migrations are needed for these offline projects.
    import shutil
    root = Path(shutil.which('dotnet')).resolve().parent
    compiler = next(root.glob('sdk/8.*/Roslyn/bincore/csc.dll'))
    refs = next(root.glob('packs/Microsoft.NETCore.App.Ref/8.*/ref/net8.0'))
    namespaces = ('System', 'System.Collections.Generic', 'System.IO',
                  'System.Linq', 'System.Net.Http', 'System.Threading',
                  'System.Threading.Tasks')
    Path('Lab.GlobalUsings.g.cs').write_text(
        ''.join(f'global using global::{ns};\n' for ns in namespaces))
    Path('Lab.runtimeconfig.json').write_text(json.dumps({
        'runtimeOptions': {'tfm': 'net8.0', 'framework': {
            'name': 'Microsoft.NETCore.App', 'version': '8.0.0'}}}))
    return [
        ['dotnet', str(compiler), '-noconfig', '-nostdlib+', '-nologo',
         '-langversion:12', '-target:exe', '-out:Lab.dll',
         *['-reference:' + str(ref) for ref in sorted(refs.glob('*.dll'))],
         'Lab.GlobalUsings.g.cs', *sources],
        ['dotnet', './Lab.dll']
    ]


def execute(job):
    files = job['files']
    entry = job['entry']
    lang = job['language']
    for name, source in files.items():
        Path(name).write_text(source, encoding='utf8')
    env = dict(os.environ, HOME=os.getcwd(), TMPDIR=os.getcwd(), GOMAXPROCS='2',
               GO111MODULE='off', DOTNET_PROCESSOR_COUNT='2',
               DOTNET_GCHeapHardLimit='10000000', DOTNET_CLI_HOME=os.getcwd())
    paths = lambda suffix: [n for n in files if n.endswith(suffix)]
    commands = {
        'Python': [['python3', entry]],
        'JavaScript': [['node',entry]],
        'TypeScript': [['tsc','--target','es2020','--module','commonjs','--outDir','out',*paths('.ts')],['node','out/'+entry[:-3]+'.js']],
        'C': [['gcc','-std=c17',*paths('.c'),'-lm','-o','program'],['./program']],
        'C++': [['g++','-std=c++17',*paths('.cpp'),'-o','program'],['./program']],
        'Java': [['javac','-J-Xmx256m',*paths('.java')],['java','-Xmx256m',entry[:-5]]],
        'Go': [['go','run',*paths('.go')]],
        'PHP': [['php',entry]],
        'C#': csharp_commands(paths('.cs')) if lang == 'C#' else []
    }
    # Keep Docker's inherited file limit for both dotnet invocations.
    # Sparse reservations can exceed 4 GiB without using that much storage.
    # The runner still uses bounded tmpfs, memory, output and wall time.
    cap, hard = resource.getrlimit(resource.RLIMIT_FSIZE)
    if lang != 'C#':
        cap = 40 << 20
        if hard != resource.RLIM_INFINITY:
            cap = min(cap, hard)
        resource.setrlimit(resource.RLIMIT_FSIZE, (cap, cap))
    if job['action']=='trace':
        return trace(entry,job['input'])
    import tempfile
    for argv in commands[lang]:
        with tempfile.TemporaryFile() as out:
            result=subprocess.run(argv,env=env,input=job['input'].encode(),stdout=out,stderr=out)
            out.seek(0)
            raw=out.read(65537)
            text=raw[:65536].decode(errors='replace')+('\n[Output truncated]' if len(raw)>65536 else '')
            if result.returncode:
                import signal
                stage = 'Build' if argv is not commands[lang][-1] else 'Run'
                if result.returncode == -signal.SIGXFSZ:
                    limit = 'inherited' if cap == resource.RLIM_INFINITY else f'{cap >> 20} MiB'
                    return dict(output=text,error=f'{stage} received SIGXFSZ (file limit: {limit}).')
                return dict(output=text,error=f'{stage} exited with status {result.returncode}')
    return dict(output=text,error='')

def trace(entry,stdin):
    import io, contextlib, runpy
    frames=[]
    class Limit(BaseException): pass
    class Output(io.StringIO):
        def write(self,s):
            if self.tell()+len(s)>16000: raise Limit()
            return super().write(s)
    output=Output()
    def state(value):
        if type(value) in (str,int,float,bool,type(None)):
            return repr(value)[:70] if type(value)!=int or value.bit_length()<256 else 'large integer'
        if type(value) in (list,tuple,dict):
            import reprlib
            return reprlib.repr(value)[:80]
        return '<object>'
    def record(frame,event,arg):
        if event=='line' and Path(frame.f_code.co_filename).name==entry:
            if len(frames)>=200:raise Limit()
            frames.append(dict(line=frame.f_lineno, function=frame.f_code.co_name,
                values={k[:40]:state(v) for k,v in list(frame.f_locals.items())[:20] if not k.startswith('__')}))
        return record
    sys.path.insert(0,os.getcwd())
    sys.stdin=io.StringIO(stdin)
    error=''
    try:
        with contextlib.redirect_stdout(output),contextlib.redirect_stderr(output):
            sys.settrace(record)
            runpy.run_path(entry,run_name='__main__')
    except Limit:
        error='Trace stopped at the step or output limit.'
    except BaseException as exc:
        error=type(exc).__name__+' '+str(exc)[:500]
    finally:
        sys.settrace(None)
    return dict(output=output.getvalue(),frames=frames,error=error)

if __name__=='__main__':
    print(json.dumps(execute(json.load(sys.stdin))))
