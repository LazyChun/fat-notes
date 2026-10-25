/**
 * Default sample code for the workflow code node.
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
  "flow.code.ai.generate": "AI generate",
  "flow.code.ai.title": "Generate code with AI",
  "flow.code.ai.hint":
    "Generates or edits the code in the current language. Apply writes it into the editor; it is saved to the node when you close the editor.",
  "flow.code.ai.placeholder":
    "e.g. Uppercase input and return the original text and its length",
  "flow.code.ai.action": "Generate",
  "flow.code.ai.apply": "Apply to editor",
  "flow.code.ai.needPrompt": "Enter what the code should do",
  "flow.code.ai.noModel": "Add a model in AI settings first",
  "flow.code.ai.applied": "Written to the editor",
  "flow.code.ai.empty": "Describe the change, then generate",
  "flow.code.ai.summary": "Summary",
  "flow.code.ai.language": "Language",
  "flow.code.ai.inputs": "Inputs",
  "flow.code.ai.none": "None",
  "flow.code.ai.langChanged": "Language changed. Generate again.",
  "flow.code.ai.title.block": "Generate code with AI",
  "flow.code.ai.hint.block":
    "Generates or edits code in the current language. Fields returned become linked outputs, and applying saves them into the editor.",
  "flow.code.ai.placeholder.block":
    "e.g. Uppercase name and return the original text and its length",
  "flow.code.ai.title.terminal": "Generate a command with AI",
  "flow.code.ai.hint.terminal":
    "Generates or edits the command for the current shell. Write linked variables as $name. Applying saves it into the editor.",
  "flow.code.ai.placeholder.terminal": "e.g. List the file names in the working directory",
};
