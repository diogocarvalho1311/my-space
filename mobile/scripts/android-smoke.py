"""Verify the signed shell and native PDF picker using public fictional data, without owner credentials."""
import json
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path


def adb(*args):
    """Run one emulator operation and return its text output; failures stop the smoke test."""
    return subprocess.check_output(["adb", *args], text=True)


def tree():
    """Read Android's current accessibility hierarchy without reading application storage."""
    adb("shell", "uiautomator", "dump", "/sdcard/myspace.xml")
    adb("pull", "/sdcard/myspace.xml", "/tmp/myspace.xml")
    return ET.parse("/tmp/myspace.xml").getroot()


def find(root, *labels):
    """Find the center of a visible accessibility target, accepting text or its screen-reader label."""
    for node in root.iter("node"):
        if not any(node.get(key, "").strip() in labels for key in ("text", "content-desc")):
            continue
        bounds = list(map(int, re.findall(r"\d+", node.get("bounds", ""))))
        if len(bounds) == 4 and bounds[2] > bounds[0] and bounds[3] > bounds[1]:
            return ((bounds[0] + bounds[2]) // 2, (bounds[1] + bounds[3]) // 2)
    return None


def tap(*labels, scroll=False, attempts=12):
    """Tap an actual on-screen control, scrolling only within the current fictional page when requested."""
    for _ in range(attempts):
        position = find(tree(), *labels)
        if position:
            adb("shell", "input", "tap", *map(str, position))
            time.sleep(2)
            return
        if scroll:
            adb("shell", "input", "swipe", "160", "530", "160", "130", "350")
        time.sleep(1)
    raise AssertionError("Controle não encontrado: " + repr(labels))


try:
    # A fresh emulator may report boot completion before its virtual Wi-Fi is validated.
    adb("shell", "svc", "wifi", "enable")
    adb("shell", "svc", "data", "enable")
    for _ in range(45):
        if "VALIDATED" in adb("shell", "dumpsys", "connectivity"):
            break
        time.sleep(2)
    else:
        raise AssertionError("A rede do emulador não ficou disponível.")
    adb("install", "mobile/android/app/build/outputs/apk/release/app-release.apk")
    adb("shell", "am", "start", "-W", "-n", "dev.myspacedc.app/.MainActivity")
    for _ in range(20):
        time.sleep(3)
        root = tree()
        if find(root, "Sua senha"):
            break
        retry = find(root, "Tentar novamente")
        if retry:
            adb("shell", "input", "tap", *map(str, retry))
    else:
        raise AssertionError("A plataforma não exibiu a tela de entrada.")
    subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=open("/tmp/myspace-android.png", "wb"), check=True)
    # The public showcase never reaches owner task/finance APIs or writes to Google Calendar.
    tap("Entrar como visitante", scroll=True)
    tap("Abrir menu")
    tap("Tarefas")
    # The module switch can leave the drawer closed; reopen it to choose its report workspace.
    root = tree()
    menu = find(root, "Abrir menu")
    if menu:
        adb("shell", "input", "tap", *map(str, menu))
        time.sleep(1)
    tap("Estúdio Aurora — Relatórios", "Relatórios", scroll=True)
    tap("Exportar PDF", scroll=True, attempts=20)
    for _ in range(20):
        time.sleep(2)
        focus = adb("shell", "dumpsys", "window")
        if "documentsui" in focus:
            print("PASS: installed app login, fictional workspace and native Android PDF save dialog.")
            break
    else:
        raise AssertionError("O PDF não abriu o seletor nativo de arquivos.")
    subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=open("/tmp/myspace-android-pdf.png", "wb"), check=True)
finally:
    # Failure diagnostics contain only the emulator and the unauthenticated/fictional app screens.
    subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=open("/tmp/myspace-android-last.png", "wb"))
    Path("/tmp/myspace-android-logcat.txt").write_text(adb("logcat", "-d"))
