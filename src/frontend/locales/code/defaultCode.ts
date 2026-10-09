/**
 * 代码节点默认示例，供语言包与节点初始化共用。
 *
 * @author By AICode
 * @date 2026-10-09
 */

// JavaScript 代码节点默认示例 - By AICode
export const DEFAULT_CODE_JAVASCRIPT = `// 在这里，您可以通过 'params'  获取节点中的输入变量，并通过 'ret' 输出结果
// 'params' 已经被正确地注入到环境中
// 下面是一个示例，获取节点输入中参数名为'input'的值：
// const input = params.input; 
// 下面是一个示例，输出一个包含多种数据类型的 'ret' 对象：
// const ret = { "name": '小明', "hobbies": ["看书", "旅游"] };

async function main({ params }: Args): Promise<Output> {
    // 构建输出对象
    const ret = {
        "key0": params.input + params.input, // 拼接两次入参 input 的值
        "key1": ["hello", "world"], // 输出一个数组
        "key2": { // 输出一个Object
            "key21": "hi",
        },
    };

    return ret;
}`;

// Python 代码节点默认示例 - By AICode
export const DEFAULT_CODE_PYTHON = `# 在这里，您可以通过 'args'  获取节点中的输入变量，并通过 'ret' 输出结果
# 'args' 已经被正确地注入到环境中
# 下面是一个示例，首先获取节点的全部输入参数params，其次获取其中参数名为'input'的值：
# params = args.params; 
# input = params['input'];
# 下面是一个示例，输出一个包含多种数据类型的 'ret' 对象：
# ret: Output =  { "name": '小明', "hobbies": ["看书", "旅游"] };

async def main(args: Args) -> Output:
    params = args.params
    # 构建输出对象
    ret: Output = {
        "key0": params['input'] + params['input'], # 拼接两次入参 input 的值
        "key1": ["hello", "world"],  # 输出一个数组
        "key2": { # 输出一个Object 
            "key21": "hi"
        },
    }
    return ret`;

const PLACEHOLDER_CODES = new Set([
  "flow.code.defaultCode",
  "flow.code.defaultCode.javascript",
  "flow.code.defaultCode.python",
]);

// 判断代码是否仍是未翻译的文案 key - By AICode
export const isPlaceholderCode = (code?: string) => {
  const text = (code || "").trim();
  return !text || PLACEHOLDER_CODES.has(text);
};

// 取代码节点默认示例，语言包缺失时回退到内置模板 - By AICode
export const resolveDefaultCode = (
  codeType: string | undefined,
  i18nText: (key: string) => string,
) => {
  const type = codeType === "python" ? "python" : "javascript";
  const key = `flow.code.defaultCode.${type}`;
  const translated = i18nText(key);
  if (translated && !PLACEHOLDER_CODES.has(translated.trim())) {
    return translated;
  }
  return type === "python" ? DEFAULT_CODE_PYTHON : DEFAULT_CODE_JAVASCRIPT;
};
