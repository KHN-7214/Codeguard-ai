"""Local practice workspace checks. Pass --docker to test the actual image."""
import io
import sys
import zipfile
from fastapi.testclient import TestClient
from api import app
from lab import validate, container
from lab_checks import fixture

def check_archive():
    c = TestClient(app)
    files = {'main.py': 'from lib.answer import answer', 'lib/answer.py': 'answer = 42'}
    r = c.post('/api/project-zip', json=dict(files=files, entry='lib/answer.py'))
    assert r.status_code == 200
    def unpack(data):
        return c.post('/api/project-zip', content=data, headers={'content-type':'application/zip'})
    assert unpack(r.content).json() == dict(files=files,entry='lib/answer.py')
    for filename in ['../main.py','/main.py','a//b.py','app.exe']:
        buf = io.BytesIO()
        with zipfile.ZipFile(buf,'w') as archive:
            archive.writestr(filename,'x')
        assert unpack(buf.getvalue()).status_code == 400
    print('ZIP checks passed')

def check_traces(run):
    for lang, name, program in [
        ('Python','src/main.py','def add(n):\n    value = n + 2\n    return value\nprint(add(40))'),
        ('JavaScript','src/main.js','function add(n) {\n  let value = n + 2;\n  return value;\n}\nconsole.log(add(40));')
    ]:
        job=dict(files={name:program},entry=name,language=lang,input='',action='trace')
        validate(job)
        result=run(job)
        assert result['output'].strip()=='42' and not result['error'],result
        assert any(f['line']==3 and f['values'].get('value')=='42' and len(f['stack'])>=2 and f['memory'] for f in result['frames']),result
        print(lang,'nested trace passed')
    job=dict(files={'main.py':'from lib.answer import answer\nprint(answer)','lib/answer.py':'answer=42'},
             entry='main.py',language='Python',input='',action='run')
    validate(job)
    assert run(job)['output'].strip()=='42'
    print('Folder import passed')

if __name__=='__main__':
    check_archive()
    check_traces(container if '--docker' in sys.argv else fixture)
    print('Studio checks complete.')
