import ast, os, re
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from hosted import edge_guard,enabled
app = FastAPI(docs_url=None,redoc_url=None,openapi_url=None) if enabled() else FastAPI()
app.middleware('http')(edge_guard)
from lab import router as lab_router
app.include_router(lab_router)
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("FRONTEND_ORIGIN","").split(","), allow_methods=["POST"], allow_headers=["Content-Type"])

@app.middleware("http")
async def worker_isolation(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["Cross-Origin-Embedder-Policy"] = "require-corp"
    if not enabled() and (request.url.path=='/' or request.url.path.endswith(('.js','.css','.html'))):
        response.headers['Cache-Control']='no-store'
    return response

@app.get("/favicon.ico", include_in_schema=False)
@app.get("/guard.svg", include_in_schema=False)
def icon():
    from fastapi.responses import FileResponse
    return FileResponse("frontend/guard.svg",media_type="image/svg+xml",headers={"Cache-Control":"public, max-age=86400"})

@app.get("/health")
def health():
    return {"ok": True, "analyzer": "checks-2"}

@app.post("/api/local-status", include_in_schema=False)
def local_readiness(request: Request):
    # Same loopback/origin boundary as the local Lab; unavailable on hosted deployments.
    port=(request.scope.get('server') or ('',8000))[1] or 8000
    local=f'127.0.0.1:{port}'
    if (enabled() or request.headers.get('host')!=local or
            request.headers.get('origin')!='http://'+local or
            request.headers.get('x-codeguard')!='local' or
            not request.client or request.client.host!='127.0.0.1'):
        raise HTTPException(403,'Use the local CodeGuard launcher.')
    from local_status import readiness
    result=readiness()
    if result is None:
        raise HTTPException(429,'A readiness check is already running.')
    return result

@app.post("/api/python")
async def analyze(request: Request):
    data = bytearray()
    async for part in request.stream():
        if len(data)+len(part)>100000:
            raise HTTPException(413, "100 KB limit")
        data.extend(part)
    try:
        source=data.decode()
        tree=ast.parse(source)
        compile(tree,"input.py","exec")
    except SyntaxError as e:
        n = max(0,(e.lineno or 1)-1)
        issue = dict(n=n,type="Error",title="Python syntax",msg=e.msg)
        lines = source.split("\n")
        if e.msg == "expected ':'" and n < len(lines) and '#' not in lines[n]:
            candidate = lines[n].rstrip() + ':'
            lines[n] = candidate
            try:
                compile("\n".join(lines), "input.py", "exec")
            except (SyntaxError, ValueError, RecursionError, OverflowError):
                pass
            else:
                issue["replacement"] = candidate
        if n<len(lines) and re.fullmatch(r"\s*(?:if|elif|while)\s+[a-zA-Z_]\w*\s*=\s*(?:-?\d+|True|False)\s*:\s*",lines[n]):
            candidate=lines[n].replace("=", "==",1)
            lines[n]=candidate
            try:
                compile("\n".join(lines),"input.py","exec")
            except (SyntaxError, ValueError, RecursionError, OverflowError):
                pass
            else:
                issue.update(title="Assignment in a condition",replacement=candidate,
                             hint="Use == to compare. If assignment was intended, move it before the condition.")
        if "replacement" not in issue and n<len(lines):
            row=lines[n]
            indent=row[:len(row)-len(row.lstrip())]
            text=row.strip()
            candidates=[]
            # A message ending in a quote and ')' can be a damaged print call.
            orphan=re.fullmatch(r"""([\w][\w .,!?/:+-]*)(["'])\s*\)""",text)
            if orphan and ' ' in orphan[1]:
                q=orphan[2]
                candidates.append(('print('+q+orphan[1]+q+')',
                    'The message has a closing quote and parenthesis but no opening print call. Wrap the text in print() with matching quotes.'))
            if text.startswith('print('):
                if text.endswith(')') and 'unterminated string' in e.msg:
                    for quote in ['"',"'"]:
                        if text.count(quote)==1:
                            candidates.append((text[:-1]+quote+')','Close the string with a matching quote before the closing parenthesis.'))
                if text.count('(')==text.count(')')+1:
                    candidates.append((text+')','Close the print call with a matching parenthesis.'))
            if 'was never closed' in e.msg and text and '#' not in text:
                for end in [')',']','}']:
                    candidates.append((text+end,'Close the unmatched delimiter.'))
            if isinstance(e,IndentationError) and n and lines[n-1].rstrip().endswith(':'):
                prev=lines[n-1]
                candidates.append((text,'Indent the body under the preceding header.'))
                indent=prev[:len(prev)-len(prev.lstrip())]+'    '
            for suggestion,why in candidates:
                revised=lines.copy()
                revised[n]=indent+suggestion
                try:
                    compile("\n".join(revised),"input.py","exec")
                except (SyntaxError,ValueError,RecursionError,OverflowError):
                    continue
                issue.update(replacement=revised[n],hint=why)
                break
        if "replacement" not in issue:
            issue["hint"] = "Check the marked line and the line above for missing punctuation, indentation or unmatched brackets."
        return [issue]
    except (UnicodeError, ValueError, RecursionError, OverflowError):
        raise HTTPException(422,"Unsupported input")
    issues=[]
    lines = source.split("\n")
    def warn(node,title,msg):
        issues.append(dict(n=node.lineno-1,type="Warning",title=title,msg=msg))
    assigned={id(x.value) for x in ast.walk(tree) if isinstance(x,(ast.Assign,ast.AnnAssign))}
    for node in ast.walk(tree):
        # Only compare adjacent statements in the same suite.
        for field in ("body", "orelse", "finalbody"):
            suite = getattr(node,field,None)
            if not isinstance(suite,list):
                continue
            # Track numeric literals through straight-line assignments only.
            # Forget facts across branches, calls and other possible writes.
            known = {}
            def number(expr,depth=0):
                if depth>12:return None
                if isinstance(expr,ast.Constant) and type(expr.value) in (int,float):
                    return expr.value
                if isinstance(expr,ast.Name) and expr.id in known:
                    return known[expr.id][0]
                if isinstance(expr,ast.UnaryOp) and isinstance(expr.op,(ast.USub,ast.UAdd)):
                    v=number(expr.operand,depth+1)
                    if v is not None:
                        return -v if isinstance(expr.op,ast.USub) else v
                if isinstance(expr,ast.BinOp) and isinstance(expr.op,(ast.Add,ast.Sub)):
                    a,b=number(expr.left,depth+1),number(expr.right,depth+1)
                    if a is not None and b is not None and abs(a)<2**53 and abs(b)<2**53:
                        return a+b if isinstance(expr.op,ast.Add) else a-b
                return None
            for statement in suite:
                if len(issues) >= 100:
                    break
                if not isinstance(statement,(ast.Assign,ast.AnnAssign,ast.Expr,ast.Return)):
                    known.clear()
                    continue
                value=statement.value
                if value is None:
                    known.clear()
                    continue
                expr=value
                if isinstance(expr,ast.Call) and isinstance(expr.func,ast.Name) and expr.func.id=='print':
                    expr=ast.Tuple(elts=expr.args,ctx=ast.Load())
                if known and not any(isinstance(x,(ast.Call,ast.NamedExpr,ast.Lambda,ast.comprehension,
                        ast.IfExp,ast.BoolOp,ast.Yield,ast.Await)) for x in ast.walk(expr)):
                    for opnode in ast.walk(expr):
                        if not isinstance(opnode,ast.BinOp) or not isinstance(opnode.op,(ast.Div,ast.FloorDiv,ast.Mod)):
                            continue
                        right=opnode.right
                        if not isinstance(right,ast.Name) or right.id not in known or known[right.id][0]!=0:
                            continue
                        left=opnode.left
                        numeric=isinstance(left,ast.Name) and left.id in known or (
                            isinstance(left,ast.Constant) and type(left.value) in (int,float))
                        if isinstance(opnode.op,ast.Mod) and not numeric:
                            continue  # '%' can perform string formatting.
                        name=right.id
                        origin=known[name][1]
                        issue=dict(n=right.lineno-1,type="Error" if numeric else "Warning",
                            title="Zero divisor",
                            msg=f"{name} was set to zero on line {origin}. Numeric division or remainder by zero raises ZeroDivisionError.",
                            hint=f"Check the assignment to {name} on line {origin}. Use a nonzero value or handle zero before this operation.")
                        if isinstance(statement,ast.Expr) and statement.lineno==statement.end_lineno:
                            issue["example"]=f'if {name} == 0:\n    print("Cannot divide by zero")\nelse:\n    '+lines[statement.lineno-1].strip()
                        if isinstance(statement,ast.Expr) and isinstance(value,ast.Call) and len(value.args)==1 and value.args[0] is opnode and isinstance(value.func,ast.Name) and value.func.id=="print" and not value.keywords:
                            row=lines[statement.lineno-1]
                            if re.fullmatch(r"\s*print\s*\(\s*\w+\s*(?:/|//|%)\s*\w+\s*\)\s*(?:#.*)?",row):
                                indent=row[:len(row)-len(row.lstrip())]
                                issue["replacement"]=indent+issue.pop("example").replace("\n","\n"+indent)
                        if "replacement" not in issue and right.lineno==right.end_lineno:
                            row=lines[right.lineno-1].encode()
                            issue["divisor"]=[row[:right.col_offset].decode(),row[right.end_col_offset:].decode()]
                        issues.append(issue)
                        if len(issues)>=100:
                            break
                targets=statement.targets if isinstance(statement,ast.Assign) else [statement.target] if isinstance(statement,ast.AnnAssign) else []
                constant=number(value)
                if targets and all(isinstance(t,ast.Name) for t in targets) and not any(
                        isinstance(x,(ast.Call,ast.NamedExpr,ast.Yield,ast.Await)) for x in ast.walk(value)):
                    for target in targets:
                        if constant is None:
                            known.pop(target.id,None)
                        else:
                            known[target.id]=(constant,statement.lineno)
                else:
                    known.clear()
            for index,stmt in enumerate(suite[:-1]):
                if isinstance(stmt,(ast.Return,ast.Raise,ast.Continue,ast.Break)):
                    warn(suite[index+1],"Unreachable statement","The previous statement exits this block before this line can run.")
                    issues[-1]["hint"]="Move required work before the exit or make the exit conditional."
                    break
        if isinstance(node,ast.ExceptHandler) and len(node.body)==1 and isinstance(node.body[0],ast.Pass):
            warn(node.body[0],"Silent exception","This handler discards the exception, which can hide a failed operation.")
            issues[-1]["hint"]="Handle the expected failure, re-raise it or document why ignoring it is intentional."
        if isinstance(node,ast.Call) and isinstance(node.func,ast.Name) and node.func.id=="range" and len(node.args)==3:
            step=node.args[2]
            if isinstance(step,ast.Constant) and type(step.value) is int and step.value==0:
                warn(step,"Zero range step","Python's built-in range cannot advance with a step of zero.")
                issues[-1]["hint"]="Use a positive step to count up or a negative step to count down."

        if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef,ast.Lambda)):
            for default in node.args.defaults+node.args.kw_defaults:
                if isinstance(default,(ast.List,ast.Set,ast.Dict)):
                    warn(default,"Shared mutable default","Use None and create a fresh collection inside the function.")
                    issues[-1]["hint"] = "Example for a list parameter named items"
                    issues[-1]["example"] = "def collect(items=None):\n    if items is None:\n        items = []\n    return items"
        if isinstance(node,ast.Assert) and isinstance(node.test,ast.Tuple) and node.test.elts:
            warn(node,"Assertion always passes","A nonempty tuple is truthy even when its first item is false.")
            issues[-1].update(hint="Separate the condition and message without wrapping them in a tuple.", example='assert total >= 0, "Negative total"')
        if isinstance(node,ast.Dict):
            seen={}
            for key in node.keys:
                if isinstance(key,ast.Constant):
                    if key.value in seen:
                        warn(key,"Duplicate dictionary key",f"This replaces the value for the same key on line {seen[key.value]}.")
                        issues[-1]["hint"]="Give each value a distinct key, or collect multiple values in a list."
                    seen[key.value]=key.lineno
        if isinstance(node,ast.Call) and isinstance(node.func,ast.Attribute) and node.func.attr in ('sort','reverse','append','extend') and isinstance(node.func.value,ast.List):
            if id(node) in assigned:
                warn(node,"Assigned list method result",f"list.{node.func.attr}() changes the list in place and returns None.")
                issues[-1].update(hint="Assign the list first, then call its method on a separate line.",example="items = [3, 1, 2]\nitems.sort()")
        if isinstance(node,ast.ExceptHandler) and node.type is None:
            warn(node,"Bare except","Catch the specific exception you expect.")
            issues[-1]["hint"] = "For example, if int(text) may fail, catch ValueError and handle invalid input."
        if isinstance(node,ast.Compare) and len(node.ops)==1 and isinstance(node.ops[0],(ast.Eq,ast.NotEq)) and any(isinstance(v,ast.Constant) and v.value is None for v in (node.left,*node.comparators)):
            warn(node,"None comparison","Use is None or is not None.")
            right = node.comparators[0]
            if node.lineno == node.left.end_lineno == right.lineno:
                raw = lines[node.lineno-1].encode()
                start, end = node.left.end_col_offset, right.col_offset
                gap = raw[start:end]
                if re.fullmatch(rb"\s*(==|!=)\s*", gap):
                    op = b" is " if isinstance(node.ops[0],ast.Eq) else b" is not "
                    issues[-1]["replacement"] = (raw[:start]+op+raw[end:]).decode()
        if isinstance(node,ast.BinOp) and isinstance(node.op,(ast.Div,ast.FloorDiv,ast.Mod)) and isinstance(node.right,ast.Constant) and node.right.value==0:
            warn(node.right,"Zero divisor","A zero divisor raises ZeroDivisionError. Enter the nonzero value you intended, or guard against zero.")
            issue = issues[-1]
            issue["type"]="Error"
            op = {ast.Div:"/",ast.FloorDiv:"//",ast.Mod:"%"}[type(node.op)]
            issue["example"] = f'if divisor == 0:\n    print("Cannot divide by zero")\nelse:\n    print(value {op} divisor)'
            raw = lines[node.right.lineno-1].encode()
            issue["divisor"] = [raw[:node.right.col_offset].decode(), raw[node.right.end_col_offset:].decode()]
        if len(issues)>=100: break
    return sorted(issues,key=lambda item:item["n"])[:100]

app.mount("/",StaticFiles(directory="frontend",html=True))
