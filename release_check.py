"""Local hosted-mode smoke and load test. Never connects to cloud services."""
import asyncio
import os
from pathlib import Path
import secrets
import socket
from time import perf_counter
from unittest.mock import patch
import httpx
import uvicorn

ASSETS=set('manifest.webmanifest app-icon.svg sw.js offline.js index.html guard.svg app.js lab.js console.js cloud.js review.js runner.js format.js data-tools.js home.css lab.css polish.css visual.css workspace.css'.split())

async def test(url,key):
    async with httpx.AsyncClient(base_url=url,trust_env=False,timeout=12) as client:
        assert (await client.get('/health')).json()=={'ok':True,'analyzer':'checks-2'}
        assert (await client.get('/')).status_code==403
        client.headers['x-cg-edge']=key
        page=await client.get('/')
        assert page.status_code==200 and 'CodeGuard AI' in page.text
        for asset in sorted(ASSETS):
            path=Path('frontend')/asset
            assert path.is_file() and not path.is_symlink(), asset
            res=await client.get('/'+asset)
            assert res.status_code==200 and res.content==path.read_bytes(), asset
        for path in ['/docs','/openapi.json','/.env','/api.py']:
            assert (await client.get(path)).status_code==404,path
        assert (await client.post('/api/python',content=b'x'*100001)).status_code==413
        timings=[]
        async def request(i):
            start=perf_counter()
            r=await client.post('/api/python',content=('x=1\n'*100)+('print(1/0)' if i%2 else 'print(1/2)'))
            timings.append((perf_counter()-start)*1000)
            assert r.status_code==200 and len(r.json())==i%2
            assert r.headers['cache-control']=='no-store'
        for batch in range(10):
            await asyncio.gather(*(request(i) for i in range(10)))
        times=sorted(timings)
        print(f'Local HTTP: {len(times)}/100 analyses passed, 10 concurrent, median {times[49]:.0f} ms, p95 {times[94]:.0f} ms')

async def main():
    if not __debug__:raise RuntimeError('Tests require Python assertions')
    key=secrets.token_hex(32)
    with patch.dict(os.environ,{'CG_HOSTED':'1','CG_EDGE_KEY':key}), socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
        server=uvicorn.Server(uvicorn.Config('api:app',log_level='error',access_log=False,limit_concurrency=64))
        task=asyncio.create_task(server.serve(sockets=[sock]))
        try:
            for _ in range(200):
                if task.done():await task
                if server.started:break
                await asyncio.sleep(.05)
            if not server.started:raise RuntimeError('Local test server failed to start')
            await test(f'http://127.0.0.1:{port}',key)
        finally:
            server.should_exit=True
            await task

if __name__=='__main__':asyncio.run(main())
