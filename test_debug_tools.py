"""Regression cases for explanations and AI debugging, without sending code."""
from unittest.mock import patch
from test_api import query
from lab import ai
import json

def check():
    source='d = {"x":1,\n "x":2}\nassert (False, "bad")\nitems = [2,1].sort()'
    findings=query(source).json()
    for title,line in [('Duplicate dictionary key',1),('Assertion always passes',2),('Assigned list method result',3)]:
        assert any(i['title']==title and i['n']==line and i['hint'] for i in findings),findings
    assert not query('d={"x":1,"y":2}\nassert len(d)==2, "bad"\nitems=sorted([2,1])').json()
    job=dict(action='debug',entry='main.py',language='Python',files={'main.py':'print(1/0)'},input='9'*900,question='')
    with patch('lab.generate',return_value=dict(output='',error='')) as generate:
        generate.return_value['output']=chr(96)*3+'python\nprint(1)\n'+chr(96)*3
        assert not ai(job)['error']
        request=json.loads(generate.call_args.args[1])
        assert len(request['sample_input'])==800 and request['input_truncated']
    print('Debugging checks passed')

if __name__=='__main__':
    check()
