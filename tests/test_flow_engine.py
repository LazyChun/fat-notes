"""流程引擎：解析、校验、变量传递和分支执行。不启动宿主。"""

import unittest

from support import make_flow, make_line, make_node, make_param

from engine.BlockFlowEngine import BlockFlowEngine
from engine.flow.core.parser import FlowParser
from engine.flow.core.models import ExecutionStatus
from engine.flow.context.execution_context import ExecutionContext, NodeOutput
from engine.flow.context.scope import Scope
from engine.flow.context.variable_manager import VariableManager


def _start_text_end_flow(text: str = "hello {{name}}"):
    start = make_node(
        "start",
        "start",
        in_params=[make_param("p-name", "name", "FatNotes")],
        out_params=[make_param("p-name", "name")],
    )
    text_node = make_node(
        "text",
        "text",
        in_params=[
            make_param(
                "p-in-name",
                "name",
                var_ref={"paramId": "p-name", "varType": "flow", "nodeId": "start"},
            )
        ],
        out_params=[make_param("p-out", "output")],
        arrJoin=",",
        text=text,
    )
    end = make_node(
        "end",
        "end",
        in_params=[
            make_param(
                "p-end",
                "result",
                var_ref={"paramId": "p-out", "varType": "flow", "nodeId": "text"},
            )
        ],
    )
    return make_flow(
        [start, text_node, end],
        [
            make_line("l1", "start", "text"),
            make_line("l2", "text", "end"),
        ],
    )


class FlowParserTest(unittest.TestCase):
    def setUp(self) -> None:
        self.parser = FlowParser()

    def test_valid_linear_flow(self) -> None:
        flow = _start_text_end_flow()
        graph = self.parser.parse(flow)
        result = self.parser.validate(flow)
        self.assertTrue(result.valid, result.errors)
        self.assertEqual(graph.start_nodes, ["start"])
        self.assertEqual(graph.end_nodes, ["end"])
        self.assertEqual(graph.topological_order[0], "start")
        self.assertEqual(graph.topological_order[-1], "end")

    def test_missing_start_and_end(self) -> None:
        flow = make_flow([make_node("text", "text", arrJoin=",", text="x")], [])
        result = self.parser.validate(flow)
        self.assertFalse(result.valid)
        self.assertTrue(any("start node" in err for err in result.errors))
        self.assertTrue(any("end node" in err for err in result.errors))

    def test_cycle_is_rejected(self) -> None:
        flow = make_flow(
            [
                make_node("start", "start"),
                make_node("a", "text", arrJoin=",", text="a"),
                make_node("b", "text", arrJoin=",", text="b"),
                make_node("end", "end"),
            ],
            [
                make_line("l1", "start", "a"),
                make_line("l2", "a", "b"),
                make_line("l3", "b", "a"),
                make_line("l4", "b", "end"),
            ],
        )
        with self.assertRaises(Exception):
            self.parser.parse(flow)
        result = self.parser.validate(flow)
        self.assertFalse(result.valid)
        self.assertTrue(any("cycle" in err.lower() for err in result.errors))

    def test_line_to_missing_node(self) -> None:
        flow = make_flow(
            [make_node("start", "start"), make_node("end", "end")],
            [make_line("l1", "start", "missing")],
        )
        result = self.parser.validate(flow)
        self.assertFalse(result.valid)
        self.assertTrue(any("non-existent target" in err for err in result.errors))


class VariableResolutionTest(unittest.TestCase):
    def test_scope_priority_prefers_loop_then_flow(self) -> None:
        manager = VariableManager()
        manager.set("name", "flow", Scope.FLOW)
        manager.set("name", "page", Scope.PAGE)
        self.assertEqual(manager.get("name"), "flow")
        manager.push_scope(Scope.LOOP)
        manager.set("name", "loop", Scope.LOOP)
        self.assertEqual(manager.get("name"), "loop")

    def test_inline_and_var_ref_resolution(self) -> None:
        flow = _start_text_end_flow()
        parser = FlowParser()
        graph = parser.parse(flow)
        context = ExecutionContext("s1", flow, graph, inputs={"name": "Ada"})
        context.set_node_output(
            "start",
            NodeOutput(
                status=ExecutionStatus.SUCCESS,
                outputs={"name": "Ada", "p-name": "Ada"},
            ),
        )
        self.assertEqual(context.resolve_value("${start.name}"), "Ada")
        resolved = context.resolve_var_ref(
            {"paramId": "p-name", "varType": "flow", "nodeId": "start"}
        )
        self.assertEqual(resolved, "Ada")
        context.set_variable("sessionId", "s1", Scope.SYSTEM)
        self.assertEqual(
            context.resolve_var_ref({"paramId": "sessionId", "varType": "system"}),
            "s1",
        )


class FlowEngineExecuteTest(unittest.IsolatedAsyncioTestCase):
    async def test_start_text_end_renders_input(self) -> None:
        engine = BlockFlowEngine()
        result = await engine.execute(_start_text_end_flow(), inputs={"name": "Ada"})
        self.assertTrue(result.success, result.error)
        self.assertEqual(result.outputs.get("result"), "hello Ada")
        self.assertEqual(result.execution_path, ["start", "text", "end"])

    async def test_invalid_flow_returns_error(self) -> None:
        engine = BlockFlowEngine()
        flow = make_flow([make_node("text", "text", arrJoin=",", text="x")], [])
        result = await engine.execute(flow)
        self.assertFalse(result.success)
        self.assertTrue(result.error)

    async def test_if_branch_selects_matching_path(self) -> None:
        start = make_node(
            "start",
            "start",
            in_params=[make_param("p-score", "score", "90")],
        )
        if_node = make_node(
            "if",
            "if",
            in_params=[
                make_param(
                    "p-if-score",
                    "score",
                    var_ref={"paramId": "p-score", "varType": "flow", "nodeId": "start"},
                )
            ],
            dots=[
                {"id": "dot-pass", "position": "right", "refId": "cond-pass", "refType": "ifCondition"},
                {"id": "dot-else", "position": "bottom", "refId": "else", "refType": "ifCondition"},
            ],
            conditions=[
                {
                    "id": "cond-pass",
                    "logicOperation": "and",
                    "items": [
                        {
                            "id": "item-1",
                            "operation": "greaterOrEqual",
                            "value": "$score",
                            "compareValue": "60",
                        }
                    ],
                }
            ],
        )
        pass_text = make_node(
            "pass",
            "text",
            arrJoin=",",
            text="pass",
            out_params=[make_param("p-pass", "output")],
        )
        fail_text = make_node(
            "fail",
            "text",
            arrJoin=",",
            text="fail",
            out_params=[make_param("p-fail", "output")],
        )
        end = make_node(
            "end",
            "end",
            in_params=[
                make_param(
                    "p-end-pass",
                    "passText",
                    var_ref={"paramId": "p-pass", "varType": "flow", "nodeId": "pass"},
                ),
                make_param(
                    "p-end-fail",
                    "failText",
                    var_ref={"paramId": "p-fail", "varType": "flow", "nodeId": "fail"},
                ),
            ],
        )
        flow = make_flow(
            [start, if_node, pass_text, fail_text, end],
            [
                make_line("l1", "start", "if"),
                make_line("l2", "if", "pass", from_dot_id="dot-pass"),
                make_line("l3", "if", "fail", from_dot_id="dot-else"),
                make_line("l4", "pass", "end"),
                make_line("l5", "fail", "end"),
            ],
        )
        engine = BlockFlowEngine()
        high = await engine.execute(flow, inputs={"score": "90"})
        self.assertTrue(high.success, high.error)
        self.assertEqual(high.outputs.get("passText"), "pass")
        self.assertIsNone(high.outputs.get("failText"))

        low = await engine.execute(flow, inputs={"score": "12"})
        self.assertTrue(low.success, low.error)
        self.assertEqual(low.outputs.get("failText"), "fail")
        self.assertIsNone(low.outputs.get("passText"))

    async def test_python_code_node_returns_ret(self) -> None:
        start = make_node("start", "start")
        code = make_node(
            "code",
            "code",
            codeType="python",
            code="ret = {'sum': int(params['a']) + int(params['b'])}\n",
            in_params=[
                make_param("p-a", "a", "2", data_type="number"),
                make_param("p-b", "b", "3", data_type="number"),
            ],
            out_params=[make_param("p-sum", "sum", data_type="number")],
        )
        end = make_node(
            "end",
            "end",
            in_params=[
                make_param(
                    "p-end",
                    "sum",
                    var_ref={"paramId": "p-sum", "varType": "flow", "nodeId": "code"},
                )
            ],
        )
        flow = make_flow(
            [start, code, end],
            [make_line("l1", "start", "code"), make_line("l2", "code", "end")],
        )
        result = await BlockFlowEngine().execute(flow)
        self.assertTrue(result.success, result.error)
        self.assertEqual(result.outputs.get("sum"), 5)

    async def test_python_code_node_blocks_os_import(self) -> None:
        start = make_node("start", "start")
        code = make_node(
            "code",
            "code",
            codeType="python",
            code="import os\nret = {'cwd': os.getcwd()}\n",
        )
        end = make_node("end", "end")
        flow = make_flow(
            [start, code, end],
            [make_line("l1", "start", "code"), make_line("l2", "code", "end")],
        )
        result = await BlockFlowEngine().execute(flow)
        self.assertFalse(result.success)
        self.assertTrue(result.error)
