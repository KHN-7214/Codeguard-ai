"""Check the Python suggestion workflow without contacting Ollama or Docker."""
import unittest
from unittest.mock import patch
from lab import ai, python_issue

job = dict(language='Python', action='solve', question='Return one.')
good = '```python\ndef one():\n    return 1\n```'
bad = '```python\ndef one()\n    return 1\n```'

def reply(text):
    return dict(output=text, error='')

class SyntaxChecks(unittest.TestCase):
    def test_compile_only(self):
        self.assertEqual(python_issue('```py\nraise RuntimeError()\n```'), '')
        self.assertIn('block 2, line 1',python_issue(good+'\n'+bad))
        self.assertTrue(python_issue('No solution'))
        self.assertTrue(python_issue('```python\nx=1'))

    def test_first_pass(self):
        with patch('lab.generate',return_value=reply(good)) as generate:
            self.assertEqual(ai(job),reply(good))
            self.assertEqual(generate.call_count,1)

    def test_retry(self):
        with patch('lab.generate',side_effect=[reply(bad),reply(good)]) as generate:
            result=ai(dict(job,action='debug',entry='main.py',files={'main.py':'x='}))
            self.assertIn(good,result['output'])
            self.assertFalse(result['error'])
            self.assertIn('line 1',generate.call_args.args[0])

    def test_stops_after_one_retry(self):
        for second in [reply(bad), TimeoutError()]:
            with patch('lab.generate',side_effect=[reply(bad),second]) as generate:
                self.assertIn('Review required',ai(job)['error'])
                self.assertEqual(generate.call_count,2)

    def test_other_modes(self):
        for other in [dict(job,language='Java'),dict(job,action='cost',entry='main.py',files={})]:
            with patch('lab.generate',return_value=reply('text')) as generate:
                self.assertEqual(ai(other),reply('text'))
                self.assertEqual(generate.call_count,1)

if __name__=='__main__':
    unittest.main()
