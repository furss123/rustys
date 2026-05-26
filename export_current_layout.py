# -*- coding: utf-8 -*-
"""H1 세이브 + 스크린샷 교차검증 → current-layout-data.js"""
import json
from datetime import datetime
from pathlib import Path

SAVE_DIR = Path(r"C:\Users\User\AppData\LocalLow\MisterMorrisGames\Rusty's Retirement")
OUT_DIR = Path(__file__).resolve().parent

def _latest_h1_save() -> str:
    saves = sorted(SAVE_DIR.glob("H1*.txt"), key=lambda p: p.stat().st_mtime, reverse=True)
    return saves[0].name if saves else "H1-2026-5-25-23-34-18.txt"

BUILDING_BY_INDEX = {
    0: ("farm4", "4×4 밭", 4, 4),
    1: ("harvest", "수확봇", 2, 1),
    2: ("water", "급수봇", 1, 2),
    3: ("storage", "저장유닛", 2, 2),
    4: ("well", "우물", 2, 2),
    5: ("bio", "바이오연료봇", 2, 1),
    6: ("converter", "전환기", 3, 3),
}

RUSTY = ("rusty", "러스티 집", 6, 8)  # 가로×세로 (w×h)
# 집 타일(H) 중 화면과 맞는 고정 오브젝트(세이브에 buildInfo 없음)
VISUAL_ON_H = [
    ("converter", "전환기(고정)", 59, 2, 3, 3),
    ("well", "우물(고정)", 65, 6, 2, 2),
]


def load(save_name: str | None = None):
    save_name = save_name or _latest_h1_save()
    data = json.loads((SAVE_DIR / save_name).read_text(encoding="utf-8"))
    tiles = {}
    for col in data["griddata"]["value"]:
        for t in col:
            c = t["coordinates"]
            tiles[(c["x"], c["y"])] = t
    return save_name, data, tiles


def detect_rusty(tiles, x_min, x_max):
    """6×8 집 앵커 — H1은 y0~y7 전체 높이."""
    W, H = 6, 8
    best = None
    best_s = 1e18
    for x in range(x_min, x_max + 1):
        for y in range(0, 8 - H + 1):
            occ = holes = builds = 0
            ok = True
            for dy in range(H):
                for dx in range(W):
                    t = tiles.get((x + dx, y + dy))
                    if not t or not t.get("unlocked"):
                        ok = False
                        break
                    if t.get("buildInfo"):
                        builds += 1
                    if t.get("occupied"):
                        occ += 1
                    else:
                        holes += 1
                if not ok:
                    break
            if not ok or occ < 40:
                continue
            cx = (x_min + x_max) / 2
            s = (
                abs((x + W / 2) - cx)
                + abs(x - 65) * 2
                + holes * 6
                + builds * 40
            )
            if s < best_s:
                best_s, best = s, (x, y, holes, builds)
    return best or (65, 0, 4, 1)


def _group_river_zones(rivers: list) -> list:
    """강 x 구간 요약 (건설 불가)."""
    if not rivers:
        return []
    xs = sorted({r["x"] for r in rivers})
    ys = sorted({r["y"] for r in rivers})
    zones = []
    start, prev = xs[0], xs[0]
    for x in xs[1:]:
        if x == prev + 1:
            prev = x
            continue
        zones.append((start, prev))
        start = prev = x
    zones.append((start, prev))
    out = []
    for x_min, x_max in zones:
        cnt = sum(1 for r in rivers if x_min <= r["x"] <= x_max)
        side = "좌측" if x_max < 58 else "우측" if x_min > 80 else ""
        out.append({
            "xMin": x_min, "xMax": x_max, "yMin": ys[0], "yMax": ys[-1],
            "count": cnt,
            "label": f"{side} 강 x{x_min}~{x_max} · y{ys[0]}~{ys[-1]} ({cnt}칸)".strip(),
        })
    return out


def tile_state(tiles, x, y, blocked):
    t = tiles.get((x, y))
    if not t:
        return "void"
    if not t.get("unlocked"):
        return "river" if t.get("occupied") else "locked"
    if (x, y) in blocked:
        return "building"
    if not t.get("occupied"):
        return "empty"
    return "house_tile"


def export():
    save_name, data, tiles = load()
    unlocked = [(x, y) for (x, y), t in tiles.items() if t.get("unlocked")]
    xs = [p[0] for p in unlocked]
    ys = [p[1] for p in unlocked]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)

    def _near_unlocked(x: int, y: int) -> bool:
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            t = tiles.get((x + dx, y + dy))
            if t and t.get("unlocked"):
                return True
        return False

    rivers = []
    for (x, y), t in tiles.items():
        if y_min <= y <= y_max and not t.get("unlocked") and t.get("occupied"):
            if _near_unlocked(x, y):
                rivers.append({"x": x, "y": y})
    if rivers:
        rx = [r["x"] for r in rivers]
        x_min = min(x_min, min(rx))
        x_max = max(x_max, max(rx))

    detected = detect_rusty(tiles, x_min, x_max)
    # H1: 가로 6×세로 8 @ (65,0) → x65~70, y0~y7
    hx, hy = 65, 0
    holes, builds = detected[2], detected[3]
    fixed = [
        {
            "key": RUSTY[0], "label": RUSTY[1], "w": 6, "h": 8,
            "x": hx, "y": hy, "locked": True, "source": "inferred",
        }
    ]

    for (x, y), t in tiles.items():
        if not t.get("buildInfo"):
            continue
        for b in t["buildInfo"]:
            if not b.get("buildingAnchoredHere"):
                continue
            idx = b["buildingSOIndex"]
            meta = BUILDING_BY_INDEX.get(idx, (f"b{idx}", f"#{idx}", 1, 1))
            fixed.append({
                "key": meta[0], "label": meta[1], "w": meta[2], "h": meta[3],
                "x": x, "y": y, "locked": True, "source": "save",
                "idx": idx,
            })

    for key, label, vx, vy, vw, vh in VISUAL_ON_H:
        fixed.append({
            "key": key, "label": label, "w": vw, "h": vh,
            "x": vx, "y": vy, "locked": True, "source": "visual",
        })

    blocked = {}
    for p in fixed:
        for dy in range(p["h"]):
            for dx in range(p["w"]):
                blocked[(p["x"] + dx, p["y"] + dy)] = p["key"]

    cells = []
    for y in range(y_min, y_max + 1):
        for x in range(x_min, x_max + 1):
            st = tile_state(tiles, x, y, blocked)
            cells.append({"x": x, "y": y, "state": st})

    riverZones = _group_river_zones(rivers)

    unlock_xs = [x for x, _ in unlocked]
    unlock_ys = [y for _, y in unlocked]

    return {
        "id": "h1-current",
        "farmId": "h1",
        "biome": "autumn",
        "save": save_name,
        "generated": datetime.now().isoformat(timespec="seconds"),
        "spareParts": data.get("spareParts", {}).get("value"),
        "biofuel": data.get("biofuel", {}).get("value"),
        "xMin": x_min,
        "xMax": x_max,
        "yMin": y_min,
        "yMax": y_max,
        "unlock": {
            "xMin": min(unlock_xs),
            "xMax": max(unlock_xs),
            "yMin": min(unlock_ys),
            "yMax": max(unlock_ys),
        },
        "rusty": {"x": hx, "y": hy, "w": 6, "h": 8, "innerHoles": holes, "buildOverlap": builds},
        "fixed": fixed,
        "rivers": rivers,
        "riverZones": riverZones,
        "cells": cells,
        "notes": [
            "세이브: 4×4 밭 (68,0), 급수봇 (67,5). 수확봇 없음.",
            "화면의 전환기·우물·집 앞 파이프는 buildInfo 없음 — 고정 오브젝트로 (59,2)·(65,6)에 표시.",
            "밭은 4×4 건물이나 일부 칸만 작물(밀·레디시 등) → 3×3처럼 보일 수 있음.",
            "러스티 집 6×8 @ (65,0): x65~70, y0~y7. 신규 밭은 집 열(x65~70) 밖에.",
            "스크린샷 UI: 예비 440·바이오 17 — 게임 저장 후 export로 동기화.",
        ],
        "screenshot": {
            "spareParts": 440,
            "biofuel": 17,
            "cropsVisible": "밀(상단)·레디시(하단) 혼재 — 4×4 밭 내부",
        },
    }


def main():
    payload = export()
    json_path = OUT_DIR / "current-layout-data.json"
    js_path = OUT_DIR / "current-layout-data.js"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    js_path.write_text(
        "window.CURRENT_LAYOUT_DATA = " + json.dumps(payload, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote {json_path.name}, {js_path.name}")
    print(f"house@({payload['rusty']['x']},{payload['rusty']['y']}) "
          f"buildings={len(payload['fixed'])}")


if __name__ == "__main__":
    main()
