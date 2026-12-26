#!/usr/bin/env python3
"""
CLI Entrypoint for NestJS -> Python AI Maintenance Recommendation Engine.
Reads JSON fleet payload from stdin and writes JSON predictions to stdout.
"""

from __future__ import annotations
import json
import sys
import os

# Ensure sibling modules are importable regardless of cwd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from predictive_engine import run_fleet_analysis


def main() -> int:
    # Force UTF-8 on Windows stdio
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    raw_input = sys.stdin.read()
    if not raw_input.strip():
        print(json.dumps({"error": "Empty stdin payload"}))
        return 1

    try:
        payload = json.loads(raw_input)
    except json.JSONDecodeError as exc:
        print(json.dumps({"error": f"Invalid JSON input: {exc}"}))
        return 1

    try:
        output = run_fleet_analysis(payload)
        print(json.dumps(output, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"error": f"AI engine failure: {exc}"}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
