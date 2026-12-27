"""Automated tests for the container vulnerability security gate."""

import copy
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts/ci/container-security-gate.py"

SPEC = importlib.util.spec_from_file_location("security_gate", SCRIPT)
GATE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GATE)

IMAGE_ID = "sha256:" + "a" * 64


def finding(severity, fixed="2.0.0"):
    return {
        "VulnerabilityID": "CVE-TEST-0001",
        "PkgName": "synthetic-test-package",
        "Severity": severity,
        "InstalledVersion": "1.0.0",
        "FixedVersion": fixed,
    }


def report(findings=None):
    return {
        "SchemaVersion": 2,
        "ArtifactType": "container_image",
        "Metadata": {"ImageID": IMAGE_ID},
        "Results": [{
            "Target": "synthetic-test-image",
            "Class": "os-pkgs",
            "Vulnerabilities": findings,
        }],
    }


class SecurityGateTests(unittest.TestCase):

    def evaluate(self, data):
        return GATE.evaluate_report(data, IMAGE_ID)

    def test_clean_image_passes(self):
        counts, blocking = self.evaluate(report([]))
        self.assertEqual(sum(counts.values()), 0)
        self.assertEqual(blocking, [])

    def test_null_vulnerability_list_passes(self):
        counts, blocking = self.evaluate(report(None))
        self.assertEqual(sum(counts.values()), 0)
        self.assertEqual(blocking, [])

    def test_report_only_severities_pass(self):
        data = report([
            finding("MEDIUM"),
            finding("LOW"),
            finding("UNKNOWN"),
        ])
        counts, blocking = self.evaluate(data)
        self.assertEqual(sum(counts.values()), 3)
        self.assertEqual(blocking, [])

    def test_high_vulnerability_blocks(self):
        _, blocking = self.evaluate(report([finding("HIGH")]))
        self.assertEqual(len(blocking), 1)

    def test_critical_vulnerability_blocks(self):
        _, blocking = self.evaluate(report([finding("CRITICAL")]))
        self.assertEqual(len(blocking), 1)

    def test_unfixed_high_vulnerability_blocks(self):
        _, blocking = self.evaluate(report([finding("HIGH", "")]))
        self.assertEqual(len(blocking), 1)
        self.assertEqual(blocking[0]["fixed"], "not available")

    def test_multiple_targets_are_evaluated(self):
        data = report([finding("LOW")])
        data["Results"].append({
            "Target": "application-dependencies",
            "Class": "lang-pkgs",
            "Vulnerabilities": [finding("HIGH")],
        })
        counts, blocking = self.evaluate(data)
        self.assertEqual(sum(counts.values()), 2)
        self.assertEqual(len(blocking), 1)

    def test_image_identity_mismatch_rejected(self):
        data = report([])
        data["Metadata"]["ImageID"] = "sha256:" + "b" * 64
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def test_empty_results_rejected(self):
        data = report([])
        data["Results"] = []
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def test_missing_results_rejected(self):
        data = report([])
        del data["Results"]
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def test_invalid_severity_rejected(self):
        with self.assertRaises(ValueError):
            self.evaluate(report([finding("INVALID")]))

    def test_invalid_vulnerability_list_rejected(self):
        with self.assertRaises(ValueError):
            self.evaluate(report("invalid"))

    def test_invalid_schema_rejected(self):
        data = report([])
        data["SchemaVersion"] = 999
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def test_invalid_artifact_type_rejected(self):
        data = report([])
        data["ArtifactType"] = "filesystem"
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def test_missing_target_rejected(self):
        data = report([])
        del data["Results"][0]["Target"]
        with self.assertRaises(ValueError):
            self.evaluate(data)

    def run_gate(self, content):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "report.json"
            path.write_text(content, encoding="utf-8")

            return subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--report", str(path),
                    "--expected-image-id", IMAGE_ID,
                ],
                capture_output=True,
                text=True,
            )

    def test_cli_success_exit_code(self):
        result = self.run_gate(json.dumps(report([])))
        self.assertEqual(result.returncode, 0)
        self.assertIn("PASS:", result.stdout)

    def test_cli_policy_failure_exit_code(self):
        result = self.run_gate(
            json.dumps(report([finding("HIGH")]))
        )
        self.assertEqual(result.returncode, 1)
        self.assertIn("FAIL:", result.stdout)

    def test_cli_invalid_json_exit_code(self):
        result = self.run_gate("invalid-json")
        self.assertEqual(result.returncode, 2)

    def test_cli_missing_report_exit_code(self):
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--report", str(Path(directory) / "missing.json"),
                    "--expected-image-id", IMAGE_ID,
                ],
                capture_output=True,
                text=True,
            )
        self.assertEqual(result.returncode, 2)


if __name__ == "__main__":
    unittest.main()
