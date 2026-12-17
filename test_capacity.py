"""Exercise hosted limits with fake identities and services only."""
import unittest
import os
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event
from unittest.mock import patch
import httpx
from fastapi import HTTPException
import hosted
from lab_checks import example

class Limits(unittest.TestCase):
    def setUp(self):
        hosted._recent.clear()
        self.job=example('Python')

    def test_concurrency(self):
        ready,done=Barrier(4),Event()
        def hold(*args):
            ready.wait(10)
            done.wait(10)
            return {'output':'42'}
        def identify(url,**kw):
            return httpx.Response(200,json=kw['headers']['Authorization'][7:])
        with patch('hosted.httpx.post',side_effect=identify),patch('hosted.send',side_effect=hold),ThreadPoolExecutor(3) as pool:
            pending=[pool.submit(hosted.dispatch,'Bearer '+str(i),self.job) for i in range(3)]
            try:
                ready.wait(10)
                with self.assertRaises(HTTPException) as err:
                    hosted.dispatch('Bearer extra',self.job)
                self.assertEqual(err.exception.status_code,503)
            finally:
                done.set()
            for f in pending:self.assertEqual(f.result()['output'],'42')
        self.assertFalse(hosted._active)

    def test_account(self):
        with patch('hosted.time.monotonic',return_value=1) as clock:
            with hosted.account_slot('one'):
                with self.assertRaises(HTTPException) as err:
                    with hosted.account_slot('one'):self.fail()
                self.assertEqual(err.exception.status_code,429)
            for _ in range(7):
                with hosted.account_slot('one'):pass
            with self.assertRaises(HTTPException) as err:
                with hosted.account_slot('one'):self.fail()
            self.assertEqual(err.exception.status_code,429)
            with hosted.account_slot('two'):pass
            clock.return_value=62
            with hosted.account_slot('one'):pass

    def test_failure_cleanup(self):
        with patch('hosted.httpx.post',return_value=httpx.Response(200,json='one')),patch('hosted.send',side_effect=HTTPException(502)):
            for _ in range(4):
                with self.assertRaises(HTTPException) as err:hosted.dispatch('Bearer test',self.job)
                self.assertEqual(err.exception.status_code,502)
        self.assertFalse(hosted._active)

    def test_configuration(self):
        with patch.dict(os.environ,{'CG_HOSTED':'0','RENDER':'true','CG_AI_KEY':'a'*40}):
            self.assertTrue(hosted.enabled())
            for url in ['', 'http://example.invalid','https://u:p@example.invalid','https://example.invalid/?key=test']:
                with patch.dict(os.environ,{'CG_AI_URL':url}),self.assertRaises(HTTPException):
                    hosted.service('AI')

if __name__=='__main__':unittest.main()
