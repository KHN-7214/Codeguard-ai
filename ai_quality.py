"""Step 39. Exercise the local model using fixed classroom problems."""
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
    for block in re.findall(r'```(?:python|py)?[ \t]*\r?\n(.*?)```', answer, re.S|re.I) or [answer]:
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
    _,_,name,cases = TASKS[mode]
    if mode == 'cost':
        text = re.sub(r'[\s*`_]', '', answer.lower()).replace('²','^2')
        for field,bound in [('time','n^2'),('space','1')]:
            labels = re.findall(field+r'(?:complexity)?[:=]o\(([^)]+)\)', text)
            if not labels or labels[-1]!=bound:
                raise ValueError('Expected '+field+' O('+bound+') in final labels')
        return 'time O(n^2), auxiliary space O(1)'
    source = function_source(answer,name)
    # Never execute model output on the host. Only the selected function is
    # included in the existing network-disabled, disposable lab container.
    program = source+'\n'+''.join(f'print({name}({arg!r}))\n' for arg,_ in cases)
    job = dict(language='Python',entry='main.py',files={'main.py':program},action='run',input='')
    validate(job)
    result = container(job)
    if result['error'] or result['output'].splitlines()!=[str(v) for _,v in cases]:
        raise ValueError('Check the generated function and output: '+repr(result)[:300])
    if mode=='debug' and not re.search(r'exclus|off.by.one|not includ|doesn.t includ|stops? (?:at|before)|up to but|non.inclusive|excluded|excludes|omits|end point|n\s*-\s*1',answer,re.I):
        raise ValueError('4 cases passed. Review the explanation of the range endpoint manually.')
    return '4 cases passed'

def main():
    folder = Path(tempfile.mkdtemp(prefix='codeguard-quality-'))
    print('Saved answers:',folder,flush=True)
    failures=0
    for mode,(source,question,name,_) in TASKS.items():
        print('Checking', mode, flush=True)
        if name:
            question+=' Put the single requested Python function in a fenced python block. No imports, attributes, annotations, input or printing. Use simple arithmetic, loops, range or sum.'
        try:
            job=dict(action=mode,language='Python',files={'main.py':source},entry='main.py',input='',question=question)
            validate(job)
            answer=ai(job)['output']
            (folder/(mode+'.txt')).write_text(answer,encoding='utf8')
            print('PASS',mode,assess(mode,answer),flush=True)
        except Exception as exc:
            failures+=1
            print('REVIEW',mode,str(exc)[:400],flush=True)
    print(f'{3-failures}/3 quality checks passed')
    return int(bool(failures))

if __name__=='__main__':
    raise SystemExit(main())
