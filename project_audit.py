"""Bounded static project review. It never imports or executes source files."""
import ast
import posixpath
import re
import sys

def audit_project(files):
    findings=[]
    def add(name,line,kind,title,detail):
        if len(findings)<100:findings.append(dict(file=name,line=line,kind=kind,title=title,detail=detail))
    def exists(path,suffixes):
        return any(path+s in files for s in suffixes)
    def qualified(node):
        if isinstance(node,ast.Name):return node.id
        if isinstance(node,ast.Attribute):return qualified(node.value)+'.'+node.attr
        return ''
    def relative(name,reference,extensions,line):
        candidate=posixpath.normpath(posixpath.join(posixpath.dirname(name),reference))
        if not exists(candidate,extensions):
            add(name,line,'Warning','Unresolved local reference',reference+' is not present in the supplied files. Check the path or include the dependency.')
    for name,source in files.items():
        ext=name.rsplit('.',1)[-1]
        if ext=='py':
            try:tree=ast.parse(source)
            except (SyntaxError,ValueError,RecursionError) as exc:
                add(name,getattr(exc,'lineno',1) or 1,'Error','Python syntax',str(getattr(exc,'msg','Invalid Python syntax.')));continue
            aliases={}
            for n in ast.walk(tree):
                if isinstance(n,ast.Import):
                    for a in n.names:aliases[a.asname or a.name.split('.')[0]]=a.name if a.asname else a.name.split('.')[0]
                elif isinstance(n,ast.ImportFrom) and not n.level and n.module:
                    for a in n.names:aliases[a.asname or a.name]=n.module+'.'+a.name
                elif isinstance(n,ast.ImportFrom) and n.level:
                    folder=posixpath.dirname(name)
                    for _ in range(n.level-1):folder=posixpath.dirname(folder)
                    targets=[n.module] if n.module else [a.name for a in n.names]
                    for target in targets:
                        path=posixpath.join(folder,target.replace('.','/'))
                        if not exists(path,('.py','/__init__.py')) and not any(p.startswith(path+'/') for p in files):
                            add(name,n.lineno,'Warning','Unresolved relative import',target+' was not found in this project. Confirm package layout.')
            # Absolute imports might exist in the interpreter or supplied folders.
            for n in ast.walk(tree):
                modules=[a.name for a in n.names] if isinstance(n,ast.Import) else [n.module] if isinstance(n,ast.ImportFrom) and not n.level and n.module else []
                for module in modules:
                    root=module.split('.')[0]
                    path=module.replace('.','/')
                    if root in sys.stdlib_module_names:continue
                    folder=posixpath.dirname(name)
                    if not any(exists(posixpath.join(base,path),('.py','/__init__.py')) or any(p.startswith(posixpath.join(base,root)+'/') for p in files) for base in ('',folder)):
                        add(name,n.lineno,'Warning','Dependency not supplied',module+' is not in the supplied project or Python standard library. Check whether it is installed inside the runner.')
            for n in ast.walk(tree):
                if not isinstance(n,ast.Call):continue
                called=qualified(n.func)
                root,_,tail=called.partition('.')
                called=aliases.get(root,root)+('.'+tail if tail else '')
                if called in ('eval','exec','builtins.eval','builtins.exec'):
                    add(name,n.lineno,'Warning','Dynamic code execution','Avoid evaluating untrusted text; parse a restricted data format instead.')
                elif called in ('pickle.load','pickle.loads','marshal.loads','yaml.unsafe_load'):
                    add(name,n.lineno,'Warning','Potentially unsafe deserialization','Only deserialize trusted data; prefer a non-executable data format.')
                elif called=='os.system' or (called.startswith('subprocess.') and any(k.arg=='shell' and isinstance(k.value,ast.Constant) and k.value.value is True for k in n.keywords)):
                    add(name,n.lineno,'Warning','Shell command construction','Avoid passing untrusted data to a shell; use argument lists and validate inputs.')
            continue
        for line,text in enumerate(source.splitlines(),1):
            stripped=text.lstrip()
            if stripped.startswith(('//','/*','*','# ')):continue
            if ext in ('js','ts'):
                for m in re.finditer(r'''(?:\bfrom\s*|\bimport\s*|\brequire\s*\(\s*)['"](\.\.?/[^'"]+)['"]''',text):
                    relative(name,m[1],('', '.js','.ts','/index.js','/index.ts'),line)
            if ext in ('c','cpp','h','hpp'):
                m=re.match(r'\s*#\s*include\s*"([^"]+)"',text)
                if m:relative(name,m[1],('',),line)
            if ext=='php':
                m=re.search(r'''(?:\brequire(?:_once)?|\binclude(?:_once)?)\s*\(?\s*['"]([^'"]+)['"]''',text)
                if m and '://' not in m[1] and not m[1].startswith('/'):relative(name,m[1],('',),line)
            patterns={
                'js':r'\b(?:eval\s*\(|new\s+Function\s*\(|child_process\.exec\s*\()',
                'ts':r'\b(?:eval\s*\(|new\s+Function\s*\(|child_process\.exec\s*\()',
                'c':r'\b(?:gets|strcpy|sprintf|system)\s*\(',
                'cpp':r'\b(?:gets|strcpy|sprintf|system)\s*\(',
                'java':r'Runtime\.getRuntime\s*\(\s*\)\s*\.exec\s*\(',
                'cs':r'\bProcess\.Start\s*\(',
                'go':r'\bexec\.Command\s*\(',
                'php':r'\b(?:eval|system|exec|unserialize)\s*\('}
            if ext in patterns and re.search(patterns[ext],text):
                add(name,line,'Warning','Potentially sensitive API','Review bounds, command construction or untrusted input. This pattern is a review hint, not proof of a vulnerability.')
    summary=f'Static review of {len(files)} file(s). {len(findings)} finding(s). External dependencies and all possible vulnerabilities are not resolved by this review.'
    return dict(output=summary+'\n'+'\n'.join(f"{f['file']}:{f['line']} · {f['kind']} · {f['title']} · {f['detail']}" for f in findings),error='',findings=findings)
