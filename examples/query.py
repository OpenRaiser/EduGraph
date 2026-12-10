#!/usr/bin/env python3
"""Standard-library Python recipe for querying a verified EduGraph release tarball.

Zero external packages and no website build required:
    python3 examples/query.py data/edugraph-v0.34.0.tar.gz
"""
import hashlib
import json
import pathlib
import sys
import tarfile
from typing import Optional

DEFAULT_KEY = "mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"


def verify_sha256(archive_path: pathlib.Path, expected_sha: Optional[str] = None, skip_verify: bool = False) -> str:
    sha_file = pathlib.Path(f"{archive_path}.sha256")
    digest = hashlib.sha256(archive_path.read_bytes()).hexdigest()
    if skip_verify:
        return digest
    if expected_sha:
        expected = expected_sha.strip()
    elif sha_file.exists():
        expected = sha_file.read_text(encoding="utf-8").strip().split()[0]
    else:
        raise SystemExit(
            f"Checksum file not found: {sha_file}. Provide <archive>.sha256, --expected-sha256, or --skip-verify."
        )
    if digest != expected:
        raise SystemExit(f"SHA-256 mismatch: expected {expected}, got {digest}")
    return digest


def query_tarball(archive_path: pathlib.Path, concept_key: str, expected_sha: Optional[str] = None, skip_verify: bool = False) -> dict:
    digest = verify_sha256(archive_path, expected_sha=expected_sha, skip_verify=skip_verify)
    with tarfile.open(archive_path, "r:gz") as tar:
        manifest_member = next(m for m in tar.getmembers() if m.name.endswith("/manifest.json"))
        prefix = manifest_member.name.split("/")[0]
        manifest = json.load(tar.extractfile(manifest_member))

        def iter_jsonl(member_name: str):
            f = tar.extractfile(member_name)
            if f is None:
                return
            for line in f:
                if line.strip():
                    yield json.loads(line)

        standards = [
            {"id": row["from"], "review_status": row["review_status"], "method": row.get("method")}
            for row in iter_jsonl(f"{prefix}/standards-alignment/covers.jsonl")
            if row["to"] == concept_key
        ]
        # Load cross-stage prerequisites from every knowledge-points edges.jsonl file.
        prerequisites = []
        successors = []
        for member in tar.getmembers():
            if member.name.startswith(f"{prefix}/knowledge-points/") and member.name.endswith("/edges.jsonl"):
                for edge in iter_jsonl(member.name):
                    if edge.get("type") != "PREREQUISITE":
                        continue
                    if edge["to"] == concept_key:
                        prerequisites.append({"key": edge["from"], "review_status": edge.get("review_status")})
                    elif edge["from"] == concept_key:
                        successors.append({"key": edge["to"], "review_status": edge.get("review_status")})

        return {
            "version": manifest["graph_version"],
            "archive_sha256": digest,
            "concept_key": concept_key,
            "standards": standards,
            "prerequisites": prerequisites,
            "successors_count": len(successors),
        }


def main() -> None:
    args = sys.argv[1:]
    skip_verify = False
    expected_sha = None
    positional = []
    i = 0
    while i < len(args):
        if args[i] == "--skip-verify":
            skip_verify = True
            i += 1
        elif args[i] == "--expected-sha256":
            if i + 1 >= len(args):
                raise SystemExit("--expected-sha256 requires a SHA-256 hex value.")
            expected_sha = args[i + 1]
            i += 2
        else:
            positional.append(args[i])
            i += 1
    archive = pathlib.Path(positional[0] if len(positional) > 0 else "data/edugraph-v0.34.0.tar.gz")
    concept_key = positional[1] if len(positional) > 1 else DEFAULT_KEY
    print(json.dumps(query_tarball(archive, concept_key, expected_sha=expected_sha, skip_verify=skip_verify), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
