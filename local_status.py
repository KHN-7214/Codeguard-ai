"""Read-only, bounded diagnostics for a user-requested local readiness check.

No submitted code, environment secrets, service logs or filesystem paths are returned.
A positive result is availability, not an execution or security certification.
"""
import json
import os
import subprocess
import threading
import time
import httpx

MODEL='qwen2.5-coder:3b'
IMAGE='codeguard-lab:1'
_lock=threading.Lock()
_last=None
_last_at=0.0

def item(name,state,detail):
    return dict(name=name,state=state,detail=detail)

def command(*args):
    try:
        result=subprocess.run(args,stdin=subprocess.DEVNULL,capture_output=True,
                              text=True,encoding='utf-8',errors='replace',timeout=4)
        return result.stdout.strip() if result.returncode==0 else None
    except (OSError,subprocess.SubprocessError):
        return None

def ollama_status():
    try:
        # The model list is local. Never follow redirects or return model inventory.
        with httpx.Client(trust_env=False,timeout=3,follow_redirects=False) as client:
            with client.stream('GET','http://127.0.0.1:11434/api/tags') as response:
                response.raise_for_status()
                body=bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body)>262144:
                        raise ValueError('Unexpected model list size')
        data=json.loads(body)
        models=data.get('models')
        if not isinstance(models,list):
            raise ValueError('Invalid model list')
        installed=any(isinstance(m,dict) and (m.get('name')==MODEL or m.get('model')==MODEL) for m in models)
        return item('Ollama model','ready' if installed else 'attention',
                    MODEL+' is installed. Model generation has not been tested.' if installed
                    else 'Ollama responds, but the required model is missing. Run ollama pull '+MODEL+'.')
    except (httpx.HTTPError,ValueError,AttributeError):
        return item('Ollama model','attention','Ollama did not return a usable local model list. Start Ollama and try again.')

def probe(lab_enabled):
    result=[item('Local API','ready','Local readiness endpoint responded.'),
            item('Project Lab','ready' if lab_enabled else 'attention',
                 'Local Lab mode enabled.' if lab_enabled else 'Browser-only mode. Use Start-CodeGuard.ps1 without -BrowserOnly for local Lab tools.')]
    engine=command('docker','info','--format','{{.OSType}}')
    if engine!='linux':
        result.append(item('Docker Linux engine','attention','Start Docker Desktop and wait for its Linux engine.'))
        result.append(item('Sandbox image','unverified','Image check skipped because the Linux engine is unavailable.'))
    else:
        result.append(item('Docker Linux engine','ready','Configured Docker engine reports Linux.'))
        label=command('docker','image','inspect','--format','{{index .Config.Labels "org.codeguard.check-only"}}',IMAGE)
        result.append(item('Sandbox image','ready' if label=='1' else 'attention',
                           IMAGE+' has the expected build-check label. Execution has not been tested.' if label=='1'
                           else 'Image missing or outdated. Run Verify-Windows.ps1 to rebuild and test it.'))
    result.append(ollama_status())
    from release_identity import shell_fingerprint
    try:
        shell=shell_fingerprint()
    except (OSError,ValueError,RuntimeError):
        shell=None
        result.append(item('Built shell','attention','Asset fingerprint unavailable. Run the local verification script.'))
    return dict(release='phase-10',shell_sha256=shell,lab_enabled=lab_enabled,checks=result)

def readiness():
    global _last,_last_at
    if not _lock.acquire(blocking=False):
        return None
    try:
        lab_enabled=os.getenv('CODEGUARD_LAB')=='1'
        if _last and _last['lab_enabled']==lab_enabled and time.monotonic()-_last_at<8:
            return _last
        _last=probe(lab_enabled)
        _last_at=time.monotonic()
        return _last
    finally:
        _lock.release()
