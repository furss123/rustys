# -*- coding: utf-8 -*-
"""PrintWindow 캡처 (pywin32)."""
from pathlib import Path
import win32gui
import win32ui
import win32con
from PIL import Image


def capture_game(path: Path, title: str = "Rusty's Retirement") -> Path:
    hwnd = win32gui.FindWindow(None, title)
    if not hwnd:
        raise RuntimeError("게임 창 없음")
    left, top, right, bottom = win32gui.GetWindowRect(hwnd)
    w, h = right - left, bottom - top
    wnd_dc = win32gui.GetWindowDC(hwnd)
    dc_obj = win32ui.CreateDCFromHandle(wnd_dc)
    cdc = dc_obj.CreateCompatibleDC()
    bmp = win32ui.CreateBitmap()
    bmp.CreateCompatibleBitmap(dc_obj, w, h)
    cdc.SelectObject(bmp)
    # PW_RENDERFULLCONTENT
    import ctypes
    ctypes.windll.user32.PrintWindow(hwnd, cdc.GetSafeHdc(), 2)
    bits = bmp.GetBitmapBits(True)
    img = Image.frombuffer("RGB", (w, h), bits, "raw", "BGRX", 0, 1)
    win32gui.DeleteObject(bmp.GetHandle())
    cdc.DeleteDC()
    dc_obj.DeleteDC()
    win32gui.ReleaseDC(hwnd, wnd_dc)
    img.save(path)
    return path
