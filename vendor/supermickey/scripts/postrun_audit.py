#!/usr/bin/env python3
"""Verify the recorded shot and prompt against the same inspector used during production."""
import json
from pathlib import Path
import subprocess
import sys


def audit_file(source):
    command = Path(__file__).with_name('skill-lifecycle-report.js')
    process = subprocess.run(['node', str(command), '--result', str(source)],
                             capture_output=True, check=True, timeout=60, text=True)
    return json.loads(process.stdout.strip().splitlines()[-1])


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 scripts/postrun_audit.py <run_result.json>')
    try:
        report = audit_file(sys.argv[1])
    except (OSError, subprocess.SubprocessError, ValueError, IndexError) as exc:
        sys.exit('无法核验导演动作记录 ' + type(exc).__name__)
    for issue in report['issues']:
        print(issue)
    if not report['valid']:
        sys.exit(2)
    print(f"已核对 {len(report['rows'])} 镜，{report['applied']} 镜保留导演动作，成片视觉表现待验。")
