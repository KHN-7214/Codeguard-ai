"""Deterministic verification of diagnostics boundaries and release report semantics."""
import asyncio
from contextlib import redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
import subprocess
import tempfile
from unittest.mock import patch
import httpx
import local_status
from api import app
from release_assets import check_shell
from verify_release import Stage,execute,plan

def test_probe():
    fake=local_status.item('Ollama model','ready','Only readiness.')
    with patch('local_status.command',side_effect=['linux','1']),patch('local_status.ollama_status',return_value=fake):
        result=local_status.probe(True)
        assert all(c['state']=='ready' for c in result['checks']),result
    with patch('local_status.command',return_value=None),patch('local_status.ollama_status',return_value=fake) as model:
        result=local_status.probe(False)
        assert result['checks'][2]['state']=='attention' and result['checks'][3]['state']=='unverified'
        assert model.called
    with patch('local_status.subprocess.run',side_effect=subprocess.TimeoutExpired('docker',4)):
        assert local_status.command('docker','info') is None
    with patch('local_status.subprocess.run',side_effect=FileNotFoundError):
        assert local_status.command('docker','info') is None
    print('Read-only readiness probes: mocked success, missing engine and timeout checks passed.')

async def test_api():
    base='http://127.0.0.1:8000'
    headers={'origin':base,'x-codeguard':'local'}
    fake={'release':'phase-7','lab_enabled':True,'checks':[]}
    with patch('api.enabled',return_value=False),patch('local_status.readiness',return_value=fake) as probe:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app,client=('127.0.0.1',11111)),base_url=base) as c:
            assert (await c.post('/api/local-status')).status_code==403
            assert (await c.post('/api/local-status',headers={**headers,'origin':'http://outside.test'})).status_code==403
            assert (await c.post('/api/local-status',headers={**headers,'host':'localhost:8000'})).status_code==403
            assert not probe.called
            response=await c.post('/api/local-status',headers=headers)
            assert response.status_code==200 and response.json()==fake
            assert response.headers['cache-control']=='no-store'
            probe.return_value=None
            assert (await c.post('/api/local-status',headers=headers)).status_code==429
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app,client=('192.0.2.1',11111)),base_url=base) as c:
            assert (await c.post('/api/local-status',headers=headers)).status_code==403
    with patch.dict(os.environ,{'CG_HOSTED':'1','CG_EDGE_KEY':'x'*64}),patch('local_status.readiness') as probe:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app,client=('127.0.0.1',11111)),base_url=base) as c:
            assert (await c.post('/api/local-status',headers={**headers,'x-cg-edge':'x'*64})).status_code==403
            assert not probe.called
    print('Local-only diagnostics origin, host, client and hosted-mode restrictions passed.')

def test_reports():
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'report.json'
        stages=[Stage('pass','fixture',('pass',)),Stage('fail','fixture',('fail',)),
                Stage('timeout','fixture',('timeout',)),Stage('skipped','fixture',(),skip='not available')]
        def run(stage):
            if stage.name=='timeout':raise subprocess.TimeoutExpired(stage.command,1)
            return int(stage.name=='fail')
        with redirect_stdout(StringIO()):
            assert execute(stages,path,'browser',run)==1
        report=json.loads(path.read_text())
        assert report['overall']=='failed' and report['counts']==dict(passed=1,failed=2,skipped=1,interrupted=0,not_run=0,running=0)
        with redirect_stdout(StringIO()):
            assert execute([stages[0],stages[3]],path,'browser',run)==0
        assert json.loads(path.read_text())['overall']=='passed_with_skips'
        def stop(stage):raise KeyboardInterrupt
        with redirect_stdout(StringIO()):
            assert execute(stages,path,'browser',stop)==130
        assert json.loads(path.read_text())['overall']=='interrupted'
        assert all(s.skip for s in plan('browser') if s.name.startswith('Live ') or s.name.startswith('All language'))
        assert not next(s for s in plan('docker',True) if s.name.startswith('Live Ollama')).skip
    print('Report passed/failure/skipped/timeout/interruption semantics passed.')

if __name__=='__main__':
    check_shell()
    test_probe()
    asyncio.run(test_api())
    test_reports()
