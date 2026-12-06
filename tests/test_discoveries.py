import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from discoveries import discoveries


def row(name, method="Transit", year="2017", default="1"):
    return dict(pl_name=name, discoverymethod=method, disc_year=year, default_flag=default)


class DiscoveryTests(unittest.TestCase):
    def test_one_vote_per_planet_before_multi_paper_filter(self):
        rows = [row("A b"), row("A b", "Astrometry", default="0"), row("B c"),
                row("New+1 b", "Another method", "2008")]
        report = discoveries(rows, "2026-12-06")
        self.assertEqual(report, discoveries(reversed(rows), "2026-12-06"))
        self.assertEqual(report["total"], 3)
        self.assertEqual([(m["method"], m["count"]) for m in report["methods"]],
                         [("Transit", 2), ("Another method", 1)])
        example = report["methods"][1]["examples"][0]
        self.assertEqual(example["year"], 2008)
        self.assertTrue(example["url"].endswith("New%2B1%20b"))

    def test_examples_follow_current_credit_and_year(self):
        report = discoveries([row("TRAPPIST-1 e", "Other"), row("Early b", year="2001"),
                              row("No date b", year=""), row("Kepler-186 f", year="2014")],
                             "2026-12-06")
        transit = report["methods"][0]
        self.assertEqual(transit["count"], 3)
        self.assertEqual([p["name"] for p in transit["examples"]], ["Kepler-186 f", "Early b"])

    def test_incomplete_or_ambiguous_capture_is_rejected(self):
        for rows in ([], [row("")], [row("A b", method="")], [row("A b", year="unknown")],
                     [row("A b"), row("A b")], [row("A b"), row("B b", default="0")]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                discoveries(rows, "2026-12-06")

    def test_saved_totals_and_retrieval_match_measurement_snapshot(self):
        folder = ROOT / "web/data"
        report = json.loads((folder / "discoveries.json").read_text())
        measurements = json.loads((folder / "index.json").read_text())
        self.assertEqual(report["retrieved"], measurements["retrieved"])
        self.assertGreaterEqual(report["total"], measurements["planets"])
        self.assertLessEqual(report["total"], measurements["source_rows"])
        self.assertEqual(sum(m["count"] for m in report["methods"]), report["total"])
        self.assertEqual(len({m["method"] for m in report["methods"]}), len(report["methods"]))
        for method in report["methods"]:
            self.assertGreater(method["count"], 0)
            self.assertLessEqual(len(method["examples"]), min(2, method["count"]))
