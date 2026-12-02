---
title: pytest project
summary: For testing snippets: a small `myapp` package plus a tests folder.
---
# pytest project

For testing snippets: a small `myapp` package plus a tests folder.

**Needs:** Python 3.11+.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

1. Paste the code under test into `myapp/utils.py`. It already contains `parse_resource_id` and `get_region`, which the Testing snippet tests.
2. Paste the tests into `tests/test_utils.py`. They import from `myapp.utils`, matching the snippets.
3. Run the tests:

```bash
pytest -q
```

`pytest-asyncio` is installed and `asyncio_mode = auto` is set, so `async def test_...` works without decorators.
