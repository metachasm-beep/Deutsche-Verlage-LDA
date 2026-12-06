"""
Unified PhD-Readiness Verification Gate (Pocock + Obra Superpowers Verification-Before-Completion).

One command that verifies whether the entire backend, E2E HTTP/ASGI seams, defense-in-depth
input validation, cross-artifact consistency, documentation links, strict TypeScript typechecking,
zero-warning ESLint, academic LaTeX/BibTeX unit tests, production Vite bundling, and clean runtime
state all pass with exit code 0:

    python -u scripts/verify_phd_readiness.py
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIR = REPO_ROOT / "frontend"
IS_WIN = os.name == "nt"
NPM_CMD = "npm.cmd" if IS_WIN else "npm"
NPX_CMD = "npx.cmd" if IS_WIN else "npx"
NODE_CMD = "node.exe" if IS_WIN else "node"

TRACKED_DOC_FILES = (
    "README.md",
    "RESULTS_STUDY_AND_ANALYSIS_GUIDE.md",
    "docs/token-optimization-guide.md",
    "docs/adr/0001-four-pathway-dnb-streaming-lda.md",
    "docs/adr/0002-three-way-publisher-scope-and-eight-field-ipw.md",
    "docs/adr/0003-symmetric-60-boost-signifiers-and-empirical-only-projection.md",
)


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


def verify_markdown_relative_links() -> None:
    print("\n=== [Documentation Relative Link Integrity Audit] ===")
    t0 = time.perf_counter()
    link_re = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
    broken: list[str] = []
    checked = 0
    for rel_doc in TRACKED_DOC_FILES:
        doc_path = REPO_ROOT / rel_doc
        if not doc_path.exists():
            broken.append(f"Missing tracked doc: {rel_doc}")
            continue
        text = doc_path.read_text(encoding="utf-8")
        for match in link_re.finditer(text):
            target = match.group(1).strip()
            if (
                not target
                or target.startswith("#")
                or target.startswith("http://")
                or target.startswith("https://")
                or target.startswith("mailto:")
                or target.startswith("file://")
            ):
                continue
            path_part = target.split("#", 1)[0].split("?", 1)[0]
            if not path_part:
                continue
            checked += 1
            resolved = (doc_path.parent / path_part).resolve()
            if not resolved.exists():
                broken.append(f"{rel_doc} -> {target} (resolved {resolved} does not exist)")
    elapsed = time.perf_counter() - t0
    if broken:
        print("[FAIL] Broken documentation relative links detected:")
        for b in broken:
            print(f"  - {b}")
        sys.exit(1)
    print(f"[OK]   Documentation Relative Link Integrity Audit ({checked} links verified) passed in {elapsed:.2f}s")


def verify_clean_runtime_state() -> None:
    print("\n=== [Clean Runtime State Guard] ===")
    for leaked_name in ("custom_boost_words.json", "custom_seed_lexicons.json"):
        p = REPO_ROOT / "app" / leaked_name
        if p.exists():
            print(f"[FAIL] Unexpected runtime artifact present: {p}")
            sys.exit(1)
    labels_path = REPO_ROOT / "app" / "custom_topic_labels.json"
    if labels_path.exists():
        raw = labels_path.read_text(encoding="utf-8").strip()
        try:
            parsed = json.loads(raw) if raw else {}
        except json.JSONDecodeError as exc:
            print(f"[FAIL] Corrupt custom_topic_labels.json: {exc}")
            sys.exit(1)
        if parsed != {}:
            print(f"[FAIL] Non-empty custom_topic_labels.json left behind after tests: {parsed}")
            sys.exit(1)
    print("[OK]   Clean Runtime State Guard passed (zero leaked runtime mutations)")


def main() -> None:
    t_start = time.perf_counter()
    py_env = dict(os.environ)
    py_env["PYTHONPATH"] = str(REPO_ROOT)

    # 1. Backend Deepened Architecture Boundary Suite
    run_step(
        "1/9 Backend Architecture Boundary Suite",
        [sys.executable, "-u", "tests/test_deepened_architecture.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 2. PhD Scientific Integrity & Full 4,196-Slice Cache Suite
    run_step(
        "2/9 PhD Scientific Integrity Suite",
        [sys.executable, "-u", "tests/test_phd_scientific_integrity.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 3. Defense-in-Depth API Validation & Artifact Integrity Suite
    run_step(
        "3/9 Defense-in-Depth API & Artifact Integrity Suite",
        [sys.executable, "-u", "tests/test_api_validation_and_edges.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 4. End-to-End Pipeline & HTTP/ASGI Seam Suite
    run_step(
        "4/9 End-to-End Pipeline & HTTP Seam Suite",
        [sys.executable, "-u", "tests/test_e2e_system.py"],
        cwd=REPO_ROOT,
        env=py_env,
    )

    # 5. Documentation Relative Link Integrity Audit
    verify_markdown_relative_links()

    # 6. Frontend Strict TypeScript Check (`tsc -b`)
    run_step(
        "6/9 Frontend Typecheck (tsc -b)",
        [NPM_CMD, "run", "typecheck"],
        cwd=FRONTEND_DIR,
    )

    # 7. Frontend Zero-Warning ESLint Gate (`eslint . --max-warnings=0`)
    run_step(
        "7/9 Frontend ESLint (0 errors, 0 warnings)",
        [NPX_CMD, "eslint", ".", "--max-warnings=0"],
        cwd=FRONTEND_DIR,
    )

    # 8. Frontend Academic LaTeX/BibTeX Unit Tests (Node 22 native strip-types runner)
    run_step(
        "8/9 Frontend Academic Export Unit Tests",
        [NODE_CMD, "--experimental-strip-types", "--test", "src/utils/academicExport.test.ts"],
        cwd=FRONTEND_DIR,
    )

    # 9. Frontend Production Build (`vite build`)
    run_step(
        "9/9 Frontend Production Build",
        [NPM_CMD, "run", "build"],
        cwd=FRONTEND_DIR,
    )

    # Final Clean Runtime State Guard
    verify_clean_runtime_state()

    total_elapsed = time.perf_counter() - t_start
    print(
        f"\n====================================================================\n"
        f"PHD READINESS GATE: ALL 9 CHECKS + RUNTIME GUARD PASSED IN {total_elapsed:.2f}s\n"
        f"===================================================================="
    )


if __name__ == "__main__":
    main()
