"""Run only on a dedicated, disposable Linux VM behind a private TLS gateway."""
import os, secrets, json, threading, subprocess
from fastapi import FastAPI, Request, HTTPException
from fastapi.concurrency import run_in_threadpool
from lab import container,validate

app=FastAPI(openapi_url=None,docs_url=None,redoc_url=None)
slots=threading.BoundedSemaphore(1)

@app.post('/run')
async def run(request:Request):
    key=os.getenv('CG_RUNNER_KEY','')
    if len(key)<32 or not secrets.compare_digest(request.headers.get('authorization','').encode(),('Bearer '+key).encode()):
        raise HTTPException(403)
    body=bytearray()
    async for part in request.stream():
        if len(body)+len(part)>800000:raise HTTPException(413)
        body.extend(part)
    try:
        job=json.loads(body)
        validate(job)
        if job['action'] not in ('run','trace'):raise ValueError()
    except (TypeError,ValueError,RecursionError):
        raise HTTPException(400)
    if not slots.acquire(False):raise HTTPException(429)
    try:return await run_in_threadpool(container,job)
    except (OSError,ValueError,subprocess.SubprocessError):raise HTTPException(502)
    finally:slots.release()
