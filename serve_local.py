"""Start CodeGuard on loopback and verify the actual server before opening a tab."""
import asyncio
import socket
import sys
import webbrowser
from pathlib import Path
from release_assets import check_shell
from contextlib import contextmanager

import httpx
import uvicorn

HOST = '127.0.0.1'

@contextmanager
def listener(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        if sys.platform == 'win32':
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        else:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((HOST, port))
            sock.listen(128)
        except OSError as exc:
            raise RuntimeError(f'Cannot start on {HOST}:{port}. Check for another server in your terminals. '
                               f'Close only a previous CodeGuard session with Ctrl+C and retry. ({exc})') from exc
        yield sock

async def verify(url):
    assets=check_shell()
    async with httpx.AsyncClient(base_url=url, trust_env=False, timeout=6) as client:
        status=await client.get('/health')
        if status.status_code!=200 or status.json().get('ok') is not True:
            raise RuntimeError('Health check failed.')
        if status.json().get('analyzer')!='checks-2':
            raise RuntimeError('Older server detected. Stop the old CodeGuard terminal and restart.')
        check=await client.post('/api/python',content='a = 10\nb = 0\nprint(a / b)')
        if check.status_code!=200 or not any(i.get('n')==2 and i.get('type')=='Error' and
                i.get('title')=='Zero divisor' for i in check.json()):
            raise RuntimeError('Analyzer self-test failed. Check the local Python server.')
        for path,marker in [('review.js','Unknown print function'),('app.js','Possible zero divisor'),
                            ('data-tools.js','Algorithms'),('console.js','recordExecution'),('lab.js','benchmarkProject'),('panes.js','resetPaneSizes')]:
            asset=await client.get('/'+path)
            if asset.status_code!=200 or marker not in asset.text:
                raise RuntimeError('Outdated '+path+'. Run npm.cmd run build and restart.')
        page=await client.get('/')
        if page.status_code!=200 or 'CodeGuard AI' not in page.text:
            raise RuntimeError('Homepage unavailable. Check the local build and CG_HOSTED settings.')
        for asset in assets:
            res=await client.get('/'+asset)
            if res.status_code!=200 or res.content!=(Path('frontend')/asset).read_bytes():
                raise RuntimeError('Missing or mismatched '+asset+'. Run npm.cmd run repair.')

async def serve(port=8000, open_tab=False, smoke=False, diagnose=False):
    with listener(port) as sock:
        url=f'http://{HOST}:{sock.getsockname()[1]}/'
        server=uvicorn.Server(uvicorn.Config('api:app',log_level='error' if smoke else 'info',access_log=False))
        task=asyncio.create_task(server.serve(sockets=[sock]))
        try:
            for _ in range(300):
                if task.done():
                    await task
                    raise RuntimeError('Server exited during startup.')
                if server.started:break
                await asyncio.sleep(.05)
            if not server.started:raise RuntimeError('Startup timed out. Check the first terminal error.')
            await verify(url)
            if smoke:
                print('Local startup check passed')
                return
            print('Analyzer verified: zero divisor detected on line 3.',flush=True)
            if diagnose:url+='?verify=workspace#workspace'
            print('CodeGuard ready at '+url+'  Keep this terminal open. Ctrl+C stops the server.',flush=True)
            if open_tab and not diagnose:url+='?studio=3#workspace'
            if open_tab:
                try: await asyncio.to_thread(webbrowser.open,url)
                except (OSError,webbrowser.Error):print('Open the address above in your browser.')
            await task
        finally:
            server.should_exit=True
            await task

if __name__=='__main__':
    try:
        if '--smoke' in sys.argv:
            with listener(0) as first:
                try:
                    with listener(first.getsockname()[1]):raise AssertionError('Duplicate listener accepted')
                except RuntimeError:pass
            asyncio.run(serve(port=0,smoke=True))
        else:
            diagnose='--diagnose' in sys.argv
            asyncio.run(serve(port=8765 if diagnose else 8000,open_tab='--open' in sys.argv,diagnose=diagnose))
    except KeyboardInterrupt:pass
    except (RuntimeError,httpx.HTTPError) as exc:sys.exit(str(exc))
