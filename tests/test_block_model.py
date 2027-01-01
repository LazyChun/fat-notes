"""块模型：规范化、嵌套容器、克隆和维度识别。"""

import unittest

from support import SRC_DIR  # noqa: F401  把 src 加入 sys.path

from utils import block as block_utils


def _markdown(block_id: str, title: str = "笔记") -> dict:
    return {
        "id": block_id,
        "type": "markdown",
        "title": title,
        "options": {"markdown": {"content": "hello"}},
    }


class BlockModelTest(unittest.TestCase):
    def test_normalize_fills_missing_option_dicts(self) -> None:
        board = {
            "id": "board-1",
            "blocks": [
                {"id": "b1", "type": "text"},
                "skip-me",
            ],
        }
        normalized = block_utils.normalize_board(board)
        block = normalized["blocks"][0]
        self.assertEqual(block["options"], {})
        self.assertEqual(block["commonOptions"], {})
        self.assertEqual(block["reqParams"], {})
        self.assertEqual(normalized["blocks"][1], "skip-me")

    def test_nested_group_descendants(self) -> None:
        inner = _markdown("inner")
        group = {
            "id": "group-1",
            "type": "group",
            "options": {
                "group": {
                    "box": {
                        "id": "box-1",
                        "blocks": [{"id": "inner"}],
                    }
                }
            },
        }
        tabs = {
            "id": "tabs-1",
            "type": "tabs",
            "options": {
                "tabs": {
                    "boxs": [
                        {"id": "tab-a", "blocks": [{"id": "group-1"}]},
                    ]
                }
            },
        }
        all_blocks = [tabs, group, inner]
        self.assertEqual(block_utils.get_child_block_ids(group), ["inner"])
        self.assertEqual(
            block_utils.get_all_descendant_block_ids(all_blocks, tabs),
            ["group-1", "inner"],
        )

    def test_clone_rewrites_ids_and_nested_refs(self) -> None:
        group = {
            "id": "group-1",
            "type": "group",
            "options": {"group": {"box": {"id": "box-1", "blocks": [{"id": "md-1"}]}}},
        }
        markdown = _markdown("md-1")
        cloned = block_utils.clone_blocks([group, markdown])
        cloned_ids = {item["id"] for item in cloned}
        self.assertNotIn("group-1", cloned_ids)
        self.assertNotIn("md-1", cloned_ids)
        cloned_group = next(item for item in cloned if item["type"] == "group")
        child_id = cloned_group["options"]["group"]["box"]["blocks"][0]["id"]
        self.assertIn(child_id, cloned_ids)
        self.assertNotEqual(child_id, "md-1")

    def test_time_filter_and_variable_dimensions(self) -> None:
        time_filter = {"id": "tf", "type": "timeFilter"}
        variable = {
            "id": "var",
            "type": "variable",
            "options": {"variable": {"items": [{"id": "city"}]}},
        }
        chart = {
            "id": "chart",
            "type": "trend",
            "reqParams": {
                "queries": [
                    {
                        "id": "q1",
                        "type": "query",
                        "dataConfig": {
                            "funcs": [
                                {
                                    "dimensionsType": "custom",
                                    "dimensions": [{"dsColumnId": "region"}],
                                }
                            ]
                        },
                    }
                ]
            },
        }
        self.assertTrue(block_utils.is_block_dimension(time_filter, "[time]"))
        self.assertTrue(block_utils.is_block_dimension(variable, "city"))
        self.assertTrue(block_utils.is_block_dimension(chart, "region"))
        self.assertFalse(block_utils.is_block_dimension(chart, "missing"))
        self.assertTrue(block_utils.is_chart_block("trend"))
        self.assertFalse(block_utils.is_chart_block("markdown"))

    def test_flow_from_etl_block(self) -> None:
        block = {
            "id": "etl",
            "type": "etlDag",
            "options": {"etlDag": {"etlFlow": {"id": "flow-1", "nodes": []}}},
        }
        flow = block_utils.get_flow_from_block(block)
        self.assertEqual(flow["id"], "flow-1")
        self.assertIsNone(block_utils.get_flow_from_block(_markdown("md")))
