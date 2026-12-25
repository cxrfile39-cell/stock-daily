"""檢查所有參考來源的網址。404 或 410 視為失效。"""
import re
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).parent))
from analyze import SRC
from events import EVENTS

urls = {e["url"] for e in EVENTS} | {s["url"] for s in SRC.values()}
for n in ("plan.js", "swat.js", "guide.js"):
    urls |= set(re.findall(r'"(https://[^"]+)"', (Path(__file__).parent.parent / "site" / n).read_text("utf-8")))
bad = 0
for u in sorted(urls):
    try:
        c = requests.get(u, timeout=40, stream=True, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36"}).status_code
    except requests.RequestException as e:
        c = type(e).__name__
    print("LINK", c, u)
    bad += c in (404, 410)
sys.exit(f"{bad} 個來源網址失效" if bad else 0)
