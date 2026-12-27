"""ISLAND_BROWSER selects a Playwright engine. Executable paths are optional."""
import os

def launch(playwright):
    browser = os.getenv("ISLAND_BROWSER", "chromium")
    if browser == "webkit":
        return playwright.webkit.launch(executable_path=os.getenv("WEBKIT"))
    if browser == "firefox":
        return playwright.firefox.launch(executable_path=os.getenv("FIREFOX"))
    if browser != "chromium":
        raise ValueError(browser)
    if os.getenv("ISLAND_NATIVE")=="1":
        return playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"),headless=False)
    return playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
