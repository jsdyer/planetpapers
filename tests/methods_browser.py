"""Test the discovery activities with a compact viewport and keyboard input."""
from playwright.sync_api import expect


def check_methods(page, base):
    viewport = page.viewport_size
    try:
        page.set_viewport_size({"width": 320, "height": 800})
        page.goto(base + "?embed=1&transit=TRAPPIST-1+e#play")
        page.wait_for_selector("#transit-run")
        page.click("#transit-centre")
        original = page.get_attribute("#tr-trace", "d")
        source = page.get_attribute("#tr-paper", "href")
        depth = page.inner_text("#tr-depth")
        page.click("#transit-hold")
        held = page.locator("#tr-held-curve")
        expect(held).to_have_attribute("d", original)
        page.locator("#transit-star").press("End")
        # The smaller fractional dip must become shallower on a shared axis.
        expect(held).to_have_attribute("d", original)
        assert page.get_attribute("#tr-trace", "d") != original
        page.click("#transit-miss")
        expect(page.locator("#tr-comparison")).to_contain_text(f"Held dip {depth} · Current 0%")
        expect(page.locator("#tr-comparison a")).to_have_attribute("href", source)
        page.click("#transit-reset")
        assert held.get_attribute("d") is None
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

        page.locator("#method-transit").press("ArrowLeft")
        expect(page.locator("#method-timing")).to_be_focused()
        expect(page.locator("#timing-panel")).to_be_visible()
        page.locator("#timing-index").press("Home")
        expect(page.locator("#timing-previous")).to_be_disabled()
        page.locator("#timing-index").fill("5")
        expect(page.locator("#timing-number")).to_have_text("Transit 6")
        page.click("#timing-next")
        expect(page.locator("#timing-number")).to_have_text("Transit 8")
        page.click("#timing-previous")
        expect(page.locator("#timing-number")).to_have_text("Transit 6")
        page.locator("#timing-index").press("End")
        expect(page.locator("#timing-next")).to_be_disabled()

        page.locator("#method-timing").press("ArrowLeft")
        page.click("#mask-star")
        target = page.locator("#image-pick")
        target.click(position={"x": 8, "y": 8})
        expect(page.locator("#finder-ring")).to_be_hidden()
        expect(page.locator("#image-feedback")).to_contain_text("Try")
        page.click("#mask-star")
        page.click("#mask-star")
        for key in ["ArrowRight", "ArrowRight", "ArrowDown", "Enter"]:
            target.press(key)
        expect(page.locator("#image-feedback")).to_contain_text("You found PDS 70 b")
        expect(page.locator("#finder-ring")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.click("#play .next-method")
        expect(page.locator("#method-timing")).to_have_attribute("aria-pressed", "true")
        page.locator("#method-timing").press("Home")
        expect(page.locator("#method-transit")).to_have_attribute("aria-pressed", "true")
    finally:
        if viewport:
            page.set_viewport_size(viewport)
