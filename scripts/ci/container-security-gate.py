#!/usr/bin/env python3

"""Evaluate a Trivy container vulnerability report."""

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path


SEVERITIES = ("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN")
BLOCKING_SEVERITIES = {"CRITICAL", "HIGH"}

EXIT_SUCCESS = 0
EXIT_POLICY_FAILURE = 1
EXIT_INVALID_REPORT = 2


def evaluate_report(report, expected_image_id):
    """Validate report structure and evaluate vulnerability policy."""

    if not isinstance(report, dict):
        raise ValueError("Report must be a JSON object")

    if report.get("SchemaVersion") != 2:
        raise ValueError("Unsupported or missing report schema version")

    if report.get("ArtifactType") != "container_image":
        raise ValueError("Report is not a container image scan")

    metadata = report.get("Metadata")

    if not isinstance(metadata, dict):
        raise ValueError("Missing image metadata")

    if not re.fullmatch(r"sha256:[0-9a-f]{64}", expected_image_id):
        raise ValueError("Invalid expected image ID")

    if metadata.get("ImageID") != expected_image_id:
        raise ValueError("Scanned image ID does not match expected image")

    results = report.get("Results")

    if not isinstance(results, list) or not results:
        raise ValueError("Missing or empty scan results")

    counts = Counter()
    blocking = []

    for result in results:
        if not isinstance(result, dict):
            raise ValueError("Invalid scan result")

        target = result.get("Target")

        if not isinstance(target, str) or not target.strip():
            raise ValueError("Missing scan target")

        if result.get("Class") not in {
            "os-pkgs", "lang-pkgs"
        }:
            raise ValueError("Unexpected vulnerability result class")

        findings = result.get("Vulnerabilities")

        if findings is None:
            findings = []

        if not isinstance(findings, list):
            raise ValueError("Invalid vulnerability list")

        for finding in findings:
            if not isinstance(finding, dict):
                raise ValueError("Invalid vulnerability entry")

            severity = finding.get("Severity")
            vulnerability_id = finding.get("VulnerabilityID")
            package = finding.get("PkgName")

            if severity not in SEVERITIES:
                raise ValueError("Missing or invalid vulnerability severity")

            if not isinstance(vulnerability_id, str) or not vulnerability_id:
                raise ValueError("Missing vulnerability ID")

            if not isinstance(package, str) or not package:
                raise ValueError("Missing vulnerable package name")

            counts[severity] += 1

            if severity in BLOCKING_SEVERITIES:
                blocking.append({
                    "severity": severity,
                    "id": vulnerability_id,
                    "package": package,
                    "installed": finding.get("InstalledVersion") or "unknown",
                    "fixed": finding.get("FixedVersion") or "not available",
                })

    return counts, blocking


def main():
    parser = argparse.ArgumentParser(
        description="Enforce container vulnerability security policy"
    )

    parser.add_argument("--report", required=True, type=Path)
    parser.add_argument("--expected-image-id", required=True)

    args = parser.parse_args()

    try:
        report = json.loads(args.report.read_text(encoding="utf-8"))

        counts, blocking = evaluate_report(
            report, args.expected_image_id
        )

    except (OSError, ValueError, TypeError) as error:
        print(f"ERROR: Invalid security report: {error}", file=sys.stderr)
        return EXIT_INVALID_REPORT

    print("===== CONTAINER SECURITY POLICY =====")
    print(f"Image ID: {args.expected_image_id}")
    print("Blocking severities: CRITICAL, HIGH")
    print("Unfixed vulnerabilities: included")
    print()

    for severity in SEVERITIES:
        print(f"{severity:<10} {counts[severity]:>5}")

    print(f"{'TOTAL':<10} {sum(counts.values()):>5}")
    print(f"{'BLOCKING':<10} {len(blocking):>5}")

    if blocking:
        print("\n===== BLOCKING VULNERABILITIES =====")

        for finding in blocking:
            print(
                f"{finding['severity']} "
                f"{finding['id']} "
                f"package={finding['package']} "
                f"installed={finding['installed']} "
                f"fixed={finding['fixed']}"
            )

        print("\nFAIL: Container security policy violated")
        return EXIT_POLICY_FAILURE

    print("\nPASS: Container security policy satisfied")
    return EXIT_SUCCESS


if __name__ == "__main__":
    sys.exit(main())
