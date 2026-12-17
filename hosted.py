"""Off by default. Public API dispatch never invokes local Docker or Ollama."""
import os, secrets, time, httpx
from urllib.parse import urlsplit
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

IDENTITY='https://ep-young-bird-biwsw08n.apirest.c-5.ap-southeast-1.aws.neon.tech/codeguard/rest/v1/rpc/cg_identity'

def enabled():
    return os.getenv('CG_HOSTED')=='1'

def service(name):
    url=os.getenv('CG_'+name+'_URL','').rstrip('/')
    key=os.getenv('CG_'+name+'_KEY','')
    if urlsplit(url).scheme!='https' or not urlsplit(url).hostname or len(key)<32:
        raise HTTPException(503,name+' service is disabled.')
    return url,key

async def edge_guard(request: Request,call_next):
    if enabled() and request.url.path!='/health':
        secret=os.getenv('CG_EDGE_KEY','')
        if len(secret)<32 or not secrets.compare_digest(request.headers.get('x-cg-edge','').encode(),secret.encode()):
            return JSONResponse({'detail':'Use the configured CodeGuard site.'},403)
    response=await call_next(request)
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['Permissions-Policy']='camera=(), microphone=(), geolocation=()'
    response.headers['Referrer-Policy']='no-referrer'
    response.headers['Content-Security-Policy']="frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
    if request.url.path.startswith('/api/'):response.headers['Cache-Control']='no-store'
    return response

def send(name,payload):
    url,key=service(name)
    try:
        res=httpx.post(url,json=payload,headers={'Authorization':'Bearer '+key},timeout=65)
        if res.status_code!=200:raise HTTPException(502,name+' service unavailable.')
        result=res.json()
        if not isinstance(result,dict) or not isinstance(result.get('output'),str):
            raise ValueError()
        return result
    except (httpx.HTTPError,ValueError):
        raise HTTPException(502,name+' service returned no usable result.')

def dispatch(token,job):
    from lab import ai,instructions
    if not token.startswith('Bearer ') or len(token)>8192:
        raise HTTPException(401,'Sign in for remote tools.')
    try:
        identity=httpx.post(IDENTITY,json={},headers={'Authorization':token},timeout=12)
        if identity.status_code!=200 or not isinstance(identity.json(),str) or not identity.json():
            raise HTTPException(401,'Refresh your session in Settings.')
    except (httpx.HTTPError,ValueError):
        raise HTTPException(503,'Identity service unavailable.')
    start=time.monotonic()
    if job['action'] in instructions:
        result=ai(job)
    else:
        result=send('RUNNER',{k:job[k] for k in ('action','entry','files','language','input')})
    result['ms']=round(1000*(time.monotonic()-start))
    return result
