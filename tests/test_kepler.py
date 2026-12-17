"""Protect the pinned public Q1 data and prevent silent target/quality mismatches."""
import json
from pathlib import Path
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import kepler


class KeplerTests(unittest.TestCase):
    def test_pinned_kepler_data(self):
        kepler.verify(ROOT / 'web', kepler.PLANETS)
        with self.assertRaises(ValueError):
            kepler.verify(ROOT / 'web', {'Kepler-6 b': 1})
        with self.assertRaisesRegex(ValueError, 'digest'):
            kepler.extract(b'truncated', *kepler.STARS[0][1::2])

    def test_published_period_requires_matching_study_and_no_limit_flag(self):
        refs=[['Esteves', 'https://ui.adsabs.harvard.edu/abs/2015ApJ...804..150E/abstract']]
        rows=[[0,None,None,None,None,[3.2346996,None,None,0]]]
        kepler.check_period('Kepler-6 b',rows,refs,'kepler-6-b')
        with self.assertRaises(ValueError):
            kepler.check_period('Kepler-6 b',rows,[['other','https://example.com/']],'kepler-6-b')
        rows[0][5][3]=1
        with self.assertRaises(ValueError):
            kepler.check_period('Kepler-6 b',rows,refs,'kepler-6-b')

    def test_reject_partial_or_switched_series(self):
        content=(ROOT / 'web' / kepler.SNAPSHOT).read_text()
        for edit in [{'star':'Kepler-7'}, {'flagged':228}, {'kic':10874614}, {'period':3.2346996}]:
            rows=json.loads(content)
            rows[0].update(edit)
            with self.assertRaises(ValueError):
                kepler.validate(rows)
        rows=json.loads(content)
        rows[1]['points'][5]=rows[1]['points'][4]
        with self.assertRaises(ValueError):
            kepler.validate(rows)
