"""세이브 → live-layout-h0.json / live-layout-h1.json (layout-map.html 과 같은 폴더)"""
import json
from pathlib import Path

BUILDING_BY_INDEX = {
    0: ("farm4", "4×4 밭", 4, 4),
    1: ("harvest", "수확봇", 2, 1),
    2: ("water", "급수봇", 1, 2),
    3: ("storage", "저장유닛", 2, 2),
    4: ("well", "우물", 2, 2),
    5: ("bio", "바이오연료봇", 2, 1),
    6: ("converter", "전환기", 3, 3),
    7: ("bench", "벤치", 2, 1),
    8: ("farm2", "2×2 밭", 2, 2),
    9: ("pot", "화분", 1, 1),
    10: ("farm3", "3×3 밭", 3, 3),
    11: ("eco", "에코 작업장", 6, 4),
    12: ("slate", "슬레이트 헛간", 6, 4),
    13: ("haiku", "하이쿠 집", 4, 4),
    14: ("sonnet", "소넷 상점", 4, 4),
    15: ("reaper", "리퍼 초소", 4, 4),
    16: ("finion", "피니언 집", 4, 4),
    17: ("porvik", "포르빅 집", 4, 4),
    18: ("splunk", "스플렁크 집", 4, 4),
}

RUSTY_W, RUSTY_H = 6, 8  # 가로×세로
SAVE_DIR = Path(r"C:\Users\User\AppData\LocalLow\MisterMorrisGames\Rusty's Retirement")
OUT_DIR = Path(__file__).resolve().parent


def load_tiles(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    grid = data["griddata"]["value"]
    tiles = {}
    for col in grid:
        for t in col:
            c = t["coordinates"]
            tiles[(c["x"], c["y"])] = t
    return data, tiles


def detect_house(tiles, x_min, x_max):
    best = None
    best_score = 1e18
    for x in range(x_min, x_max + 1):
        for y in range(0, 8 - RUSTY_H + 1):
            overlap_build = 0
            ok = True
            for dy in range(RUSTY_H):
                for dx in range(RUSTY_W):
                    t = tiles.get((x + dx, y + dy))
                    if not t or not t.get("unlocked") or not t.get("occupied"):
                        ok = False
                        break
                    if t.get("buildInfo"):
                        overlap_build += 1
                if not ok:
                    break
            if not ok:
                continue
            cx = (x_min + x_max) / 2
            score = abs((x + RUSTY_W / 2) - cx) + abs(y - 1) * 3 + overlap_build * 5
            if score < best_score:
                best_score = score
                best = (x, y, overlap_build)
    return best


def export(save_name: str):
    path = SAVE_DIR / save_name
    data, tiles = load_tiles(path)
    unlocked = [(x, y) for (x, y), t in tiles.items() if t.get("unlocked")]
    xs = [p[0] for p in unlocked]
    ys = [p[1] for p in unlocked]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)
    house_info = detect_house(tiles, x_min, x_max)
    hx, hy = (house_info[0], house_info[1]) if house_info else (65, 1)
    placements = [{
        "key": "rusty", "label": "러스티 집", "w": RUSTY_W, "h": RUSTY_H, "x": hx, "y": hy,
    }]
    for (x, y), t in tiles.items():
        if not t.get("buildInfo"):
            continue
        for b in t["buildInfo"]:
            if not b.get("buildingAnchoredHere", 0):
                continue
            idx = b["buildingSOIndex"]
            meta = BUILDING_BY_INDEX.get(idx, (f"b{idx}", f"#{idx}", 1, 1))
            placements.append({
                "key": meta[0], "label": meta[1], "w": meta[2], "h": meta[3],
                "x": x, "y": y, "idx": idx,
            })
    return {
        "save": save_name,
        "spareParts": data.get("spareParts", {}).get("value"),
        "biofuel": data.get("biofuel", {}).get("value"),
        "xMin": x_min, "xMax": x_max, "yMin": y_min, "yMax": y_max,
        "rusty": {"x": hx, "y": hy, "w": RUSTY_W, "h": RUSTY_H},
        "placements": placements,
    }


if __name__ == "__main__":
    for name in ["H1-2026-5-25-23-34-18.txt", "H0-2026-5-15-13-14-52.txt"]:
        result = export(name)
        slug = "h1" if name.startswith("H1") else "h0"
        out = OUT_DIR / f"live-layout-{slug}.json"
        out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {out.name}: {len(result['placements'])} placements, house@({result['rusty']['x']},{result['rusty']['y']})")
