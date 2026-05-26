# -*- coding: utf-8 -*-
"""
Rusty's Retirement 게임 연동
- 세이브 파일 실시간 감시 → 배치 데이터 갱신
- 게임 창 포커스 + 스크린샷 + (선택) 키 입력
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SAVE_DIR = Path(r"C:\Users\User\AppData\LocalLow\MisterMorrisGames\Rusty's Retirement")
GAME_TITLE = "Rusty's Retirement"


def find_game_window():
    import pygetwindow as gw

    wins = [w for w in gw.getAllWindows() if w.title == GAME_TITLE]
    return wins[0] if wins else None


def focus_game():
    w = find_game_window()
    if not w:
        return None
    try:
        if w.isMinimized:
            w.restore()
        w.activate()
    except Exception:
        pass
    time.sleep(0.4)
    return w


def screenshot_game(path: Path | None = None) -> Path:
    path = path or ROOT / "game-live.png"
    focus_game()
    time.sleep(0.3)
    try:
        from game_capture import capture_game
        return capture_game(path)
    except Exception:
        import mss
        from PIL import Image
        w = find_game_window()
        if not w:
            raise RuntimeError("게임이 실행 중이 아닙니다.")
        with mss.mss() as sct:
            raw = sct.grab({"left": w.left, "top": w.top, "width": w.width, "height": w.height})
            Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX").save(path)
        return path


def export_layout_data():
    subprocess.run([sys.executable, str(ROOT / "export_layout.py")], check=True, cwd=ROOT)
    subprocess.run([sys.executable, str(ROOT / "export_master_layout.py")], check=True, cwd=ROOT)


def latest_save() -> Path | None:
    saves = sorted(SAVE_DIR.glob("H*.txt"), key=lambda p: p.stat().st_mtime, reverse=True)
    saves = [p for p in saves if ".bac" not in p.name]
    return saves[0] if saves else None


def watch_saves(interval: float = 2.0):
    print(f"세이브 감시: {SAVE_DIR}")
    print("게임에서 저장될 때마다 master-layout-data.js 갱신 (Ctrl+C 종료)")
    last_mtime = 0.0
    while True:
        p = latest_save()
        if p:
            mt = p.stat().st_mtime
            if mt > last_mtime:
                last_mtime = mt
                print(f"\n[{time.strftime('%H:%M:%S')}] 변경: {p.name}")
                try:
                    export_layout_data()
                    print("  → master-layout-data.js 갱신 완료")
                except Exception as e:
                    print(f"  → 오류: {e}")
        time.sleep(interval)


def game_keys_sequence():
    """게임 기본 조작 — 카메라 집 중심, 일시정지."""
    import pyautogui

    focus_game()
    pyautogui.PAUSE = 0.15
    pyautogui.press("r")  # 집 중심
    time.sleep(0.2)
    pyautogui.press("space")  # 일시정지 토글
    print("R(집 중심), Space(일시정지) 전송 완료")


def open_layout_browser():
    import urllib.request
    import webbrowser

    # 서버가 없으면 잠깐 띄움
    try:
        urllib.request.urlopen("http://127.0.0.1:8765/", timeout=1)
    except Exception:
        subprocess.Popen(
            [sys.executable, "-m", "http.server", "8765"],
            cwd=ROOT,
            creationflags=subprocess.CREATE_NEW_CONSOLE if sys.platform == "win32" else 0,
        )
        time.sleep(1.5)
    webbrowser.open("http://127.0.0.1:8765/master-layout.html")


def status():
    w = find_game_window()
    save = latest_save()
    data_js = ROOT / "master-layout-data.js"
    print("=== Rusty's Retirement 연동 상태 ===")
    print(f"게임 창: {'실행 중 ' + str(w.left) + ',' + str(w.top) + ' ' + str(w.width) + 'x' + str(w.height) if w else '없음'}")
    print(f"최근 세이브: {save.name if save else '없음'}")
    if data_js.exists():
        d = json.loads((ROOT / "master-layout-data.json").read_text(encoding="utf-8"))
        h1 = next((f for f in d["farms"] if f["id"] == "h1"), None)
        if h1:
            print(f"H1 예비부품={h1.get('spareParts')} 고정={len(h1['fixed'])} 신규제안={len([p for p in h1['plan'] if p.get('phase')!=99])}")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    if cmd == "status":
        status()
    elif cmd == "shot":
        p = screenshot_game()
        print(f"스크린샷: {p}")
    elif cmd == "export":
        export_layout_data()
        print("데이터 갱신 완료")
    elif cmd == "watch":
        watch_saves()
    elif cmd == "focus":
        focus_game()
        print("게임 창 포커스")
    elif cmd == "keys":
        game_keys_sequence()
    elif cmd == "open":
        export_layout_data()
        open_layout_browser()
    elif cmd == "run":
        status()
        if not find_game_window():
            print("\n게임을 먼저 실행하세요.")
            sys.exit(1)
        export_layout_data()
        screenshot_game()
        focus_game()
        game_keys_sequence()
        open_layout_browser()
        print("\n연동 완료. 세이브 감시를 켜려면: python game_bridge.py watch")
    else:
        print("usage: status | shot | export | watch | focus | keys | open | run")
        sys.exit(1)


if __name__ == "__main__":
    main()
