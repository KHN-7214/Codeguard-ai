import ast, os
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("FRONTEND_ORIGIN","").split(","), allow_methods=["POST"], allow_headers=["Content-Type"])

@app.get("/health")
def health():
    return {"ok": True}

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
        return [dict(n=max(0,(e.lineno or 1)-1),type="Error",title="Python syntax",msg=e.msg)]
    except (UnicodeError, ValueError, RecursionError, OverflowError):
        raise HTTPException(422,"Unsupported input")
    issues=[]
    def warn(node,title,msg):
        issues.append(dict(n=node.lineno-1,type="Warning",title=title,msg=msg))
    for node in ast.walk(tree):
        if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef,ast.Lambda)):
            for default in node.args.defaults+node.args.kw_defaults:
                if isinstance(default,(ast.List,ast.Set,ast.Dict)):
                    warn(default,"Shared mutable default","Use None and create a fresh collection inside the function.")
        if isinstance(node,ast.ExceptHandler) and node.type is None:
            warn(node,"Bare except","Catch the specific exception you expect.")
        if isinstance(node,ast.Compare) and len(node.ops)==1 and isinstance(node.ops[0],(ast.Eq,ast.NotEq)) and any(isinstance(v,ast.Constant) and v.value is None for v in (node.left,*node.comparators)):
            warn(node,"None comparison","Use is None or is not None.")
        if isinstance(node,ast.BinOp) and isinstance(node.op,(ast.Div,ast.FloorDiv,ast.Mod)) and isinstance(node.right,ast.Constant) and node.right.value==0:
            warn(node,"Zero divisor","Handle zero before performing the operation.")
        if len(issues)>=100: break
    return issues

app.mount("/",StaticFiles(directory="frontend",html=True))
