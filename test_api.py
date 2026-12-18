from fastapi.testclient import TestClient
from api import app
client=TestClient(app)
def query(code):
    return client.post('/api/python',content=code)
def test_service():
    assert client.get('/health').json()['ok']
    assert query('raise Exception()').json()==[]
    assert query('x=1\nif True').json()[0]['n']==1
    assert query('x'*100001).status_code==413
    assert len(query('def f(a=[]):\n try: return 1/0\n except: return a == None').json())==4
    assert query('print("1/0")').json()==[]
    assert client.get('/').status_code==200
if __name__=='__main__': test_service()
if __name__ == '__main__':
    assert 'content="/api/python"' in client.get('/').text
    assert client.get('/app.js').status_code == 200
    assert query('def add_item(item, items=[]):\n    items.append(item)\n    return items').json()[0]['title']=='Shared mutable default'
    assert query('def add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items').json()==[]


def test_repairs():
    for op in ['/', '//', '%']:
        line = f'print("π", 100 {op} 0)  # preserve comment'
        issue, = query(line).json()
        corrected = '2'.join(issue['divisor'])
        assert corrected == line.replace(f'{op} 0',f'{op} 2')
        assert query(corrected).json() == []
    assert query('if x==None:\n    pass').json()[0]['replacement']=='if x is None:'
    assert query('if x != None:\n    pass').json()[0]['replacement']=='if x is not None:'
    assert query('if x\n    pass').json()[0]['replacement']=='if x:'

if __name__=='__main__':
    test_repairs()

def test_logic():
    assert query('def f():\n    return 1\n    print(2)').json()[0]['title']=='Unreachable statement'
    assert query('def f(x):\n    if x:\n        return 1\n    print(2)').json()==[]
    assert query('try:\n    f()\nexcept ValueError:\n    pass').json()[0]['title']=='Silent exception'
    assert query('range(0, 4, 0)').json()[0]['title']=='Zero range step'

if __name__=='__main__':
    test_logic()
    print('CodeGuard checks passed')

def test_interactive_headers():
    for path in ['/', '/app.js']:
        headers = client.get(path).headers
        assert headers['cross-origin-opener-policy'] == 'same-origin'
        assert headers['cross-origin-embedder-policy'] == 'require-corp'

if __name__ == '__main__':
    test_interactive_headers()

def test_variable_divisor():
    for op in ('/', '//', '%'):
        issue, = query(f'a = 10\nb = 0\nprint(a {op} b)').json()
        assert issue['n']==2 and issue['type']=='Error' and 'line 2' in issue['msg']
        assert 'if b == 0' in issue['replacement']
        assert not query('a=10\nb=0\n'+issue['replacement']).json()
    for src in ['b=0\nb=2\nprint(10/b)', 'b=0\nif ok: b=2\nprint(10/b)',
                'b=0\nprint("%d" % b)', 'b=0\ndef f(b): return 1/b']:
        assert not query(src).json(),src

if __name__=='__main__': test_variable_divisor()

if __name__=='__main__':
    for assignment in ('b = -0.0','b = a - a','x=0\nb=x'):
        issue,=query('a=10\n'+assignment+'\nprint(a/b)').json()
        assert issue['type']=='Error'
    assert not query('a=10\nb=a-a\nb=2\nprint(a/b)').json()

if __name__=='__main__':
    broken='a = 10\nb = 0\n\nif b == 0:\n    Cannot divide by zero")\nelse:\n    print(a / b)'
    item,=query(broken).json()
    assert item['n']==4 and item['replacement']=='    print("Cannot divide by zero")'
    assert not query(broken.replace(broken.splitlines()[4],item['replacement'])).json()
    print('Missing print repair passed')
