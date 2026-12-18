"""Non-deploying configuration review. No HTTP, cloud credentials retrieval, or provider writes.

This is a local check of environment variable shapes, not a live provider test and
not permission to publish. Do not copy production secrets into this checkout.
"""
import argparse
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
import ipaddress

ROOT=Path(__file__).resolve().parent
PROFILES=('local','web','ai','runner','full')

def endpoint(value,path):
    try:
        u=urlsplit(value)
        if (u.scheme!='https' or not u.hostname or u.username or u.password or
                u.query or u.fragment or u.path!=path or u.port not in (None,443) or
                u.hostname.lower() in ('localhost','localhost.localdomain')):
            return None
        try:
            addr=ipaddress.ip_address(u.hostname)
            if addr.is_loopback or addr.is_unspecified:return None
        except ValueError:pass
        return u.hostname.lower()
    except (ValueError,TypeError):return None

def strong_shape(value):
    # Shape checks only; an actual generated random secret is still required.
    return isinstance(value,str) and len(value)>=32 and not any(c.isspace() for c in value) and len(set(value))>=8 and not re.search(r'(placeholder|replace.?me|change.?me|example.?key)',value,re.I)

def examine(profile,env,root=ROOT):
    if profile not in PROFILES:raise ValueError('Unknown profile.')
    rows=[]
    def add(name,ok,note):rows.append({'name':name,'status':'pass' if ok else 'blocked','note':note})
    render=(root/'render.yaml').read_text(encoding='utf-8')
    add('Automatic Render deploys',bool(re.search(r'^\s*autoDeployTrigger:\s*off\s*$',render,re.M)),'Review remote settings separately. No deploy command is run.')
    if profile=='local':
        add('Local mode',env.get('CG_HOSTED')!='1' and env.get('RENDER')!='true','Keep local tools on loopback.')
        return rows
    add('Hosted mode',env.get('CG_HOSTED')=='1' and env.get('CODEGUARD_LAB')!='1','Hosted web process must not enable local Lab.')
    origin=env.get('CG_ORIGIN','')
    add('Edge origin',bool(re.fullmatch(r'https://[a-z0-9-]+\.onrender\.com',origin)),'Use the approved HTTPS Render origin, with no path or trailing slash.')
    required=['CG_EDGE_KEY']
    ai=profile in ('ai','full')
    runner=profile in ('runner','full')
    if ai:required.append('CG_AI_KEY')
    if runner:required.append('CG_RUNNER_KEY')
    for name in required:add(name,strong_shape(env.get(name,'')),'Require a separately generated random secret; values are never printed.')
    configured=[env.get(k) for k in ('CG_EDGE_KEY','CG_AI_KEY','CG_RUNNER_KEY') if env.get(k)]
    add('Independent shared secrets',len(configured)==len(set(configured)),'Never reuse edge, AI or runner keys.')
    ai_host=endpoint(env.get('CG_AI_URL',''),'/internal/ai')
    runner_host=endpoint(env.get('CG_RUNNER_URL',''),'/run')
    add('AI route',bool(ai_host) if ai else not env.get('CG_AI_URL'),'AI URL must match the selected profile; leave empty for disabled AI.')
    add('Runner route',bool(runner_host) if runner else not env.get('CG_RUNNER_URL'),'Runner URL must match the selected profile; leave empty for disabled execution.')
    if runner:
        add('Dedicated runner endpoint',bool(runner_host and runner_host!=endpoint(origin,'') and runner_host!=ai_host),'Use a dedicated isolated runner and private TLS gateway, not the web or AI endpoint.')
    return rows

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile',choices=PROFILES,default='local')
    args=parser.parse_args()
    rows=examine(args.profile,os.environ)
    for row in rows:print(row['status'].upper()+': '+row['name']+' — '+row['note'])
    print('Local shape checks only. Provider settings, account separation, quotas, isolation, security review and explicit release approval remain unverified. No deployment performed.')
    return int(any(row['status']=='blocked' for row in rows))
if __name__=='__main__':raise SystemExit(main())
