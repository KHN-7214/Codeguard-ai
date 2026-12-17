"""Offline regression cases. No model code is executed here."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch
import ai_quality as q

class Quality(TestCase):
    def test_notation(self):
        for term in ['n²','n**2','n * n','n^2','n^{2}',r'n \times n']:
            q.assess('cost',f'**Time complexity:** O({term})\nAuxiliary space: O(1)')
        for text in ['Time: O(n)\nSpace: O(1)','Time: O(n^2)\nSpace: O(n)','Time: O(n²)']:
            with self.assertRaises(ValueError):q.assess('cost',text)

    def test_recover(self):
        with TemporaryDirectory() as td, patch('ai_quality.tempfile.gettempdir',return_value=td):
            old=Path(td)/'codeguard-quality-old'
            old.mkdir()
            (old/'solve.txt').write_text('def sum_even(values): return sum(x for x in values if x%2==0)')
            (old/'debug.txt').write_text(chr(96)*3+'python3\ndef total(n): return sum(range(1,n+1))\n'+chr(96)*3+'\nThe upper bound is not included.')
            (old/'cost.txt').write_text('Time: O(n)\nSpace: O(1)')
            results=[dict(output=s,error='') for s in ('0\n0\n-6\n8','0\n1\n10\n55')]
            with patch.object(q,'container',side_effect=results),patch.object(q,'ai',return_value=dict(output='Time: O(n**2)\nSpace: O(1)',error='')) as model,redirect_stdout(StringIO()):
                self.assertEqual(q.main(['--recover']),0)
                model.assert_called_once()
                self.assertEqual(model.call_args.args[0]['action'],'cost')

    def test_failure_stays_failed(self):
        with TemporaryDirectory() as td, patch('ai_quality.tempfile.gettempdir',return_value=td),patch.object(q,'ai',return_value={'output':'Wrong'}) as model,redirect_stdout(StringIO()) as log:
            self.assertEqual(q.main(['--only','cost']),1)
            self.assertEqual(model.call_count,2)
            self.assertIn('REVIEW cost',log.getvalue())

    def test_bad_function(self):
        with patch.object(q,'container',return_value=dict(error='',output='0\n0\n0\n0')):
            with self.assertRaises(ValueError):q.assess('solve','def sum_even(values): return 0')

if __name__=='__main__':main()
