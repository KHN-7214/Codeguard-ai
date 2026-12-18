"""Review a local verification report against the current source and built shell.

A matching report is local test evidence, never a signature or production approval.
"""
import argparse
import json
from pathlib import Path
from release_identity import identify
from verify_release import plan

ROOT=Path(__file__).resolve().parent

def review(report,identity):
    if not isinstance(report,dict) or report.get('schema')!=2 or report.get('phase')!=10:
        raise ValueError('Old or incompatible report. Run current verification.')
    if report.get('identity')!=identity:
        raise ValueError('Report does not match this source, checkout state or built shell. Verify again.')
    profile=report.get('profile')
    live=report.get('live_ai')
    if profile not in ('browser','docker') or not isinstance(live,bool) or (live and profile!='docker'):
        raise ValueError('Invalid verification profile.')
    expected=plan(profile,live)
    rows=report.get('stages')
    if not isinstance(rows,list) or len(rows)!=len(expected):
        raise ValueError('Verification report is incomplete.')
    for row,stage in zip(rows,expected):
        if not isinstance(row,dict) or row.get('name')!=stage.name or row.get('kind')!=stage.kind:
            raise ValueError('Unexpected verification stages.')
        if row.get('status')!=('skipped' if stage.skip else 'passed'):
            raise ValueError('A required stage did not pass: '+stage.name)
    counts={'passed':sum(r['status']=='passed' for r in rows),'failed':0,'skipped':sum(r['status']=='skipped' for r in rows),'interrupted':0,'not_run':0,'running':0}
    if report.get('counts')!=counts or report.get('overall')!=('passed_with_skips' if counts['skipped'] else 'passed'):
        raise ValueError('Report summary does not match its stages.')
    return {'profile':profile,'live_ai':live,'counts':counts,'skipped':[r['name'] for r in rows if r['status']=='skipped']}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report',type=Path,default=ROOT/'reports'/'phase10-verification.json')
    args=parser.parse_args()
    try:
        if args.report.stat().st_size>1000000:raise ValueError('Oversized report.')
        result=review(json.loads(args.report.read_text(encoding='utf-8')),identify())
    except (OSError,ValueError,RuntimeError) as exc:parser.exit(1,'Review blocked: '+str(exc)+'\n')
    print('Matching local report:',result['profile'],'; live AI:',result['live_ai'],result['counts'])
    for name in result['skipped']:print('Not verified:',name)
    print('Public release remains unapproved. No deployment was performed.')
if __name__=='__main__':main()
