from pathlib import Path
import sys
import unittest
import re

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from orbit_clock import default_period
from records import comparable, comparable_defaults, default_orbit_and_radius, grouped, nearest_estimates, slugs, uncertainty, size_pair


class RecordRules(unittest.TestCase):
    def test_three_dated_sources_must_report_distinct_point_estimates(self):
        refs = [['A','https://example.org/a'], ['B','https://example.org/b'], ['C','https://example.org/c']]
        rows = [[i, f'202{i}-01', 0, [1, None, None, 0]] for i in range(3)]
        def result():
            return comparable(grouped(rows, refs, 0), refs)
        self.assertIsNone(result())
        rows[2][3][0] = 2
        self.assertEqual([r[3][0] for r in result()], [1, 2])
        rows[2][3][3] = 1
        self.assertIsNone(result())
        rows[2][3][3] = None
        self.assertIsNone(result())
        rows[2][3][3] = 0
        rows[2][1] = ''
        self.assertIsNone(result())
        rows[2][1] = '2022'
        refs[2][1] = refs[1][1]
        self.assertIsNone(result())

    def test_new_punctuation_collision_preserves_existing_and_retired_names(self):
        original = slugs(['TRAPPIST-1 e', 'A B'])
        new = slugs(['A/B', 'TRAPPIST-1 e'], original)
        self.assertEqual(new['A B'], 'a-b')
        self.assertTrue(new['A/B'].startswith('a-b--'))
        self.assertEqual(new['TRAPPIST-1 e'], 'trappist-1-e')
        self.assertEqual(slugs(['A B','A/B'], new), new)

    def test_default_summary_uses_one_solution_and_two_point_estimates(self):
        row = [12, '2022-02', 1, None, [1.11955354, None, None, 0], [8.167360306, None, None, 0], None]
        self.assertEqual(default_orbit_and_radius([row]), (12, '8.17', '1.12'))
        self.assertIsNone(default_orbit_and_radius([row, row]))
        row[4][3] = -1
        self.assertIsNone(default_orbit_and_radius([row]))
        row[4] = None
        self.assertIsNone(default_orbit_and_radius([row]))

    def test_measurement_neighbours_require_a_matching_unambiguous_point_estimate(self):
        def record(*values, comparable=True):
            items = [(0, '2026', True, [value, None, None, flag]) for value, flag in values]
            return [items], ({0: True} if comparable else {})

        records = {'A': record((1, 0)), 'B': record((3, 0)), 'C': record((5, 0)),
                   'Limit': record((3, 1)), 'Unknown': record((3, None)), 'Zero': record((0, 0)),
                   'Multiple': record((3, 0), (4, 0)), 'No table': record((3, 0), comparable=False)}
        neighbours = dict(nearest_estimates(comparable_defaults(records, 0)))
        self.assertEqual(neighbours, {'A': ('B', 1, 3), 'B': ('A', 3, 1), 'C': ('B', 5, 3)})
        self.assertEqual(list(nearest_estimates([(2, 'Alone')])), [])

    def test_clock_requires_one_default_and_a_positive_measured_period(self):
        row = [2, '2021-01', 1, None, None, [12.5, None, None, 0], None]
        self.assertIs(default_period([row]), row)
        self.assertIsNone(default_period([row, row]))
        for period in ([12.5, None, None, 1], [1, None, None, None], [0, None, None, 0], None):
            row[5] = period
            self.assertIsNone(default_period([row]))

    def test_size_pair_uses_full_precision_on_both_sides_of_earth_size(self):
        for ratio in (12.733, 0.9207):
            figure = size_pair('A & B', ratio, str(round(ratio, 2)))
            self.assertIn('A &amp; B', figure)
            earth, planet = map(float, re.findall(r' r="([0-9.]+)"', figure))
            self.assertAlmostEqual(planet / earth, ratio)
            self.assertAlmostEqual(max(earth, planet), 48)

    def test_missing_and_asymmetric_uncertainty(self):
        self.assertEqual(uncertainty([1,None,None,0]), 'Unreported')
        self.assertEqual(uncertainty([1,None,-0.2,0]), '+? / −0.2')
        self.assertEqual(uncertainty([1,0.1,-0.2,0]), '+0.1 / −0.2')

class EstimateScaleTests(unittest.TestCase):
    def test_limits_do_not_expand_scale_and_exact_values_stay_distinct(self):
        from records import spread, position
        items = [(0, '', False, [x, None, None, flag]) for x,flag in [(1,0),(1.002,0),(99,1)]]
        bounds = spread(items)
        self.assertEqual(bounds, (1,1.002))
        self.assertIsNone(spread(items[1:]))
        self.assertIn('50.00000%', position([1.001,None,None,0], bounds, True))
        self.assertEqual(position(items[2][3], bounds, False), '')
