"""Local regression and small concurrent workload. No cloud writes."""
import asyncio
import os
from time import perf_counter
import httpx
from unittest.mock import patch
from api import app

async def check():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://localhost") as c:
        for path in ('/favicon.ico','/guard.svg'):
            icon=await c.get(path)
            assert icon.status_code==200 and icon.headers['content-type'].startswith('image/svg+xml')
            assert b'<svg' in icon.content
        page=await c.get('/')
        assert '/guard.svg' in page.text and 'src="cloud.js"' not in page.text
        assert 'camera=()' in page.headers['permissions-policy']
        asset=await c.get('/polish.css')
        assert (await c.get('/polish.css',headers={'If-None-Match':asset.headers['etag']})).status_code==304
        for data,expected in [(b'#'*100000,200),(b'#'*100001,413),(b'\xff',422)]:
            res=await c.post('/api/python',content=data)
            assert res.status_code==expected and res.headers['cache-control']=='no-store'
        assert (await c.post('/api/project-zip',content=b'x'*600001)).status_code==413
        async def one(i):
            r=await c.post('/api/python',content='print(7 / 0)' if i%2 else 'print(7 / 2)')
            assert r.status_code==200 and len(r.json())==i%2
        start=perf_counter()
        for batch in range(5):
            await asyncio.gather(*(one(i) for i in range(10)))
        print(f'50 in-process checks passed at concurrency 10 in {perf_counter()-start:.2f}s')
        with patch.dict(os.environ,{'CG_HOSTED':'1','CG_EDGE_KEY':''}):
            assert (await c.get('/')).status_code==403
            assert (await c.get('/health')).status_code==200

if __name__=='__main__':
    asyncio.run(check())
    print('Readiness checks passed')
