"""Optional live quality smoke tests for new local Ollama actions.
All inputs are fixed fixtures; no user project is changed.
"""
import json
import re
from lab import ai, container, validate

def run_checked(job):
    validate(job)
    result=container(job)
    assert not result['error'],result
    return result

def check_output(job,examples):
    for inp,expected in examples:
        result=run_checked(dict(job,action='run',input=inp))
        assert result['output'].replace('\r\n','\n').removesuffix('\n')==expected,result

def cases_check(model=ai):
    job=dict(action='cases',language='Python',entry='main.py',
             files={'main.py':'print(2*int(input()))'},input='',
             question='Read exactly one signed integer from stdin and print twice that integer on one line, with no prompt or label. Include a positive integer, zero, and a negative integer.')
    result=model(job)
    assert not result.get('error'),result
    cases=result['cases']
    assert 3<=len(cases)<=6, 'Expected three to six test cases.'
    values=[int(c['input']) for c in cases]
    assert 0 in values and any(v<0 for v in values) and any(v>0 for v in values), 'Expected positive, zero and negative cases.'
    for c in cases:
        n=int(c['input'])
        assert c['expected'].removesuffix('\n')==str(n*2),c
    check_output(job,[(c['input'],c['expected'].removesuffix('\n')) for c in cases])

def patch_check(model=ai):
    job=dict(action='project_patch',language='Python',entry='main.py',
             files={'main.py':'from helper import twice\nprint(twice(int(input())))',
                    'helper.py':'def twice(n):\n    return n + 1'},
             input='7',question='Make twice(n) return two times n. Repair helper.py only; preserve the interface and main.py.')
    result=model(job)
    assert not result.get('error'),result
    edits=result['edits']
    assert all(e['file']=='helper.py' for e in edits),edits
    rows=job['files']['helper.py'].split('\n')
    for edit in edits:
        assert rows.count(edit['before'])==1
        rows[rows.index(edit['before'])]=edit['after']
    job['files']['helper.py']='\n'.join(rows)
    checked=run_checked(dict(job,action='check',input=''))
    assert checked.get('checked') is True
    check_output(job,[('0','0'),('7','14'),('-3','-6')])

def alternatives_check(model=ai):
    job=dict(action='alternatives',language='Python',entry='main.py',
             files={'main.py':'# Full program goes here'},input='5',
             question='Read one nonnegative integer n (0 <= n <= 1000). Print only the integer sum from 1 to n, with no prompts or labels. Use int(input()) without a prompt. Compare a loop with the arithmetic formula. Provide one complete runnable Python program.')
    result=model(job)
    assert not result.get('error'),result
    blocks=re.findall(r'^'+chr(96)*3+r'(?:python|py|python3)[ \t]*\n([\s\S]*?)^'+chr(96)*3+r'[ \t]*$',result['output'],re.M)
    assert len(blocks)==1 and '[Answer limit reached]' not in result['output'],'Expected one complete Python implementation.'
    job['files']['main.py']=blocks[0]
    check_output(job,[('0','0'),('5','15'),('10','55')])

def main():
    failures=[]
    for fn in (cases_check,patch_check,alternatives_check):
        feedback=''
        for i in range(2):
            try:
                def attempt(job):
                    return ai(dict(job,question=job['question']+feedback))
                fn(attempt)
                print('PASS',fn.__name__,flush=True);break
            except Exception as exc:
                print('Retry' if i==0 else 'FAIL',fn.__name__,str(exc)[:300],flush=True)
                if i==1:failures.append(fn.__name__)
                else:feedback=' Correct the preceding failed attempt: '+str(exc)[:300]
    if failures:raise SystemExit('Review required: '+', '.join(failures))
    print('New live AI smoke checks passed. Only these fixtures were verified.')

if __name__=='__main__':main()
