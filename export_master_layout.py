# -*- coding: utf-8 -*-
"""세이브 → master-layout-data.json (고정 배치 + 빈 칸만 신규 건설 제안)"""
import json
from pathlib import Path

SAVE_DIR = Path(r"C:\Users\User\AppData\LocalLow\MisterMorrisGames\Rusty's Retirement")
OUT = Path(__file__).resolve().parent / "master-layout-data.json"


def _game_running() -> bool:
    try:
        import ctypes
        return bool(ctypes.windll.user32.FindWindowW(None, "Rusty's Retirement"))
    except Exception:
        return False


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
RUSTY = ("rusty", "러스티 집", 6, 8)  # 가로 w × 세로 h


def load(save_name: str):
    data = json.loads((SAVE_DIR / save_name).read_text(encoding="utf-8"))
    tiles = {}
    for col in data["griddata"]["value"]:
        for t in col:
            c = t["coordinates"]
            tiles[(c["x"], c["y"])] = t
    return data, tiles


def detect_house(tiles, x_min, x_max):
    W, H = 6, 8
    best, best_s = None, 1e18
    for x in range(x_min, x_max + 1):
        for y in range(0, 8 - H + 1):
            ob = 0
            ok = True
            for dy in range(H):
                for dx in range(W):
                    t = tiles.get((x + dx, y + dy))
                    if not t or not t.get("unlocked") or not t.get("occupied"):
                        ok = False
                        break
                    if t.get("buildInfo"):
                        ob += 1
                if not ok:
                    break
            if not ok:
                continue
            cx = (x_min + x_max) / 2
            s = abs((x + W / 2) - cx) + abs(y - 1) * 3 + ob * 5
            if s < best_s:
                best_s, best = s, (x, y)
    return best or (65, 0)


def footprint(placements):
    blocked = {}
    for p in placements:
        for dy in range(p["h"]):
            for dx in range(p["w"]):
                blocked[(p["x"] + dx, p["y"] + dy)] = p["key"]
    return blocked


def can_place(blocked, x, y, w, h, x_min, x_max, y_min, y_max):
    for dy in range(h):
        for dx in range(w):
            px, py = x + dx, y + dy
            if px < x_min or px > x_max or py < y_min or py > y_max:
                return False
            if (px, py) in blocked:
                return False
    return True


def place(blocked, p):
    for dy in range(p["h"]):
        for dx in range(p["w"]):
            blocked[(p["x"] + dx, p["y"] + dy)] = p["key"]


def export_farm(save_name: str, farm_id: str):
    data, tiles = load(save_name)
    unlocked = [(x, y) for (x, y), t in tiles.items() if t.get("unlocked")]
    xs = [p[0] for p in unlocked]
    ys = [p[1] for p in unlocked]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)

    hx, hy = detect_house(tiles, x_min, x_max)
    fixed = [{"key": RUSTY[0], "label": RUSTY[1], "w": 6, "h": 8, "x": hx, "y": hy, "locked": True}]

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
                "x": x, "y": y, "locked": True, "idx": idx,
            })

    blocked = footprint(fixed)
    cells = []
    for y in range(y_min, y_max + 1):
        for x in range(x_min, x_max + 1):
            t = tiles.get((x, y))
            if not t or not t.get("unlocked"):
                st = "locked"
            elif (x, y) in blocked:
                st = "blocked"
            else:
                st = "empty"
            cells.append({"x": x, "y": y, "state": st})

    # 신규 건설만 — 빈 칸에 맞는 후보 (이동 없음, 기존 건물 유지)
    plan = []
    multi = {"farm4", "water", "mush"}

    def add_plan(key, label, w, h, positions, phase_ref):
        for x, y in positions:
            if can_place(blocked, x, y, w, h, x_min, x_max, y_min, y_max):
                p = {
                    "key": key, "label": label, "w": w, "h": h,
                    "x": x, "y": y, "phase": phase_ref[0], "locked": False,
                }
                plan.append(p)
                place(blocked, p)
                phase_ref[0] += 1
                if key not in multi:
                    return True
        return False

    phase = [1]
    singles = [
        ("harvest", "수확봇", 2, 1, [(62, 2), (74, 2), (58, 2)]),
        ("haiku", "하이쿠 집", 4, 4, [(83, 4), (56, 0)]),
        ("storage", "저장유닛", 2, 2, [(78, 2), (58, 6)]),
        ("converter", "전환기", 3, 3, [(73, 5), (56, 5)]),
        ("well", "우물", 2, 2, [(80, 5), (56, 5)]),
        ("bio", "바이오연료봇", 2, 1, [(58, 0), (80, 0)]),
    ]
    for item in singles:
        if any(p["key"] == item[0] for p in fixed) and item[0] == "harvest":
            continue
        add_plan(*item, phase)

    farm_slots = [(56, 0), (56, 4), (76, 0), (76, 4)]
    for pos in farm_slots:
        add_plan("farm4", "4×4 밭", 4, 4, [pos], phase)

    water_slots = [(60, 3), (73, 3), (60, 0)]
    for pos in water_slots:
        add_plan("water", "급수봇", 1, 2, [pos], phase)

    # y7 버섯 버퍼 표시
    for x in range(x_min, x_max + 1, 2):
        if (x, 7) not in blocked and tiles.get((x, 7), {}).get("unlocked"):
            plan.append({"key": "mush", "label": "버섯버퍼(비움)", "w": 1, "h": 1, "x": x, "y": 7, "phase": 99, "locked": False})

    return {
        "id": farm_id,
        "save": save_name,
        "spareParts": data.get("spareParts", {}).get("value"),
        "biofuel": data.get("biofuel", {}).get("value"),
        "xMin": x_min, "xMax": x_max, "yMin": y_min, "yMax": y_max,
        "rusty": {"x": hx, "y": hy, "w": 6, "h": 8},
        "fixed": fixed,
        "plan": plan,
        "cells": cells,
        "rules": {
            "noMove": True,
            "note": "완성된 건물은 이동 전제 없음. 빈 해금 칸에만 신규 건설 제안.",
        },
    }


def main():
    payload = {
        "generated": __import__("datetime").datetime.now().isoformat(timespec="seconds"),
        "gameRunning": _game_running(),
        "farms": [
            export_farm("H1-2026-5-25-23-34-18.txt", "h1"),
            export_farm("H0-2026-5-15-13-14-52.txt", "h0"),
        ],
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    js_path = OUT.with_suffix(".js")
    js_path.write_text(
        "/* file:// 로 열 때 fetch 불가 → 스크립트로 로드 */\n"
        "window.MASTER_LAYOUT_DATA = "
        + json.dumps(payload, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )
    h1 = payload["farms"][0]
    print(f"Wrote {OUT.name} + {js_path.name}")
    print(f"H1 fixed={len(h1['fixed'])} plan={len(h1['plan'])} empty={sum(1 for c in h1['cells'] if c['state']=='empty')}")


if __name__ == "__main__":
    main()
