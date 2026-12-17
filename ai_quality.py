"""Step 39. Exercise the local model using fixed classroom problems."""
import argparse
import ast
import re
import tempfile
from pathlib import Path
from lab import ai, container, validate

TASKS = {
    'solve': ('', 'Write def sum_even(values) returning the sum of all even integers in a list, including negatives. Return zero for an empty list.',
              'sum_even', [([],0),([1,3],0),([-8,5,2],-6),([4,4,0,3],8)]),
    'debug': ('def total(n):\n    return sum(range(1, n))',
              'Explain why total(4) gives 6 instead of 10. Fix total(n) to sum 1 through n inclusive for nonnegative n. Keep its name.',
              'total', [(0,0),(1,1),(4,10),(10,55)]),
    'cost': ('def pairs(values):\n    count = 0\n    for x in values:\n        for y in values:\n            if x < y:\n                count += 1\n    return count',
             'For a list of length n, use unit-cost arithmetic. End with two separate lines Time: O(...) and Auxiliary space: O(...).', '', [])
}

def function_source(answer, name):
    for block in re.findall(r'```(?:python3|python|py)?[ \t]*\r?\n(.*?)```', answer, re.S|re.I) or [answer]:
        try:
            tree = ast.parse(block.strip())
        except SyntaxError:
            continue
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and node.name == name:
                if node.decorator_list or any(isinstance(x,(ast.Import,ast.ImportFrom,ast.Attribute)) or
                    isinstance(x,ast.Call) and (not isinstance(x.func,ast.Name) or x.func.id not in {'sum','range','len','int'})
                    for x in ast.walk(node)):
                    raise ValueError('Function outside the simple arithmetic test format')
                return ast.unparse(node)
    raise ValueError('Could not extract '+name+' from the response')

def assess(mode, answer):
    if '[Answer limit reached]' in answer:
        raise ValueError('Answer was truncated. Keep the response short.')
    _,_,name,cases = TASKS[mode]
    if mode == 'cost':
        # Normalize math notation before removing Markdown emphasis.
        text = answer.lower().replace('²','^2').replace('\\times','×').replace('\\cdot','×')
        text = re.sub(r'n\s*\*\*\s*2', 'n^2', text)
        text = re.sub(r'n\s*\*\s*n\b','n×n',text)
        text = re.sub(r'[ \t*`_$\\{}]', '', text)
        for field,bounds in [('time',{'n^2','n×n'}),('space',{'1'})]:
            labels = re.findall(field+r'(?:complexity)?(?:[:=]|is)?o\(([^)\n]+)\)', text)
            if not labels:
                raise ValueError('Missing '+field+' label. Use Time: O(...) and Auxiliary space: O(...).')
            if labels[-1] not in bounds:
                raise ValueError('Unexpected '+field+' estimate O('+labels[-1][:50]+'). Review the loop counts and extra storage.')
        return 'time O(n^2), auxiliary space O(1)'
    source = function_source(answer,name)
    # Never execute model output on the host. Only the selected function is
    # included in the existing network-disabled, disposable lab container.
    program = source+'\n'+''.join(f'print({name}({arg!r}))\n' for arg,_ in cases)
    job = dict(language='Python',entry='main.py',files={'main.py':program},action='run',input='')
    validate(job)
    result = container(job)
    if result['error']:
        raise RuntimeError('Lab execution failed: '+str(result['error'])[:240]+' '+str(result['output'])[:120])
    if result['output'].splitlines()!=[str(v) for _,v in cases]:
        raise ValueError('Check the generated function and output: '+repr(result)[:300])
    if mode=='debug' and not re.search(r'exclus|off.by.one|not includ|doesn.t includ|stops? (?:at|before)|up to but|non.inclusive|excluded|excludes|omits|end point|n\s*[-−]\s*1|(?:skips?|misses?|leaves out) (?:the )?(?:last (?:number|value|term)|upper bound|endpoint|n\b)|(?:upper bound|endpoint|last value|\bn\b) (?:is )?not (?:included|counted|added)',answer,re.I):
        raise ValueError('4 cases passed. Review the explanation of the range endpoint manually.')
    return '4 cases passed'

def generate_answer(mode, retry=False):
    source,question,name,_ = TASKS[mode]
    if name:
        question+=' Return one complete function in a single python fence. No imports, attributes, annotations, input or printing. Use only arithmetic, loops, range or sum.'
    if mode=='debug':
        question+=' In plain text explain the original range stop and whether the final value is included.'
    if mode=='cost':
        question+=' Use plain ASCII labels and ^ for powers. Distinguish the input from extra working memory.'
    if retry:
        question+=' Recalculate independently. Check every requirement and output format. Keep the answer short.'
    job=dict(action=mode,language='Python',files={'main.py':source},entry='main.py',input='',question=question)
    validate(job)
    return ai(job)

def latest():
    root=Path(tempfile.gettempdir())
    folders=[d for d in root.glob('codeguard-quality-*') if d.is_dir() and not d.is_symlink()
             and any((d/(m+'.txt')).is_file() for m in TASKS)]
    return max(folders,key=lambda d:d.stat().st_mtime,default=None)

def main(argv=None):
    parser=argparse.ArgumentParser(description='Check local AI responses in the CodeGuard Lab.')
    parser.add_argument('--recover',action='store_true',help='Recheck the latest saved answers and regenerate only missing or rejected answers.')
    parser.add_argument('--only',choices=list(TASKS))
    args=parser.parse_args(argv)
    if args.only and args.recover:
        parser.error('Use --recover for all checks or --only for one fresh check.')
    previous=latest() if args.recover else None
    if previous:print('Rechecking:',previous)
    folder=Path(tempfile.mkdtemp(prefix='codeguard-quality-'))
    print('Saved answers:',folder,flush=True)
    failed=[]
    modes=[args.only] if args.only else list(TASKS)
    for mode in modes:
        print('Checking',mode,flush=True)
        target=folder/(mode+'.txt')
        try:
            old=previous/target.name if previous else None
            if old and old.is_file() and not old.is_symlink() and old.stat().st_size<=200000:
                try:
                    answer=old.read_text(encoding='utf8')
                    report=assess(mode,answer)
                    target.write_text(answer,encoding='utf8')
                    print('PASS',mode,report,'(saved answer rechecked)',flush=True)
                    continue
                except ValueError as exc:
                    print('Saved answer rejected:',mode,str(exc)[:300],flush=True)
            for attempt in range(2):
                result=generate_answer(mode,bool(attempt))
                answer=result['output']
                target.write_text(answer,encoding='utf8')
                try:
                    if result.get('error'):raise ValueError(result['error'])
                    report=assess(mode,answer)
                except ValueError as exc:
                    if attempt:raise
                    target.rename(folder/(mode+'-first.txt'))
                    print('Retrying',mode,str(exc)[:300],flush=True)
                else:
                    print('PASS',mode,report,flush=True)
                    break
        except Exception as exc:
            failed.append((mode,str(exc)[:400]))
    print(f'{len(modes)-len(failed)}/{len(modes)} quality checks passed')
    for mode,reason in failed:
        print('REVIEW',mode,reason)
        print('Rerun: python ai_quality.py --only',mode)
    return int(bool(failed))

if __name__=='__main__':
    raise SystemExit(main())
