import json
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8090/"
ROOT = Path(__file__).resolve().parents[1]
SHOTS = Path("artifacts") / "apple_web_screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
EXPECTED = json.loads((Path(__file__).with_name("expected_paths.json")).read_text(encoding="utf-8"))
PACK = json.loads((ROOT / "data" / "offline_pack.json").read_text(encoding="utf-8"))


def find_task(task_id):
    return next(task for task in PACK["tasks"] if task["task_id"] == task_id)


def option_label(task_id, component_id, option_id):
    task = find_task(task_id)
    component = next(item for item in task["spec"]["components"] if item["id"] == component_id)
    return next(item["label"] for item in component["props"]["options"] if item["id"] == option_id)


def number_text(value):
    if abs(value - round(value)) < 1e-9:
        return str(int(round(value)))
    return f"{value:.4f}".rstrip("0").rstrip(".")


def collect_errors(page, errors):
    page.on("console", lambda msg: errors.append(f"console:{msg.type}:{msg.text}") if msg.type == "error" else None)
    page.on("pageerror", lambda exc: errors.append(f"pageerror:{exc}"))


def solve_challenge(page, row, *, prediction=None, reasoning_label=None, save_shot=None):
    page.goto(f"{BASE}#/challenge/{row['task_id']}", wait_until="networkidle")
    page.wait_for_selector("[data-testid=challenge-reveal]")
    if prediction is None:
        prediction = row["expected_prediction"]

    if row["prediction_kind"] == "numeric":
        page.locator("#prediction-input").fill(number_text(prediction))
    else:
        label = option_label(row["task_id"], row["prediction_component_id"], prediction)
        page.locator('label.choice:has(input[name="prediction"])').filter(has_text=label).first.click()

    if reasoning_label is None:
        reasoning_label = row["correct_reasoning_label"]
    page.locator('label.choice:has(input[name="reasoning"])').filter(has_text=reasoning_label).first.click()

    if save_shot:
        page.screenshot(path=SHOTS / save_shot, full_page=True)
    page.locator("[data-testid=challenge-reveal]").click()
    page.wait_for_selector(".result-head", timeout=15000)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        locale="zh-CN",
        timezone_id="Asia/Shanghai",
    )
    page = context.new_page()
    page.set_default_timeout(12000)
    errors = []
    collect_errors(page, errors)

    # 1. Home and the simple practice flow.
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_selector("h1.large-title")
    assert page.locator("h1.large-title").inner_text().strip() == "练习"
    assert page.locator(".topic-row").count() == 4
    page.screenshot(path=SHOTS / "home.png")
    print("PASS home: 4 topics")

    page.locator("[data-testid=start-practice]").click()
    page.wait_for_selector("[data-testid=challenge-reveal]")
    assert page.locator("#prediction-input").count() == 1
    assert "锁定" not in page.locator("#view").inner_text()
    page.fill("#prediction-input", "1.57")
    page.locator('label.choice:has(input[name="reasoning"])').filter(has_text="合外力是拉力与摩擦力的矢量和").first.click()
    assert page.locator('label.choice:has(input[name="reasoning"]).selected').count() == 1
    page.screenshot(path=SHOTS / "challenge.png", full_page=True)
    page.locator("[data-testid=challenge-reveal]").click()
    page.wait_for_selector(".result-head")
    assert page.locator("h1.large-title").inner_text().strip() == "答对了"
    assert page.locator(".chart-card").count() >= 1
    page.screenshot(path=SHOTS / "result_success.png", full_page=True)
    if page.locator("[data-action=play-motion]").count():
        block = page.locator("[data-motion-block]").first
        before = block.get_attribute("transform")
        page.locator("[data-action=play-motion]").first.click()
        page.wait_for_timeout(350)
        after = block.get_attribute("transform")
        assert before != after, "motion animation did not move the block"
    page.locator(".result-links .quiet-link").click()
    page.wait_for_selector(".detail-head")
    assert "再看一眼" in page.locator("h1.large-title").inner_text()
    page.screenshot(path=SHOTS / "detail_success.png", full_page=True)
    print("PASS simple flow: home -> challenge -> answer -> result -> detail")

    # 2. Every offline task can be solved.
    for row in EXPECTED:
        solve_challenge(page, row, save_shot="challenge_first.png" if row is EXPECTED[0] else None)
        assert page.locator("h1.large-title").inner_text().strip() == "答对了", row["task_id"]
        assert page.locator(".chart-card").count() >= 1, row["task_id"]
        print("PASS task UI:", row["task_id"])

    # 3. Wrong path: answer -> concise explanation -> details -> repair -> next question.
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
    )
    assert page.locator("h1.large-title").inner_text().strip() == "差一点"
    assert "合外力不是某一个拉力" in page.locator(".explain-card").inner_text()
    page.screenshot(path=SHOTS / "result_wrong.png", full_page=True)
    page.locator(".result-links .quiet-link").click()
    page.wait_for_selector(".detail-head")
    assert "哪里没想对" in page.locator("h1.large-title").inner_text()
    page.screenshot(path=SHOTS / "detail_wrong.png", full_page=True)
    page.locator(".action-bar .btn").click()
    page.wait_for_selector(".takeaway-list")
    assert page.locator(".takeaway-row h2").count() == 4
    page.screenshot(path=SHOTS / "repair.png", full_page=True)
    page.locator(".action-bar .btn").click()
    page.wait_for_selector("[data-testid=challenge-reveal]")
    assert "offline_physics_friction_retest" in page.url
    print("PASS wrong path: concise result -> details -> repair -> retest")

    # 4. Optional material and two-step path pages remain available.
    page.goto(f"{BASE}#/case/physics_friction/offline_physics_friction_primary", wait_until="networkidle")
    page.wait_for_selector(".detail-head")
    page.screenshot(path=SHOTS / "case.png", full_page=True)
    assert page.get_by_role("link", name="查看学习路径").count() == 1
    page.goto(f"{BASE}#/plan/physics_friction", wait_until="networkidle")
    page.wait_for_selector(".path-list")
    page.screenshot(path=SHOTS / "plan.png", full_page=True)
    assert page.locator(".path-row").count() == 2
    print("PASS optional pages: case and plan")

    # 5. Map, history, settings.
    page.goto(f"{BASE}#/map", wait_until="networkidle")
    page.wait_for_selector(".segmented")
    assert page.locator(".condition-row").count() == 2
    page.locator(".condition-row").filter(has_text="有摩擦").first.click()
    page.wait_for_selector(".condition-detail")
    assert page.locator(".condition-detail .attempt-row").count() >= 1
    page.screenshot(path=SHOTS / "map.png", full_page=True)
    page.locator(".segment").filter(has_text="数学").click()
    page.wait_for_function("() => document.querySelector('.map-summary-card h2')?.textContent.includes('极值')")
    assert "极值" in page.locator(".map-summary-card h2").inner_text()
    print("PASS map: condition rows and subject switching")

    page.goto(f"{BASE}#/history", wait_until="networkidle")
    page.wait_for_selector(".attempt-list")
    assert page.locator(".attempt-row").count() >= 10
    page.screenshot(path=SHOTS / "history.png", full_page=True)
    print("PASS history:", page.locator(".attempt-row").count(), "records")

    page.goto(f"{BASE}#/settings", wait_until="networkidle")
    page.wait_for_selector(".settings-group")
    assert page.locator(".site-qr").evaluate("image => image.complete && image.naturalWidth > 0")
    assert page.locator("a[href*='github.com/yeto0620/zhixing-check/releases/latest']").count() == 1
    page.screenshot(path=SHOTS / "settings.png", full_page=True)
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator("[data-testid=clear-records]").click()
    page.wait_for_timeout(400)
    assert "0 条记录" in page.locator(".settings-row").first.inner_text()
    print("PASS settings: clear local records")

    # 6. PWA offline reload.
    offline_context = browser.new_context(
        viewport={"width": 390, "height": 844},
        locale="zh-CN",
        timezone_id="Asia/Shanghai",
    )
    offline_page = offline_context.new_page()
    offline_errors = []
    collect_errors(offline_page, offline_errors)
    offline_page.goto(BASE, wait_until="networkidle")
    offline_page.wait_for_selector("h1.large-title")
    offline_page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    offline_page.reload(wait_until="networkidle")
    offline_page.wait_for_selector("h1.large-title")
    offline_context.set_offline(True)
    offline_page.reload(wait_until="domcontentloaded")
    offline_page.wait_for_selector("h1.large-title", timeout=15000)
    assert offline_page.locator("h1.large-title").inner_text().strip() == "练习"
    print("PASS PWA: page reloads from cache while offline")
    offline_context.close()

    # 7. Desktop render.
    desktop_context = browser.new_context(viewport={"width": 1280, "height": 900}, locale="zh-CN")
    desktop_page = desktop_context.new_page()
    desktop_page.goto(BASE, wait_until="networkidle")
    desktop_page.wait_for_selector("h1.large-title")
    desktop_page.screenshot(path=SHOTS / "home_desktop.png", full_page=False)
    assert desktop_page.locator(".topic-row").count() == 4
    print("PASS desktop render")
    desktop_context.close()

    print("browser errors:", errors)
    assert not errors, errors
    browser.close()

print("ALL WEB E2E CHECKS PASSED")
