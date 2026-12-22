import json
import re
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8090/"
ROOT = Path(__file__).resolve().parents[1]
SHOTS = Path("artifacts") / "web_screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
EXPECTED = json.loads((Path(__file__).with_name("expected_paths.json")).read_text(encoding="utf-8"))
PACK = json.loads((ROOT / "data" / "offline_pack.json").read_text(encoding="utf-8"))


def number_text(value):
    if abs(value - round(value)) < 1e-9:
        return str(int(round(value)))
    return f"{value:.4f}".rstrip("0").rstrip(".")


def find_task(task_id):
    return next(task for task in PACK["tasks"] if task["task_id"] == task_id)


def option_label(task_id, component_id, option_id):
    task = find_task(task_id)
    component = next(item for item in task["spec"]["components"] if item["id"] == component_id)
    return next(item["label"] for item in component["props"]["options"] if item["id"] == option_id)


def collect_errors(page, errors):
    page.on("console", lambda msg: errors.append(f"console:{msg.type}:{msg.text}") if msg.type == "error" else None)
    page.on("pageerror", lambda exc: errors.append(f"pageerror:{exc}"))


def solve_challenge(page, row, *, prediction=None, reasoning_label=None, save_shot=None):
    page.goto(f"{BASE}#/challenge/{row['task_id']}", wait_until="networkidle")
    page.wait_for_selector("[data-testid=challenge-lock]", timeout=10000)

    if prediction is None:
        prediction = row["expected_prediction"]

    if row["prediction_kind"] == "numeric":
        page.locator("#prediction-input").fill(number_text(prediction))
    else:
        label = option_label(row["task_id"], row["prediction_component_id"], prediction)
        page.locator(".prediction-card label.choice").filter(has_text=label).first.click()

    if reasoning_label is None:
        reasoning_label = row["correct_reasoning_label"]
    page.locator(".reasoning-card label.choice").filter(has_text=reasoning_label).first.click()

    if save_shot:
        page.screenshot(path=SHOTS / save_shot, full_page=True)

    page.locator("[data-testid=challenge-lock]").click()
    page.wait_for_selector("[data-testid=challenge-submit]", timeout=10000)

    if save_shot:
        page.screenshot(path=SHOTS / save_shot.replace(".png", "_locked.png"), full_page=True)

    page.locator("[data-testid=challenge-submit]").click()
    page.wait_for_selector(".result-intro", timeout=10000)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        locale="zh-CN",
        timezone_id="Asia/Shanghai",
    )
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    collect_errors(page, errors)

    # 1. Home and the complete case -> plan -> challenge -> result flow.
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_selector("h1.display")
    assert "知行检验" in page.title()
    assert page.locator(".case-card").count() == 4
    page.screenshot(path=SHOTS / "home_mobile.png", full_page=True)
    print("PASS home: 4 cases")

    page.locator("[data-testid=case-physics_friction]").click()
    page.wait_for_selector(".knowledge-card")
    assert page.get_by_text("确认知识").count() >= 1
    page.screenshot(path=SHOTS / "case_confirm.png", full_page=True)
    page.locator(".action-bar .btn-primary").click()
    page.wait_for_selector(".plan-step")
    page.screenshot(path=SHOTS / "plan.png", full_page=True)
    page.locator(".action-bar .btn-primary").click()
    page.wait_for_selector("[data-testid=challenge-lock]")
    page.locator("#prediction-input").fill("1.57")
    page.locator(".reasoning-card label.choice").filter(has_text="合外力是拉力与摩擦力的矢量和").first.click()
    assert page.locator(".reasoning-card label.choice.selected").count() == 1
    page.screenshot(path=SHOTS / "challenge_pre.png", full_page=True)
    page.locator("[data-testid=challenge-lock]").click()
    page.wait_for_selector("[data-testid=challenge-submit]")
    page.wait_for_timeout(300)
    assert page.locator(".chart-card").count() >= 1
    page.screenshot(path=SHOTS / "challenge_locked.png", full_page=True)
    page.locator("[data-testid=challenge-submit]").click()
    page.wait_for_selector(".result-intro")
    assert "当前情境已验证" in page.locator(".result-intro").inner_text()
    assert page.locator(".chart-card").count() >= 1
    page.screenshot(path=SHOTS / "result_success.png", full_page=True)
    if page.locator("[data-action=play-motion]").count():
        block = page.locator("[data-motion-block]").first
        before = block.get_attribute("transform")
        page.locator("[data-action=play-motion]").first.click()
        page.wait_for_timeout(350)
        after = block.get_attribute("transform")
        assert before != after, "motion animation did not move the block"
    print("PASS full flow: case -> plan -> challenge -> secure result")

    # 2. All eight offline tasks can be solved through the UI with the deterministic engine.
    for row in EXPECTED:
        solve_challenge(page, row)
        body = page.locator(".result-intro").inner_text()
        assert "当前情境已验证" in body, f"{row['task_id']} did not produce a secure result"
        print(f"PASS challenge UI: {row['task_id']}")

    # 3. Error path: wrong prediction and wrong reasoning -> misconception -> diagnosis -> repair -> retest.
    wrong_task_id = "offline_physics_friction_primary"
    wrong_task = find_task(wrong_task_id)
    correct_reasoning = wrong_task["check"]["reasoning"]["correct_option"]
    mapping = wrong_task["check"]["reasoning"]["misconception_map"]
    wrong_reasoning_id = next(key for key in mapping if key != correct_reasoning)
    wrong_reasoning_label = option_label(wrong_task_id, "reasoning", wrong_reasoning_id)
    solve_challenge(
        page,
        next(row for row in EXPECTED if row["task_id"] == wrong_task_id),
        prediction=5.0,
        reasoning_label=wrong_reasoning_label,
        save_shot="challenge_pre_wrong.png",
    )
    assert "发现具体误区" in page.locator(".result-intro").inner_text()
    assert "合外力等于拉力" in page.locator(".result-intro").inner_text()
    page.screenshot(path=SHOTS / "result_misconception.png", full_page=True)
    page.locator(".action-bar .btn-primary").click()
    page.wait_for_selector(".diagnosis-card")
    assert "这里还没带走" in page.locator("h1.page-display").inner_text()
    page.screenshot(path=SHOTS / "diagnosis.png", full_page=True)
    page.locator(".action-bar .btn-primary").click()
    page.wait_for_selector(".repair-card")
    repair_texts = [item.inner_text() for item in page.locator(".repair-card p").all()]
    assert len(repair_texts) == 4 and all(repair_texts), repair_texts
    page.screenshot(path=SHOTS / "repair.png", full_page=True)
    page.locator(".action-bar .btn-primary").click()
    page.wait_for_selector("[data-testid=challenge-lock]")
    assert "速度向右" in page.locator(".challenge-title").inner_text()
    page.screenshot(path=SHOTS / "retest.png", full_page=True)
    print("PASS error path: misconception -> diagnosis -> repair -> retest")

    # 4. Map, history and settings.
    page.goto(f"{BASE}#/map", wait_until="networkidle")
    page.wait_for_selector(".orbit-node")
    assert page.locator(".orbit-node").count() >= 5
    page.locator(".orbit-node").filter(has_text="有摩擦").first.click()
    page.wait_for_selector(".condition-detail")
    assert page.locator(".condition-detail .attempt-row").count() >= 1
    page.screenshot(path=SHOTS / "map.png", full_page=True)
    page.locator(".map-tab").filter(has_text="数学").click()
    page.wait_for_function("() => document.querySelector('.map-summary h2')?.textContent.includes('极值')")
    assert "极值" in page.locator(".map-summary h2").inner_text()
    print("PASS map: condition evidence and subject switching")

    page.goto(f"{BASE}#/history", wait_until="networkidle")
    page.wait_for_selector(".history-item")
    assert page.locator(".history-item").count() >= 8
    page.screenshot(path=SHOTS / "history.png", full_page=True)
    print("PASS history:", page.locator(".history-item").count(), "records")

    page.goto(f"{BASE}#/settings", wait_until="networkidle")
    page.wait_for_selector(".settings-card")
    assert page.locator(".site-qr").evaluate("image => image.complete && image.naturalWidth > 0")
    assert page.locator("a[href*='github.com/yeto0620/zhixing-check/releases/latest']").count() == 1
    page.screenshot(path=SHOTS / "settings.png", full_page=True)
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator("[data-testid=clear-records]").click()
    page.wait_for_timeout(400)
    assert "0 条作答记录" in page.locator(".settings-card").first.inner_text()
    print("PASS settings: clear local records")

    # 5. Offline PWA reload.
    offline_context = browser.new_context(
        viewport={"width": 390, "height": 844},
        locale="zh-CN",
        timezone_id="Asia/Shanghai",
    )
    offline_page = offline_context.new_page()
    offline_errors = []
    collect_errors(offline_page, offline_errors)
    offline_page.goto(BASE, wait_until="networkidle")
    offline_page.wait_for_selector("h1.display")
    offline_page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    offline_page.reload(wait_until="networkidle")
    offline_page.wait_for_selector("h1.display")
    offline_context.set_offline(True)
    offline_page.reload(wait_until="domcontentloaded")
    offline_page.wait_for_selector("h1.display", timeout=10000)
    assert "看懂" in offline_page.locator("h1.display").inner_text()
    print("PASS PWA: page reloads from cache while offline")
    offline_context.close()

    # 6. Desktop layout check.
    desktop_context = browser.new_context(viewport={"width": 1280, "height": 900}, locale="zh-CN")
    desktop_page = desktop_context.new_page()
    desktop_page.goto(BASE, wait_until="networkidle")
    desktop_page.wait_for_selector("h1.display")
    desktop_page.screenshot(path=SHOTS / "home_desktop.png", full_page=False)
    print("PASS desktop render")
    desktop_context.close()

    print("browser errors:", errors)
    assert not errors, errors
    browser.close()

print("ALL WEB E2E CHECKS PASSED")
