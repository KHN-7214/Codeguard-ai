"""Final local test orchestration. Run against a prepared checkout and a local server.

The JSON report stores statuses and timings only, not code, model answers, credentials
or command output. Each invocation starts a fresh report. No deployment occurs.
"""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
import asyncio

ROOT=Path(__file__).resolve().parent

@dataclass(frozen=True)
class Stage:
    name: str
    kind: str
    command: tuple[str,...]
    timeout: int=180
    skip: str=''

def plan(profile,live_ai=False):
    py=sys.executable
    docker=profile=='docker'
    docker_args=('--docker',) if docker else ()
    fixture_skip='Requires the Linux runner or Docker on Windows.'
    local_fixture_skip=fixture_skip if os.name=='nt' and not docker else ''
    lab_fixture_kind='Real Docker / mocked model' if docker else 'Trusted Linux fixture / mocked model'
    def python(name,kind,*args,timeout=180,skip=''):
        return Stage(name,kind,(py,*args),timeout,skip)
    def node(name,*args):
        return Stage(name,'Local JavaScript tests (no hosted service)',('node',*args),240)
    stages=[
        python('Python analyzer','API / local','test_api.py'),
        python('Startup self-test','Actual loopback HTTP','serve_local.py','--smoke'),
        python('Cloud contract','Mocked hosted services','test_cloud.py'),
        python('API readiness','API / local','test_readiness.py'),
        python('Debugger contract','Local fixtures','test_debug_tools.py'),
        python('AI syntax','Local fixtures','test_ai_syntax.py'),
        python('AI quality contract','Mocked model / fixtures','test_ai_quality.py'),
        python('Phase 1 case schema','Mocked model','test_phase1.py'),
        python('Phase 2 audit and edits','Mocked model','test_phase2.py'),
        python('Streaming contract','Mocked model','test_stream.py'),
        python('Hosted capacity','Mocked services','test_capacity.py'),
        python('Feature contracts',lab_fixture_kind,'test_features.py',*docker_args,skip=local_fixture_skip),
        python('Project archive and trace','Real Docker' if docker else 'Trusted Linux fixture','test_studio.py',*docker_args,skip=local_fixture_skip),
        python('Local Lab contract','Trusted Linux Python fixture when available','lab_checks.py'),
        python('Phase 7 diagnostics and reports','Mocked services / local API','test_release.py'),
        python('Phase 9 source bundle and integrity','Actual temporary Git repository / local ZIP','test_bundle.py'),
        python('Phase 10 release identity and preflight','Local source / synthetic configuration and report fixtures','test_final.py'),
        node('Code review','review-tests.mjs'),
        node('Browser runtime','runner-tests.mjs'),
        node('Trace visualizer','--experimental-strip-types','visual-tests.mjs'),
        node('Structured visualizer','structured-tests.mjs'),
        node('Backup validation','backup-tests.mjs'),
        node('Edge gateway contracts','edge/test.mjs'),
        python('HTTP release workload','Actual loopback HTTP','release_check.py',timeout=240),
        python('Workspace browser','Real Chromium / mocked Lab','test_browser.py','chromium',timeout=420),
    ]
    needs_docker='Requires Docker Linux engine and a rebuilt CodeGuard image.'
    execution_kind='Real Docker / mocked model' if docker else 'Real browser / trusted Linux fixture / mocked model'
    stages += [
        python('All language run, repair and build','Real browser / Docker and browser runtimes','verify_languages.py',timeout=1800,skip='' if docker else needs_docker),
        python('Phase 1 browser',execution_kind,'test_phase1.py','--browser',*docker_args,timeout=420,skip=fixture_skip if os.name=='nt' and not docker else ''),
        python('Phase 2 browser',execution_kind,'test_phase2.py','--browser',*docker_args,timeout=420,skip=fixture_skip if os.name=='nt' and not docker else ''),
        python('Phase 3 charts and exports','Real Chromium / browser runtime','test_phase3.py',timeout=420),
        python('Phase 4 project and benchmark','Real Chromium / '+('real Docker' if docker else 'mocked benchmark'),'test_phase4.py',*docker_args,timeout=420),
        python('Phase 5 resizing and mobile width','Real Chromium','test_phase5.py',timeout=420),
        python('Phase 6 local backup and privacy','Real Chromium / Neon blocked','test_phase6.py',timeout=420),
        python('Phase 7 readiness and offline shell','Real Chromium / actual local API','test_phase7.py',timeout=420),
        python('Phase 8 examples and recovery','Real Chromium / '+('Docker and browser execution' if docker else 'browser execution and sample loading'),'test_phase8.py',*docker_args,timeout=900),
        python('Live Ollama solve, debug and cost','Real Ollama / Docker','ai_quality.py',timeout=1800,skip='' if live_ai else 'Opt in to live AI checks.'),
        python('Live Ollama cases, project edits and alternatives','Real Ollama / Docker','live_ai_phases.py',timeout=1800,skip='' if live_ai else 'Opt in to live AI checks.'),
        Stage('Live Neon / hosted deployment','External services',(),skip='Not part of local verification. No data or deployment changes.'),
    ]
    return stages

def now():
    return datetime.now(timezone.utc).isoformat()

def save_report(path,report):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    # Replace atomically, so an interrupted run cannot leave truncated JSON.
    tmp=None
    try:
        with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=path.parent,prefix='.verification-',suffix='.tmp',delete=False) as handle:
            tmp=Path(handle.name)
            json.dump(report,handle,indent=2,ensure_ascii=False)
            handle.write('\n')
        tmp.replace(path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)

def run_stage(stage):
    result=subprocess.run(stage.command,cwd=ROOT,timeout=stage.timeout)
    return result.returncode

def execute(stages,path,profile,run=run_stage,identity=None,live_ai=False):
    report=dict(schema=2,phase=10,profile=profile,identity=identity,live_ai=live_ai,started_at=now(),overall='in_progress',
                stages=[dict(name=s.name,kind=s.kind,status='skipped' if s.skip else 'not_run',
                             **({'reason':s.skip} if s.skip else {})) for s in stages])
    save_report(path,report)
    interrupted=False
    for stage,row in zip(stages,report['stages']):
        if stage.skip:
            print(f'SKIP {stage.name}: {stage.skip}',flush=True)
            continue
        print(f'\n=== {stage.name} ({stage.kind}) ===',flush=True)
        row['status']='running'
        save_report(path,report)
        start=time.monotonic()
        try:
            code=run(stage)
            row.update(status='passed' if code==0 else 'failed',exit_code=code)
        except subprocess.TimeoutExpired:
            row.update(status='failed',reason='Timed out')
        except OSError:
            row.update(status='failed',reason='Unable to start test process')
        except KeyboardInterrupt:
            row['status']='interrupted'
            interrupted=True
        finally:
            row['seconds']=round(time.monotonic()-start,2)
            save_report(path,report)
        print(row['status'].upper(),stage.name,flush=True)
        # Continue independent stages after a failure so the report identifies all failures.
        if interrupted:break
    counts={status:sum(r['status']==status for r in report['stages'])
            for status in ('passed','failed','skipped','interrupted','not_run','running')}
    report.update(counts=counts,finished_at=now(),
                  overall='interrupted' if interrupted else 'failed' if counts['failed']
                  else 'passed_with_skips' if counts['skipped'] else 'passed')
    save_report(path,report)
    print('\nVerification:',report['overall'],counts,'\nReport:',path,flush=True)
    return 130 if interrupted else int(bool(counts['failed'] or counts['not_run'] or counts['running']))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile',choices=('browser','docker'),default='browser')
    parser.add_argument('--live-ai',action='store_true')
    parser.add_argument('--report',type=Path,default=ROOT/'reports'/'phase10-verification.json')
    args=parser.parse_args()
    if args.live_ai and args.profile!='docker':
        parser.error('--live-ai requires --profile docker.')
    if not __debug__:
        parser.error('Run Python without -O; assertions must be enabled.')
    # Browser exercises target this exact server; do not test an unrelated listener.
    from serve_local import verify
    from release_identity import identify
    try:
        identity=identify()
        asyncio.run(verify('http://127.0.0.1:8000/'))
    except Exception as exc:
        save_report(args.report,dict(schema=2,phase=10,profile=args.profile,
                    overall='failed',finished_at=now(),stages=[],reason='Local server preflight failed'))
        print('Local server preflight failed:',type(exc).__name__,flush=True)
        return 1
    return execute(plan(args.profile,args.live_ai),args.report,args.profile,identity=identity,live_ai=args.live_ai)

if __name__=='__main__':
    raise SystemExit(main())
