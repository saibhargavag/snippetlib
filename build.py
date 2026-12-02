#!/usr/bin/env python3
"""
Build script for the Snippet Library.

Reads every content/*.md file and writes content/data.js, which the website
loads. Pure standard library: no installs needed.

    python3 build.py

Markdown format (see README.md for the full guide):

    ---
    id: csharp
    title: C# Language
    subtitle: Fundamentals to advanced
    icon: C#
    color: #8b5cf6
    order: 1
    ---
    Optional topic intro (markdown).

    # Section name              <- groups entries in the sidebar
    ## Entry title              <- one snippet / concept
    @level beginner             <- beginner | intermediate | advanced
    @tags types, nullable       <- comma separated, used by search
    Concept explanation in markdown, then code fences.
    Consecutive code fences are shown as tabs. Add a label after the
    language:  ```csharp Program.cs
    Use ```mermaid for diagrams.

Starter templates live in templates/<kit>/ (README.md front matter: title,
summary; body: run steps). A topic picks a default kit with `template: <kit>`
in its front matter; a section overrides it with a line `@template a, b`
(or `@template none`) right under its `# Section` heading. Each kit is also
zipped to templates/<kit>.zip for download.
"""
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONTENT = ROOT / "content"
OUT = CONTENT / "data.js"
TEMPLATES = ROOT / "templates"
EXT_LANG = {".py": "python", ".cs": "csharp", ".csproj": "xml", ".json": "json", ".yaml": "yaml", ".yml": "yaml",
            ".tf": "hcl", ".ps1": "powershell", ".sh": "bash", ".md": "markdown", ".tpl": "yaml", ".ini": "ini",
            ".txt": "text", ".jsonl": "jsonl", ".example": "ini", ".xml": "xml"}


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "item"


def parse_file(path: Path) -> dict:
    lines = path.read_text(encoding="utf-8").splitlines()
    meta = {}
    i = 0
    if lines and lines[0].strip() == "---":
        i = 1
        while i < len(lines) and lines[i].strip() != "---":
            if ":" in lines[i]:
                k, v = lines[i].split(":", 1)
                meta[k.strip()] = v.strip()
            i += 1
        i += 1

    topic = {
        "id": meta.get("id", slugify(path.stem)),
        "title": meta.get("title", path.stem),
        "subtitle": meta.get("subtitle", ""),
        "icon": meta.get("icon", ""),
        "color": meta.get("color", "#6366f1"),
        "order": float(meta.get("order", "99")),
        "intro": "",
        "template": meta.get("template", ""),
        "sections": [],
    }

    intro, section, entry = [], None, None
    in_fence = False
    used_ids = set()

    def flush_entry():
        nonlocal entry
        if entry is not None:
            entry["body"] = "\n".join(entry.pop("_lines")).strip()
            section["entries"].append(entry)
            entry = None

    for raw in lines[i:]:
        stripped = raw.strip()
        is_fence = stripped.startswith("```")
        if is_fence:
            in_fence = not in_fence
        if not in_fence and not is_fence:
            if raw.startswith("# "):
                flush_entry()
                section = {"title": raw[2:].strip(), "entries": [], "template": None}
                topic["sections"].append(section)
                continue
            if section is not None and entry is None and stripped.startswith("@template"):
                section["template"] = stripped[len("@template"):].strip()
                continue
            if raw.startswith("## "):
                flush_entry()
                if section is None:
                    section = {"title": "General", "entries": []}
                    topic["sections"].append(section)
                title = raw[3:].strip()
                eid = slugify(title)
                n = 2
                while eid in used_ids:
                    eid = f"{slugify(title)}-{n}"
                    n += 1
                used_ids.add(eid)
                entry = {"id": eid, "title": title, "level": "", "tags": [], "_lines": [], "_meta": True}
                continue
            if entry is not None and entry.get("_meta") and stripped.startswith("@"):
                key, _, val = stripped[1:].partition(" ")
                if key == "level":
                    entry["level"] = val.strip().lower()
                elif key == "tags":
                    entry["tags"] = [t.strip() for t in val.split(",") if t.strip()]
                elif key == "id":
                    entry["id"] = slugify(val)
                continue
        if entry is not None:
            if stripped:
                entry["_meta"] = False
            entry["_lines"].append(raw)
        elif section is None:
            intro.append(raw)

    flush_entry()
    for s in topic["sections"]:
        for e in s["entries"]:
            e.pop("_meta", None)
        spec = s.pop("template", None)
        spec = topic["template"] if spec is None else spec
        s["templates"] = [k.strip() for k in (spec or "").split(",") if k.strip() and k.strip() != "none"]
    topic.pop("template", None)
    topic["intro"] = "\n".join(intro).strip()
    return topic


def load_templates() -> dict:
    kits = {}
    if not TEMPLATES.is_dir():
        return kits
    for d in sorted(p for p in TEMPLATES.iterdir() if p.is_dir()):
        readme = (d / "README.md").read_text(encoding="utf-8") if (d / "README.md").exists() else ""
        meta, body = {}, readme
        if readme.startswith("---"):
            head, _, body = readme[3:].partition("\n---\n")
            for line in head.splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip()] = v.strip()
        lines = body.strip().splitlines()
        if lines and lines[0].startswith("# "):          # drop the README's own title + summary lines
            lines = lines[1:]
            while lines and (not lines[0].strip() or lines[0].strip() == meta.get("summary", "")):
                lines = lines[1:]
        files = []
        primary = ["main.py", "Program.cs", "main.tf", "azuredeploy.json", "azure-pipelines.yml", "snippet.yaml", "Run-Snippet.ps1",
                   "Run.ps1", "Dockerfile", "values.yaml", "Tests.cs", "tests/test_utils.py", "myapp/utils.py", "function_app.py",
                   ".github/copilot-instructions.md", "python/main.py", "dotnet/Program.cs", "helpers.py", "ado.py"]
        def order(f):
            rel = f.relative_to(d).as_posix()
            hit = [i for i, n in enumerate(primary) if rel == n]
            return (0, hit[0], rel) if hit else (1 if f.suffix not in (".jsonl", ".zip") else 2, 0, rel)
        for f in sorted((p for p in d.rglob("*") if p.is_file()), key=order):
            rel = f.relative_to(d).as_posix()
            if rel == "README.md" or "__pycache__" in rel or rel.startswith(".venv"):
                continue
            name = f.name
            lang = "docker" if name == "Dockerfile" else EXT_LANG.get(f.suffix, "text")
            if name.endswith(".env.example") or name == ".env.example":
                lang = "ini"
            files.append({"path": rel, "lang": lang, "content": f.read_text(encoding="utf-8")})
        req = []
        for f in files:
            if f["path"].endswith("requirements.txt"):
                req += [re.split(r"[<>=\[ ]", l.strip())[0].lower() for l in f["content"].splitlines() if l.strip() and not l.startswith("#")]
        kits[d.name] = {"title": meta.get("title", d.name), "summary": meta.get("summary", ""),
                        "run": "\n".join(lines).strip(), "files": files, "requirements": sorted(set(req))}
        with zipfile.ZipFile(TEMPLATES / f"{d.name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
            for f in files:
                z.writestr(f"{d.name}/{f['path']}", f["content"])
            z.writestr(f"{d.name}/README.md", readme)
    return kits


def main() -> int:
    files = sorted(p for p in CONTENT.glob("*.md"))
    topics = [parse_file(p) for p in files]
    topics.sort(key=lambda t: (t["order"], t["title"]))
    count = sum(len(s["entries"]) for t in topics for s in t["sections"])
    kits = load_templates()
    missing = sorted({k for t in topics for s in t["sections"] for k in s["templates"] if k not in kits})
    for k in missing:
        print(f"  UNKNOWN TEMPLATE: {k}")
    payload = json.dumps({"topics": topics, "templates": kits}, ensure_ascii=False, indent=1)
    OUT.write_text(
        "// Generated by build.py from content/*.md. Do not edit by hand.\n"
        f"window.SNIPPET_DATA = {payload};\n",
        encoding="utf-8",
    )
    print(f"Built {OUT.relative_to(ROOT)}: {len(topics)} topics, {count} entries, {len(kits)} starter templates")
    return check_links(topics, payload) or (1 if missing else 0)


def check_links(topics, payload: str) -> int:
    """Every in-site link like (#/t/topic) or (#/t/topic/entry) must point at something that exists."""
    known = {t["id"] for t in topics}
    known |= {f'{t["id"]}/{e["id"]}' for t in topics for s in t["sections"] for e in s["entries"]}
    links = re.findall(r"\(#/t/([^)\s]+)\)", payload)
    broken = sorted({l for l in links if l not in known})
    for l in broken:
        print(f"  BROKEN LINK: #/t/{l}")
    print(f"Checked {len(links)} in-site links: {len(broken)} broken")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
