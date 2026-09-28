import asyncio
import threading
from typing import Any, Awaitable, Callable, Optional, Tuple, TypeVar
from locales import t as i18n_t

T = TypeVar("T")


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _parse_browser_spec(open_type: str, custom_open_type: str) -> Tuple[str, str, bool]:
    if open_type != "custom":
        return "chromium", "", False

    c = _norm_str(custom_open_type).lower()
    headless = "headless" in c

    if any(k in c for k in ("edge", "msedge")):
        return "chromium", "msedge", headless
    if any(k in c for k in ("chrome", "chromium")):
        return "chromium", "chrome", headless
    if any(k in c for k in ("firefox", "ff")):
        return "firefox", "", headless
    if any(k in c for k in ("webkit", "safari")):
        return "webkit", "", headless
    if headless:
        return "chromium", "", True
    return "chromium", "", False


class PlaywrightDriver:
    def __init__(self) -> None:
        self._thread: Optional[threading.Thread] = None
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self._loop_ready = threading.Event()

        self._playwright: Any = None
        self._browser: Any = None
        self._context: Any = None
        self._page: Any = None

    def _ensure_thread(self) -> None:
        if self._thread and self._thread.is_alive() and self._loop is not None:
            return

        def _runner() -> None:
            import sys

            if sys.platform == "win32":
                asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            self._loop = loop
            self._loop_ready.set()
            loop.run_forever()

        self._loop_ready.clear()
        self._thread = threading.Thread(target=_runner, name="PlaywrightDriverLoop", daemon=True)
        self._thread.start()
        self._loop_ready.wait(timeout=10)
        if self._loop is None:
            raise RuntimeError(i18n_t("errors.failed_to_start_playwright_driver_loop"))

    async def _call(self, coro: Awaitable[T]) -> T:
        self._ensure_thread()
        assert self._loop is not None
        fut = asyncio.run_coroutine_threadsafe(coro, self._loop)
        return await asyncio.wrap_future(fut)

    async def ensure_page(self, open_type: str, custom_open_type: str) -> None:
        async def _start() -> None:
            if self._page is not None:
                return

            from playwright.async_api import async_playwright

            browser_type_name, channel, headless = _parse_browser_spec(open_type, _norm_str(custom_open_type))
            p = await async_playwright().start()

            if browser_type_name == "firefox":
                browser_app = p.firefox
            elif browser_type_name == "webkit":
                browser_app = p.webkit
            else:
                browser_app = p.chromium

            launch_candidates: list[dict[str, Any]] = []
            if browser_type_name == "chromium" and not channel:
                launch_candidates.append({"headless": headless, "channel": "msedge"})
                launch_candidates.append({"headless": headless, "channel": "chrome"})
            if browser_type_name == "chromium" and channel:
                launch_candidates.append({"headless": headless, "channel": channel})
                alt = "chrome" if channel == "msedge" else "msedge" if channel == "chrome" else ""
                if alt:
                    launch_candidates.append({"headless": headless, "channel": alt})
                launch_candidates.append({"headless": headless})
            else:
                base_opts: dict[str, Any] = {"headless": headless}
                if channel:
                    base_opts["channel"] = channel
                launch_candidates.append(base_opts)

            last_err: Exception | None = None
            browser = None
            for opts in launch_candidates:
                try:
                    browser = await browser_app.launch(**opts)
                    last_err = None
                    break
                except Exception as e:
                    last_err = e

            if browser is None:
                assert last_err is not None
                raise last_err

            context = await browser.new_context()
            page = await context.new_page()

            self._playwright = p
            self._browser = browser
            self._context = context
            self._page = page

        await self._call(_start())

    async def run(self, fn: Callable[[Any], Awaitable[T]]) -> T:
        async def _run() -> T:
            if self._page is None:
                raise RuntimeError(i18n_t("errors.browser_driver_not_initialized"))
            return await fn(self._page)

        return await self._call(_run())

    async def close_all(self) -> None:
        async def _close() -> None:
            if self._context is None:
                return

            try:
                for p in list(getattr(self._context, "pages", []) or []):
                    try:
                        await p.close()
                    except Exception:
                        pass
            finally:
                try:
                    if self._browser is not None:
                        await self._browser.close()
                finally:
                    try:
                        if self._playwright is not None:
                            await self._playwright.stop()
                    finally:
                        self._playwright = None
                        self._browser = None
                        self._context = None
                        self._page = None

        await self._call(_close())
