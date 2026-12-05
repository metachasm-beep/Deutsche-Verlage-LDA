"""
Unified PhD-Readiness Verification Gate (`F:/SDD/Pocock` Deterministic Feedback Loop).

One command that verifies whether the entire backend + frontend + empirical artifacts
pass dissertation-grade scientific integrity, architectural seam tests, strict TypeScript
typechecking, zero-error ESLint, and production Vite bundling:

    python -u scripts/verify_phd_readiness.py
"""
from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIR = REPO_ROOT / "frontend"
IS_WIN = os.name == "nt"
NPM_CMD = "npm.cmd" if IS_WIN else "npm"


def run_step(label: str, cmd: list[str], cwd: Path, env: dict[str, str] | None = None) -> None:
    print(f"\n=== [{label}] ===")
    print(f"$ {' '.join(cmd)}  (cwd={cwd})")
    t0 = time.perf_counter()
    proc = subprocess.run(cmd, cwd=str(cwd), env=env)
    elapsed = time.perf_counter() - t0
    if proc.returncode != 0:
        print(f"[FAIL] {label} exited with code {proc.returncode} after {elapsed:.2f}s")
        sys.exit(proc.returncode)
    print(f"[OK]   {label} passed in {elapsed:.2f}s")


def main() -> None:
    t_start = time.perf_counter()
    py_env = dict(os.environ)
    py_env["PYTHONPATH"] = str(REPO_ROOT)

    # 1. Backend Deepened Architecture Boundary Suite
    run_step(
        "Backend Architecture Boundary Suite",
        [sys.executable, "-u", "tests/test_deepened_architecture.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 2. PhD Scientific Integrity & End-to-End Behavioral Suite
    run_step(
        "PhD Scientific Integrity Suite",
        [sys.executable, "-u", "tests/test_phd_scientific_integrity.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 3. Frontend Strict TypeScript Check (`tsc -b`)
    run_step(
        "Frontend Typecheck (tsc -b)",
        [NPM_CMD, "run", "typecheck"],
        cwd=FRONTEND_DIR,
    )

    # 4. Frontend ESLint Gate (0 errors required)
    run_step(
        "Frontend ESLint (0 errors)",
        [NPM_CMD, "run", "lint"],
        cwd=FRONTEND_DIR,
    )

    # 5. Frontend Production Build (`vite build`)
    run_step(
        "Frontend Production Build",
        [NPM_CMD, "run", "build"],
        cwd=FRONTEND_DIR,
    )

    # 6. Clean Runtime State Guard
    leaked_boost = REPO_ROOT / "app" / "custom_boost_words.json"
    if leaked_boost.exists():
        print(f"[FAIL] Unexpected runtime artifact present: {leaked_boost}")
        sys.exit(1)

    total_elapsed = time.perf_counter() - t_start
    print(
        f"\n====================================================================\n"
        f"PHD READINESS GATE: ALL 6 CHECKS PASSED IN {total_elapsed:.2f}s\n"
        f"===================================================================="
    )


if __name__ == "__main__":
    main()
