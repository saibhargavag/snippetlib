---
title: Python script (3.11+)
summary: Runs plain Python, automation and DevOps scripting snippets.
---
# Python script (3.11+)

Runs plain Python, automation and DevOps scripting snippets.

**Needs:** Python 3.11 or newer.

1. Create a virtual environment and install the common packages:

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

2. Paste the snippet between the markers in `main.py`.
3. If the snippet's **Before you run** note lists more packages, `pip install` them too.
4. Run it:

```bash
python main.py            # CLI snippets: python main.py --help
```

If the snippet only defines functions or classes, call them at the bottom of `main.py` to see them work.
