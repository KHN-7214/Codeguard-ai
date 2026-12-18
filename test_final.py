"""Final local release identity, report review and hosted-configuration contracts."""
from copy import deepcopy
import json
from release_identity import identify
from release_review import review
from deployment_preflight import examine
from verify_release import plan

def blocked(profile,env):
    return {r['name'] for r in examine(profile,env) if r['status']=='blocked'}

def test_preflight():
    assert not blocked('local',{})
    assert 'Local mode' in blocked('local',{'CG_HOSTED':'1'})
    edge='aA0bB1cC2dD3eE4fF5gG6hH7iI8jJ9kK!'
    ai='zZ0yY1xX2wW3vV4uU5tT6sS7rR8qQ9pP!'
    runner='mM0nN1oO2pP3qQ4rR5sS6tT7uU8vV9wW!'
    base={'CG_HOSTED':'1','CG_ORIGIN':'https://fixture.onrender.com','CG_EDGE_KEY':edge}
    assert not blocked('web',base)
    assert 'Edge origin' in blocked('web',{**base,'CG_ORIGIN':'https://fixture.onrender.com/'})
    assert 'AI route' in blocked('web',{**base,'CG_AI_URL':'https://fixture.workers.dev/internal/ai'})
    assert 'Independent shared secrets' in blocked('ai',{**base,'CG_AI_KEY':edge,'CG_AI_URL':'https://fixture.workers.dev/internal/ai'})
    assert 'Hosted mode' in blocked('web',{**base,'CODEGUARD_LAB':'1'})
    both={**base,'CG_AI_KEY':ai,'CG_AI_URL':'https://fixture.workers.dev/internal/ai',
          'CG_RUNNER_KEY':runner,'CG_RUNNER_URL':'https://runner.example.invalid/run'}
    assert not blocked('full',both)
    assert 'Dedicated runner endpoint' in blocked('full',{**both,'CG_RUNNER_URL':'https://fixture.onrender.com/run'})
    # Fixture secret content is never exposed in output rows.
    output=json.dumps(examine('full',both))
    assert all(secret not in output for secret in [edge,ai,runner])
    print('Deployment preflight: local/web/full shapes, unsafe mode, reused keys, endpoints and secret redaction passed (synthetic settings).')

def test_report():
    identity=identify()
    assert len(identity['source_sha256'])==len(identity['shell_sha256'])==64
    stages=plan('browser')
    rows=[{'name':s.name,'kind':s.kind,'status':'skipped' if s.skip else 'passed'} for s in stages]
    counts={'passed':sum(not s.skip for s in stages),'failed':0,'skipped':sum(bool(s.skip) for s in stages),'interrupted':0,'not_run':0,'running':0}
    report={'schema':2,'phase':10,'profile':'browser','live_ai':False,'overall':'passed_with_skips','identity':identity,'stages':rows,'counts':counts}
    assert review(report,identity)['counts']==counts
    for mode in ('stale','missing','failed','forged-counts'):
        bad=deepcopy(report)
        if mode=='stale':bad['identity']['shell_sha256']='x'*64
        elif mode=='missing':bad['stages'].pop()
        elif mode=='failed':bad['stages'][0]['status']='failed'
        else:bad['counts']['passed']+=1
        try:review(bad,identity)
        except ValueError:pass
        else:raise AssertionError('Invalid local report accepted: '+mode)
    print('Real source/shell fingerprint and synthetic report: current report, stale report, missing/failed stage and invalid count checks passed.')
if __name__=='__main__':
    test_preflight()
    test_report()
