"""Run with --docker and/or --live to check installed services."""
import sys,json
from unittest.mock import patch
from lab import ai,validate,container
from lab_checks import example,fixture

def check_ai(live=False):
    for mode in ['chat','translate','document','tests','review']:
        job=dict(example('Python'),action=mode,target='JavaScript',
                 question='Explain the calculation briefly.',history=[dict(question='What is the input?',answer='One number.')])
        validate(job)
        if live:
            assert ai(job)['output'].strip()
            print(mode,'model responded',flush=True)
        else:
            with patch('lab.generate',return_value=dict(output='OK',error='')) as mock:
                ai(job)
                prompt=json.loads(mock.call_args.args[1])
                assert prompt['files']==job['files']
                if mode=='chat':assert prompt['recent']==job['history']
                if mode=='translate':assert prompt['target']=='JavaScript'
            print(mode,'request passed')
if __name__=='__main__':
    check_ai()
    run=container if '--docker' in sys.argv else fixture
    result=run(example('Python'))
    assert result['output'].strip()=='42' and result['programMs']>=0 and result['peakKiB']>0,result
    print('Run measurements passed')
    if '--live' in sys.argv:check_ai(True)
    print('Feature checks complete.')
