/**
 * 代码节点默认示例文案。
 *
 * @author By AICode
 * @date 2026-10-09
 */
import {
  DEFAULT_CODE_JAVASCRIPT,
  DEFAULT_CODE_PYTHON,
} from "./defaultCode";

export default {
  "flow.code.defaultCode.javascript": DEFAULT_CODE_JAVASCRIPT,
  "flow.code.defaultCode.python": DEFAULT_CODE_PYTHON,
  "flow.code.defaultCode": DEFAULT_CODE_JAVASCRIPT,
  "flow.code.ai.generate": "AI 生成",
  "flow.code.ai.title": "AI 生成代码",
  "flow.code.ai.hint":
    "按当前语言生成或修改编辑器里的代码。应用到编辑器后，关闭编辑器时保存到节点。",
  "flow.code.ai.placeholder": "例如：把 input 转成大写，并返回原文本和长度",
  "flow.code.ai.action": "生成",
  "flow.code.ai.apply": "应用到编辑器",
  "flow.code.ai.needPrompt": "请输入代码要求",
  "flow.code.ai.noModel": "请先在 AI 设置中添加模型",
  "flow.code.ai.applied": "已写入编辑器",
  "flow.code.ai.empty": "描述要求后点击生成",
  "flow.code.ai.summary": "说明",
  "flow.code.ai.language": "语言",
  "flow.code.ai.inputs": "输入参数",
  "flow.code.ai.none": "无",
  "flow.code.ai.langChanged": "语言已切换，请重新生成",
  "flow.code.ai.title.block": "AI 生成代码",
  "flow.code.ai.hint.block":
    "按当前语言生成或修改代码。return 的字段会成为联动出参，应用到编辑器后自动保存。",
  "flow.code.ai.placeholder.block": "例如：把 name 转成大写，并返回原文本和长度",
  "flow.code.ai.title.terminal": "AI 生成命令",
  "flow.code.ai.hint.terminal":
    "按当前 Shell 生成或修改命令。联动变量写成 $变量名，应用到编辑器后自动保存。",
  "flow.code.ai.placeholder.terminal": "例如：列出当前目录下的文件名",
};
