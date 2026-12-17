import os, unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from api import app
from lab_checks import example
from private_runner import app as runner

class Hosting(unittest.TestCase):
    @patch.dict(os.environ,{'CG_HOSTED':'1','CG_EDGE_KEY':'e'*40,'CG_RUNNER_KEY':'r'*40,'CG_RUNNER_URL':'https://runner.invalid/run','CG_AI_KEY':'a'*40,'CG_AI_URL':'https://worker.invalid/internal/ai'})
    def test_hosted(self):
        c=TestClient(app)
        self.assertEqual(c.get('/health').status_code,200)
        self.assertEqual(c.get('/').status_code,403)
        c.headers['x-cg-edge']='e'*40
        self.assertEqual(c.get('/').status_code,200)
        job=example('Python')
        self.assertEqual(c.post('/api/lab',json=job).status_code,401)
        c.headers['Authorization']='Bearer test'
        import httpx
        with patch('hosted.httpx.post',return_value=httpx.Response(401)):
            self.assertEqual(c.post('/api/lab',json=job).status_code,401)
        for action in ['run','review']:
            with patch('hosted.httpx.post',side_effect=[httpx.Response(200,json='test-user'),httpx.Response(200,json={'output':'ok','error':''})]):
                res=c.post('/api/lab',json=dict(job,action=action))
                self.assertEqual(res.json()['output'],'ok')
                self.assertEqual(res.headers['cache-control'],'no-store')
        private=TestClient(runner)
        self.assertEqual(private.post('/run',json=job).status_code,403)
        private.headers['Authorization']='Bearer '+'r'*40
        self.assertEqual(private.post('/run',json=dict(job,entry='../foo')).status_code,400)
        with patch('private_runner.container',return_value={'output':'42','error':''}):
            self.assertEqual(private.post('/run',json=job).json()['output'],'42')

if __name__=='__main__':unittest.main()
