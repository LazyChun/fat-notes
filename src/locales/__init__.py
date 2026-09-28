"""按请求语言翻译后台文案。

翻译文件用 python-i18n 加载（locales/errors.<locale>.yml）。
语言放在 contextvar 里，每次 t() 把 locale 传给 python-i18n，避免并发请求互相覆盖。
"""
from __future__ import annotations

import os
import sys
from contextvars import ContextVar, Token
from typing import Optional

import i18n
from i18n import resource_loader

DEFAULT_LOCALE = "zh_CN"
SUPPORTED_LOCALES = ("zh_CN", "en_US")

_locale: ContextVar[str] = ContextVar("fat_notes_locale", default=DEFAULT_LOCALE)
_ready = False


def _locales_dir() -> str:
    here = os.path.dirname(os.path.abspath(__file__))
    if os.path.isfile(os.path.join(here, "errors.zh_CN.yml")):
        return here
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        bundled = os.path.join(meipass, "locales")
        if os.path.isdir(bundled):
            return bundled
    return here


def normalize_locale(raw: Optional[str]) -> str:
    """把 X-Locale / Accept-Language 收成 zh_CN 或 en_US。"""
    if not raw:
        return DEFAULT_LOCALE
    text = str(raw).strip()
    if not text:
        return DEFAULT_LOCALE
    text = text.split(",")[0].split(";")[0].strip().replace("-", "_")
    lower = text.lower()
    if lower.startswith("en"):
        return "en_US"
    if lower.startswith("zh"):
        return "zh_CN"
    return DEFAULT_LOCALE


def get_locale() -> str:
    return _locale.get()


def bind_locale(raw: Optional[str]) -> Token:
    return _locale.set(normalize_locale(raw))


def reset_locale(token: Token) -> None:
    _locale.reset(token)


def setup() -> None:
    """加载 yaml 语言包。重复调用无副作用。"""
    global _ready
    if _ready:
        return
    directory = _locales_dir()
    i18n.set("file_format", "yml")
    i18n.set("filename_format", "{namespace}.{locale}.{format}")
    i18n.set("locale", DEFAULT_LOCALE)
    i18n.set("fallback", DEFAULT_LOCALE)
    i18n.set("available_locales", list(SUPPORTED_LOCALES))
    i18n.set("error_on_missing_translation", False)
    i18n.set("error_on_missing_placeholder", False)
    i18n.set("encoding", "utf-8")
    if directory not in i18n.load_path:
        i18n.load_path.append(directory)
    resource_loader.init_loaders()
    for locale in SUPPORTED_LOCALES:
        resource_loader.load_directory(directory, locale)
    _ready = True


def t(key: str, **kwargs) -> str:
    """翻译一条文案。key 形如 errors.database_not_found，占位符用 %{detail}。"""
    if not isinstance(key, str) or key == "":
        return key
    setup()
    return i18n.t(key, locale=get_locale(), **kwargs)


setup()
