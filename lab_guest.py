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


# The inspector session stays inside Node in the disposable runner.
JS_TRACE = r"""
const inspector = require('node:inspector')
const session = new inspector.Session()
const url = require('node:url').pathToFileURL(process.argv[1]).href
const steps = []
const send = (method, args, done) => session.post(method,args,(err,res)=>{if(!err&&done)done(res)})
session.connect()
send('Debugger.enable',{})
let script
session.on('Debugger.scriptParsed',({params:p})=>{
 if(p.url!==url)return
 script=p.scriptId
 send('Debugger.getPossibleBreakpoints',{start:{scriptId:script,lineNumber:0,columnNumber:0}},({locations})=>{
  const seen=new Set()
  for(const loc of locations){
   if(seen.has(loc.lineNumber))continue
   seen.add(loc.lineNumber)
   send('Debugger.setBreakpoint',{location:loc})
   if(seen.size===500)break
  }
 })
})
session.on('Debugger.paused',({params:p})=>{
 try {
  const frames=p.callFrames.filter(f=>f.location.scriptId===script)
  if(!frames.length)return
  const top=frames[0], values=Object.create(null)
  for(const scope of top.scopeChain.filter(s=>['local','block','closure','script'].includes(s.type)).slice(0,3)){
   send('Runtime.getProperties',{objectId:scope.object.objectId,ownProperties:true},({result})=>{
    for(const {name,value} of result){
     if(!value||['module','exports','require','__dirname','__filename'].includes(name)||name in values)continue
     if(Object.keys(values).length>=10)break
     values[name.slice(0,32)]=String(value.unserializableValue??value.description??value.value).slice(0,56)
    }
   })
  }
  steps.push({line:top.location.lineNumber+1,function:top.functionName||'main',values,
   stack:frames.slice(0,8).reverse().map(f=>(f.functionName||'main').slice(0,32)+' @ '+(f.location.lineNumber+1)),
   memory:'Node heap in use: '+process.memoryUsage().heapUsed+' bytes'})
  if(steps.length>=200)session.disconnect()
 } finally {if(steps.length<200)send('Debugger.resume',{})}
})
process.on('exit',()=>{require('node:fs').writeSync(2,'\nCG_TRACE:'+JSON.stringify(steps))})
"""

def js_trace(entry, stdin, env):
    import tempfile
    Path('.trace.cjs').write_text(JS_TRACE)
    with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        run=subprocess.run(['node','--require','./.trace.cjs',entry],env=env,input=stdin.encode(),stdout=out,stderr=err)
        out.seek(0)
        err.seek(0)
        error,_,raw=err.read(600000).partition(b'\nCG_TRACE:')
        frames=json.loads(raw or b'[]')
        message=error[:4000].decode(errors='replace')
        if run.returncode and not message:message=f'Node exited with {run.returncode}'
        if not frames and not message:message='No executable entry-file lines recorded.'
        output=out.read(65537)
        return dict(output=output[:65536].decode(errors='replace')+ (' [Output truncated]' if len(output)>65536 else ''),
                    frames=frames,error=message)

def execute(job):
    files = job['files']
    entry = job['entry']
    lang = job['language']
    for name, source in files.items():
        Path(name).parent.mkdir(parents=True,exist_ok=True)
        Path(name).write_text(source, encoding='utf8')
    env = dict(os.environ, HOME=os.getcwd(), TMPDIR=os.getcwd(), GOMAXPROCS='2',
               GO111MODULE='off', DOTNET_PROCESSOR_COUNT='2',
               DOTNET_GCHeapHardLimit='10000000', DOTNET_CLI_HOME=os.getcwd())
    paths = lambda suffix: [n for n in files if n.endswith(suffix)]
    commands = {
        'Python': [['python3', entry]],
        'JavaScript': [['node',entry]],
        'TypeScript': [['tsc','--target','es2020','--module','commonjs','--rootDir','.','--outDir','out',*paths('.ts')],['node','out/'+entry[:-3]+'.js']],
        'C': [['gcc','-std=c17',*paths('.c'),'-lm','-o','program'],['./program']],
        'C++': [['g++','-std=c++17',*paths('.cpp'),'-o','program'],['./program']],
        'Java': [['javac','-d','.','-J-Xmx256m',*paths('.java')],['java','-Xmx256m',Path(entry).stem]],
        'Go': [['go','run',*[n for n in paths('.go') if Path(n).parent==Path(entry).parent]]],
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
        if lang=='JavaScript':return js_trace(entry,job['input'],env)
        return trace(entry,job['input'])
    checking=job['action']=='check'
    if checking:
        if lang=='Python':
            commands[lang]=[['python3','-m','py_compile',*paths('.py')]]
        elif lang=='JavaScript':
            commands[lang]=[['node','--check',name] for name in paths('.js')]
        elif lang=='PHP':
            commands[lang]=[['php','-l',name] for name in paths('.php')]
        elif lang=='Go':
            commands[lang]=[['go','build','-o','program',*[n for n in paths('.go') if Path(n).parent==Path(entry).parent]]]
        else:
            commands[lang]=commands[lang][:-1]
            if lang in ('C','C++'):
                commands[lang][0][1:1]=['-Wall','-Wextra']
    import tempfile
    import time
    diagnostics=[]
    for argv in commands[lang]:
        with tempfile.TemporaryFile() as out:
            started=time.perf_counter()
            result=subprocess.run(argv,env=env,input=job['input'].encode(),stdout=out,stderr=out)
            elapsed=round((time.perf_counter()-started)*1000,2)
            out.seek(0)
            raw=out.read(65537)
            text=raw[:65536].decode(errors='replace')+('\n[Output truncated]' if len(raw)>65536 else '')
            if result.returncode:
                import signal
                stage = 'Build' if checking or argv is not commands[lang][-1] else 'Run'
                if result.returncode == -signal.SIGXFSZ:
                    limit = 'inherited' if cap == resource.RLIM_INFINITY else f'{cap >> 20} MiB'
                    return dict(output=text,error=f'{stage} received SIGXFSZ (file limit: {limit}).',**({'checked':True} if checking else {}))
                return dict(output=text,error=f'{stage} exited with status {result.returncode}',**({'checked':True} if checking else {}))
            if checking:diagnostics.append(text)
    if checking:return dict(output='\n'.join(diagnostics)[:65536],error='',checked=True)
    return dict(output=text,error='',programMs=elapsed,peakKiB=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)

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
    def matches(f):
        return os.path.abspath(f.f_code.co_filename)==os.path.abspath(entry)
    def record(frame,event,arg):
        if event=='line' and matches(frame):
            if len(frames)>=200:raise Limit()
            stack=[]
            parent=frame
            while parent and len(stack)<8:
                if matches(parent):stack.append(parent.f_code.co_name[:32]+' @ '+str(parent.f_lineno))
                parent=parent.f_back
            size=sum(sys.getsizeof(v) for k,v in list(frame.f_locals.items())[:20]
                     if not k.startswith('__') and type(v) in (int,float,str,dict,list,set,tuple,bool))
            frames.append(dict(stack=stack[::-1],memory=f'Sampled Python locals (shallow): {size} bytes',line=frame.f_lineno, function=frame.f_code.co_name,
                values={k[:32]:state(v) for k,v in list(frame.f_locals.items())[:12] if not k.startswith('__')}))
        return record
    sys.path.insert(0,str(Path(entry).resolve().parent))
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
