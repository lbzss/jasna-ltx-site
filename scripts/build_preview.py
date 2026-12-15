"""Generate lightweight startup data after syncing the catalogue."""
import hashlib
import json
from pathlib import Path

data = Path(__file__).resolve().parents[1] / "data"
raw = (data / "movies.json").read_bytes()
items = json.loads(raw)["items"]
version = hashlib.sha256(raw).hexdigest()
preview = []
for item in sorted(items, key=lambda x: x.get("added_at") or 0, reverse=True)[:60]:
    preview.append({key: item.get(key) for key in ("code", "title_zh", "title", "cover")})
for name, payload in (
    ("first-page", preview),
    ("version", {"version": version, "count": len(items)}),
):
    (data / f"{name}.json").write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
