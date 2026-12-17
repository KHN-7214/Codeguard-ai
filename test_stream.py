"""Offline checks for local chat and request context."""
import json
from unittest import IsolatedAsyncioTestCase,main
from unittest.mock import patch
from contextlib import asynccontextmanager
import lab

class Fake:
    async def __aenter__(self):return self
    async def __aexit__(self,*args):pass
    @asynccontextmanager
    async def stream(self,*args,**kwargs):yield self
    def raise_for_status(self):pass
    async def aiter_lines(self):
        yield '{"response":"hello "}'
        yield '{"response":"world","done":true}'

class Streaming(IsolatedAsyncioTestCase):
    async def test_chunks(self):
        with patch('httpx.AsyncClient',return_value=Fake()):
            parts=[json.loads(x) async for x in lab.chat_chunks('test','hello')]
            self.assertEqual(''.join(p.get('delta','') for p in parts),'hello world')
            self.assertTrue(parts[-1]['done'])
            stream=lab.chat_chunks('test','ask')
            await anext(stream)
            self.assertTrue(lab.lock.locked())
            await stream.aclose()
            self.assertFalse(lab.lock.locked())
    async def test_context(self):
        job=dict(action='debug',entry='main.py',files={'main.py':'x=1'},language='Python',level='advanced',diagnostic='E'*1000)
        task,prompt=lab.ai(job,prepare_chat=True)
        self.assertIn('invariants',task)
        self.assertEqual(len(json.loads(prompt)['last_run_error']),900)

if __name__=='__main__':main()
