"""搜索匹配、查询过滤 SQL 片段、时间粒度和插件版本范围。"""

import unittest

from support import SRC_DIR  # noqa: F401

from d_types.QueryInput import Filter
from services.searchService.extensionFeatureMatch import (
    keyword_hit,
    safe_regex_match,
    select_features,
)
from services.searchService.pinyinMatch import pinyin_hit
from utils import db
from utils import time as time_utils
from utils.extensionCatalog.semver import parse_version, satisfies


class SearchMatchTest(unittest.TestCase):
    def test_safe_regex_match_is_case_insensitive(self) -> None:
        self.assertTrue(safe_regex_match(r"趋势图|折线图", "打开趋势图"))
        self.assertTrue(safe_regex_match(r"trend\s*chart", "Trend Chart"))
        self.assertFalse(safe_regex_match(r"趋势图", "饼图"))
        self.assertFalse(safe_regex_match("", "趋势图"))
        self.assertFalse(safe_regex_match("(", "趋势图"))

    def test_select_features_prefers_regex_hits(self) -> None:
        features = [
            {"id": "trend", "name": "趋势图", "description": "折线", "match": "趋势图|折线"},
            {"id": "pie", "name": "饼图", "description": "占比", "match": "饼图"},
        ]
        hits = select_features(features, "画一张趋势图", text_hit=False)
        self.assertEqual([item["id"] for item in hits], ["trend"])
        all_features = select_features(features, "Fat Charts", text_hit=True)
        self.assertEqual([item["id"] for item in all_features], ["trend", "pie"])
        self.assertIsNone(select_features(features, "无关词", text_hit=False))

    def test_pinyin_and_keyword_hit(self) -> None:
        self.assertEqual(pinyin_hit("百分比", "baifenbi"), "prefix")
        self.assertEqual(pinyin_hit("百分比", "bfb"), "prefix")
        self.assertTrue(keyword_hit('["百分比", "ratio"]', "bfb"))
        self.assertFalse(keyword_hit('["百分比"]', "xyz"))


class QueryFilterTest(unittest.TestCase):
    def test_equal_and_in_filters_use_bound_params(self) -> None:
        params: list = []
        single = db.get_filters_where_clause(
            [Filter(id="f1", keyword="city", operator="equal", value="上海")],
            params,
        )
        self.assertEqual(single, ["city = ?"])
        self.assertEqual(params, ["上海"])

        params = []
        multi = db.get_filters_where_clause(
            [
                Filter(
                    id="f2",
                    keyword="city",
                    operator="equal",
                    value=f"上海{db.FILTER_VALUES_SPLIT}北京",
                )
            ],
            params,
        )
        self.assertEqual(multi, ["city IN (?, ?)"])
        self.assertEqual(params, ["上海", "北京"])

    def test_contain_and_between_filters(self) -> None:
        params: list = []
        clauses = db.get_filters_where_clause(
            [
                Filter(id="f3", keyword="name", operator="contain", value="fat"),
                Filter(
                    id="f4",
                    keyword="score",
                    operator="between",
                    value=f"10{db.FILTER_VALUES_SPLIT}20",
                ),
            ],
            params,
        )
        self.assertEqual(clauses, ["name LIKE ?", "score BETWEEN ? AND ?"])
        self.assertEqual(params, ["%fat%", "10", "20"])


class TimeAndSemverTest(unittest.TestCase):
    def test_granularity_buckets(self) -> None:
        self.assertEqual(
            time_utils.get_granularity("2026-01-01 00:00:00", "2026-01-01 00:20:00"),
            15 * 1000,
        )
        self.assertEqual(
            time_utils.get_granularity("2026-01-01 00:00:00", "2026-01-02 00:00:00"),
            10 * 60 * 1000,
        )
        self.assertEqual(time_utils.get_time_ms(2, "h"), 2 * 60 * 60 * 1000)
        self.assertIsNone(time_utils.get_time_ms(1, "unknown"))

    def test_semver_satisfies_plugin_engine_range(self) -> None:
        self.assertEqual(parse_version("v0.1.4"), (0, 1, 4))
        self.assertTrue(satisfies("0.1.4", ">=0.1.0"))
        self.assertTrue(satisfies("0.1.4", "^0.1.0"))
        self.assertFalse(satisfies("0.2.0", "^0.1.0"))
        self.assertTrue(satisfies("1.2.3", "*"))
        self.assertTrue(satisfies("0.1.4", ">=0.1.0 || >=1.0.0"))
