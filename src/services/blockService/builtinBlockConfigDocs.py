"""宿主内置卡片的配置说明。

字段与 src/frontend/models/blockOptions.d.ts、block.d.ts 对齐。
插件卡片不写在这里，由插件 registerBlockType 时带上 configDoc，再同步进来。
"""

from typing import Any, Dict, List, Optional


def _field(
    path: str,
    name: str,
    data_type: str,
    description: str,
    enum: Optional[List[Any]] = None,
    default: Any = None,
    required: bool = False,
) -> Dict[str, Any]:
    item: Dict[str, Any] = {
        "path": path,
        "name": name,
        "dataType": data_type,
        "description": description,
    }
    if enum is not None:
        item["enum"] = list(enum)
    if default is not None:
        item["default"] = default
    if required:
        item["required"] = True
    return item


def _section(
    key: str,
    description: str,
    fields: Optional[List[Dict[str, Any]]] = None,
    example: Any = None,
) -> Dict[str, Any]:
    item: Dict[str, Any] = {"key": key, "description": description}
    if fields:
        item["fields"] = fields
    if example is not None:
        item["example"] = example
    return item


def _card(
    type_id: str,
    title: str,
    summary: str,
    category: str,
    sections: List[Dict[str, Any]],
    keywords: Optional[List[str]] = None,
    layout: Optional[Dict[str, Any]] = None,
    notes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    doc: Dict[str, Any] = {
        "type": type_id,
        "title": title,
        "summary": summary,
        "category": category,
        "keywords": keywords or [],
        "sections": sections,
        "source": "system",
    }
    if layout:
        doc["layout"] = layout
    if notes:
        doc["notes"] = notes
    return doc


_EMPTY_BOX = {"id": "box", "blocks": []}

_NO_QUERY = _section(
    "reqParams",
    "这个卡片不查询数据源。创建时请求参数传 queries 空数组。",
    example={"queries": []},
)

_CHART_QUERY = _section(
    "reqParams",
    "数据查询。没有现成数据源时 queries 留空数组，卡片先显示空态。"
    "不要为了猜测查询格式去读本地文件。",
    fields=[
        _field("queries", "查询列表", "array", "每项是一条查询。没有数据源时传空数组"),
        _field("queries[].id", "查询ID", "string", "同一张卡片内唯一"),
        _field("queries[].refId", "引用标识", "string", "A、B、C 这种短标识"),
        _field(
            "queries[].type",
            "查询类型",
            "string",
            "query 查数据源，expression 用表达式",
            enum=["query", "expression"],
            default="query",
        ),
        _field(
            "queries[].queryMode",
            "查询模式",
            "string",
            "metric 按指标，table 按数据表的名称列和值列",
            enum=["metric", "table", "none"],
            default="metric",
        ),
        _field("queries[].show", "是否显示", "boolean", "是否画出这条查询", default=True),
        _field("queries[].dbSource", "数据源ID", "string", "数据源 id。表达式查询时这里写表达式"),
        _field("queries[].dataConfig.dsTableId", "数据项", "string", "数据源里的表或指标 id"),
        _field(
            "queries[].dataConfig.queryType",
            "时间范围",
            "string",
            "range 为区间，instant 为瞬时",
            enum=["range", "instant"],
        ),
        _field(
            "queries[].tableConfig.nameColId",
            "名称列",
            "string",
            "queryMode 为 table 时，作为横轴或名称的列 id",
        ),
        _field(
            "queries[].tableConfig.valueColId",
            "值列",
            "string",
            "queryMode 为 table 时的数值列 id",
        ),
        _field("maxDataLimit", "最大数据量", "number", "返回点数上限"),
    ],
    example={"queries": []},
)

_STYLE = _section(
    "commonOptions",
    "公共样式：背景、标题、图例、浮层、主题。可以省略，宿主会补默认值。",
    fields=[
        _field("bgColor", "背景色", "string", "十六进制颜色，可带透明度"),
        _field(
            "graphTheme",
            "图表主题",
            "string",
            "配色",
            enum=["classic", "cold", "hot"],
            default="classic",
        ),
        _field(
            "legend.position",
            "图例位置",
            "string",
            "图例放在哪一侧",
            enum=["top", "bottom", "left", "right"],
        ),
        _field("legend.style", "图例样式", "string", "list 为列表式图例"),
        _field("tooltip.show", "显示浮层", "boolean", "悬停是否提示", default=True),
        _field("showShadow", "阴影", "boolean", "是否显示卡片阴影"),
        _field("padding.all", "内边距", "number", "四边统一内边距，像素"),
        _field(
            "titleAlign",
            "标题对齐",
            "string",
            "标题水平位置",
            enum=["left", "center", "right"],
        ),
    ],
    example={"graphTheme": "classic", "tooltip": {"show": True}},
)

_CHART_LAYOUT = {
    "w": 8,
    "h": 32,
    "description": "网格单位。画布 24 列，行高 8px。x、y 是左上角，不传时从 0 开始。",
}

_CONTENT_LAYOUT = {"w": 8, "h": 16, "description": "网格单位。画布 24 列，行高 8px。"}

_FLOW = {
    "id": "flow",
    "version": "0.0.1",
    "mode": "card",
    "orient": "horizontal",
    "zoomType": "auto",
    "zoom": 100,
    "lines": [],
    "nodes": [],
}

_SHELL_NOTE = [
    "这是宿主框架上的面板，不是普通文件里的业务卡片。不要在用户的笔记文件里新建它。",
]


def _form(
    type_id: str,
    title: str,
    summary: str,
    options_key: str,
    extra_fields: List[Dict[str, Any]],
    example_body: Dict[str, Any],
    keywords: Optional[List[str]] = None,
    layout: Optional[Dict[str, Any]] = None,
    notes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    fields = [
        _field(
            f"{options_key}.varName",
            "变量名",
            "string",
            "表单取值用的变量名，只能用英文、数字和下划线",
            default="inputValue",
        ),
        _field(f"{options_key}.formItemLabel", "标签", "string", "表单项标题，可以不填"),
        _field(f"{options_key}.disabled", "禁用", "boolean", "是否不可操作"),
    ] + extra_fields
    return _card(
        type_id,
        title,
        summary,
        "form",
        [
            _section(
                "options",
                f"私有配置写在 options.{options_key}。",
                fields=fields,
                example={options_key: example_body},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=keywords or [title],
        layout=layout or {"w": 6, "h": 8, "description": "网格单位。画布 24 列，行高 8px。"},
        notes=notes,
    )


def _content(
    type_id: str,
    title: str,
    summary: str,
    options_key: str,
    fields: List[Dict[str, Any]],
    example_body: Dict[str, Any],
    keywords: Optional[List[str]] = None,
    layout: Optional[Dict[str, Any]] = None,
    category: str = "other",
    notes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    return _card(
        type_id,
        title,
        summary,
        category,
        [
            _section(
                "options",
                f"私有配置写在 options.{options_key}。",
                fields=fields,
                example={options_key: example_body},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=keywords or [title],
        layout=layout or _CONTENT_LAYOUT,
        notes=notes,
    )


def _chart(
    type_id: str,
    title: str,
    summary: str,
    options_key: str,
    fields: List[Dict[str, Any]],
    example_body: Dict[str, Any],
    keywords: Optional[List[str]] = None,
) -> Dict[str, Any]:
    return _card(
        type_id,
        title,
        summary,
        "chart",
        [
            _section(
                "options",
                f"显示配置写在 options.{options_key}，这里是图形样式，不是数据。",
                fields=fields,
                example={options_key: example_body},
            ),
            _CHART_QUERY,
            _STYLE,
        ],
        keywords=keywords or [title],
        layout=_CHART_LAYOUT,
        notes=[
            "属性是样式，请求参数是数据。没有数据源时请求参数的 queries 用空数组。",
        ],
    )


def _container(
    type_id: str,
    title: str,
    summary: str,
    category: str,
    fields: List[Dict[str, Any]],
    example: Dict[str, Any],
    keywords: Optional[List[str]] = None,
    layout: Optional[Dict[str, Any]] = None,
    notes: Optional[List[str]] = None,
) -> Dict[str, Any]:
    return _card(
        type_id,
        title,
        summary,
        category,
        [
            _section("options", "容器自己的配置。子卡片放在 box 或 boxs 里，blocks 先留空数组。", fields=fields, example=example),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=keywords or [title],
        layout=layout or {"w": 12, "h": 32, "description": "网格单位。画布 24 列，行高 8px。"},
        notes=notes,
    )


BUILTIN_BLOCK_CONFIG_DOCS: List[Dict[str, Any]] = [
    _chart(
        "line",
        "折线图",
        "内置折线、面积、柱状、虚线或散点图。流量、监控这类随时间变化的序列用插件卡片时序图 fat-charts.trend。",
        "line",
        [
            _field("line.graphType", "展示", "string", "整张图的图形", enum=["line", "area", "bar", "dash", "dot"], default="line"),
            _field("line.lineType", "折线", "string", "折线拐角", enum=["default", "smooth", "step"], default="default"),
            _field("line.showDataZoom", "数据缩放", "boolean", "是否显示底部缩放条"),
            _field("line.showSymbol", "标记点", "boolean", "是否画出数据点"),
            _field("line.lineWidth", "线宽", "number", "线宽或散点大小"),
            _field("line.queryGraphs", "序列样式", "array", "按查询 id 覆盖单条序列的 graphType、lineType、颜色"),
        ],
        {"graphType": "line", "lineType": "default", "showSymbol": True},
        keywords=["折线图", "面积图", "柱状图", "散点图", "虚线"],
    ),
    _chart(
        "pie",
        "饼图",
        "占比图，可以是饼图、环形图或玫瑰图。",
        "pie",
        [
            _field("pie.graphType", "展示", "string", "图形", enum=["pie", "ring", "rose"], default="pie"),
            _field("pie.roseType", "玫瑰图", "string", "graphType 为 rose 时生效", enum=["radius", "area"]),
            _field("pie.showLabel", "标签", "boolean", "是否显示扇区标签"),
        ],
        {"graphType": "pie", "showLabel": True},
        keywords=["饼图", "环形图", "玫瑰图", "占比"],
    ),
    _chart(
        "table",
        "列表",
        "表格。适合明细和流水，不适合画随时间变化的序列。",
        "table",
        [
            _field("table.tableSize", "尺寸", "string", "表格密度", enum=["small", "middle", "large"], default="middle"),
            _field("table.colAlign", "对齐", "string", "列对齐", enum=["left", "center", "right"], default="left"),
            _field("table.paging", "分页", "boolean", "是否分页", default=True),
            _field("table.pageSize", "每页条数", "number", "默认 10", default=10),
            _field("table.tableCols", "列", "array", "列定义。displayType 可用 text、link、bar、pie 等。没有列配置时可以先留空数组"),
        ],
        {"tableSize": "middle", "colAlign": "left", "paging": True, "pageSize": 10, "tableCols": []},
        keywords=["列表", "表格", "明细"],
    ),
    _chart(
        "radar",
        "雷达",
        "雷达图，用来对比多个维度。",
        "radar",
        [
            _field("radar.graphType", "类型", "string", "basic 基础雷达，aqi 为 AQI 样式", enum=["basic", "aqi"], default="basic"),
            _field("radar.displayMode", "展示模式", "string", "single 单组，mulit 多组", enum=["single", "mulit"], default="single"),
            _field("radar.maxValues", "最大值", "array", "按 queryId 指定各指标最大值"),
        ],
        {"graphType": "basic", "displayMode": "single", "maxValues": []},
        keywords=["雷达", "雷达图"],
    ),
    _chart(
        "heat",
        "热力图",
        "热力图，可以是基础格子或日历。",
        "heat",
        [
            _field("heat.graphType", "类型", "string", "basic 基础，calendar 日历", enum=["basic", "calendar"], default="basic"),
            _field("heat.showLabel", "标识", "boolean", "是否显示格子上的文字"),
            _field("heat.calendarOrient", "日历方向", "string", "日历热力图的方向", enum=["horizontal", "vertical"]),
            _field("heat.calendarSplitType", "日历拆分", "string", "按年、按月或不拆分", enum=["year", "month", "none"]),
            _field("heat.colorRangeType", "颜色", "string", "渐变或自定义", enum=["gradient", "custom"], default="gradient"),
        ],
        {"graphType": "basic", "showLabel": False, "colorRangeType": "gradient"},
        keywords=["热力图", "日历热力"],
    ),
    _chart(
        "candlestick",
        "K线",
        "K 线。开高低收各绑定一条查询 id。没有查询时这些 id 先留空。",
        "candlestick",
        [
            _field("candlestick.openQueryId", "开盘查询", "string", "开盘价对应的查询 id"),
            _field("candlestick.closeQueryId", "收盘查询", "string", "收盘价对应的查询 id"),
            _field("candlestick.lowQueryId", "最低查询", "string", "最低价对应的查询 id"),
            _field("candlestick.highQueryId", "最高查询", "string", "最高价对应的查询 id"),
            _field("candlestick.upColor", "阳线颜色", "string", "上涨颜色"),
            _field("candlestick.downColor", "阴线颜色", "string", "下跌颜色"),
            _field("candlestick.showLine", "连线", "boolean", "是否连接收盘点"),
            _field("candlestick.showDataZoom", "缩放", "boolean", "是否显示缩放条"),
        ],
        {"showLine": False, "showDataZoom": True, "upColor": "#ef5350", "downColor": "#26a69a"},
        keywords=["K线", "蜡烛图", "股票"],
    ),
    _content(
        "text",
        "文本",
        "纯文本。正文写在 options.text.content。",
        "text",
        [
            _field("text.content", "内容", "string", "要显示的文字"),
            _field("text.fontSize", "字号", "number", "字号，不填用默认"),
            _field("text.fontColor", "颜色", "string", "文字颜色", default="#172634"),
            _field("text.bold", "加粗", "boolean", "是否加粗", default=False),
            _field("text.italic", "斜体", "boolean", "是否斜体", default=False),
            _field("text.hAlign", "水平对齐", "string", "水平对齐", enum=["left", "center", "right"], default="center"),
            _field("text.vAlign", "垂直对齐", "string", "垂直对齐", enum=["top", "middle", "bottom"], default="middle"),
            _field("text.autoNewline", "自动换行", "boolean", "是否换行", default=True),
        ],
        {"content": "", "fontColor": "#172634", "hAlign": "center", "vAlign": "middle", "autoNewline": True},
        keywords=["文本", "文字", "标题"],
        layout={"w": 4, "h": 8, "description": "网格单位。"},
        category="office",
    ),
    _content(
        "markdown",
        "Markdown",
        "Markdown 正文。内容写在 options.markdown.content。",
        "markdown",
        [
            _field("markdown.content", "内容", "string", "Markdown 原文"),
            _field("markdown.fontSize", "字号", "number", "正文字号"),
            _field("markdown.lineHeight", "行高", "number", "行高倍数", default=1.6),
            _field("markdown.scroll", "滚动", "boolean", "内容超出时是否滚动", default=True),
            _field("markdown.openLinksInNewTab", "新窗口打开链接", "boolean", "点击链接是否新开页", default=True),
        ],
        {"content": "", "lineHeight": 1.6, "scroll": True, "openLinksInNewTab": True},
        keywords=["markdown", "文档"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
        category="office",
    ),
    _content(
        "richText",
        "富文本",
        "富文本。内容是段落节点数组，写在 options.richText.content。",
        "richText",
        [
            _field("richText.content", "内容", "array", "段落节点。每项 type 为 paragraph，children 里放 {text}"),
        ],
        {"content": [{"type": "paragraph", "children": [{"text": ""}]}]},
        keywords=["富文本", "富文本编辑"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
        category="office",
    ),
    _content(
        "pic",
        "图片",
        "图片。在线地址写 options.pic.url，本地上传用 cacheKey。",
        "pic",
        [
            _field("pic.url", "地址", "string", "在线图片 URL"),
            _field("pic.cacheKey", "缓存", "string", "上传后的缓存 key，和 url 二选一"),
            _field("pic.mode", "模式", "string", "preview 预览，decorate 修饰", enum=["preview", "decorate"], default="preview"),
            _field("pic.fit", "适配", "string", "卡片内怎么铺", enum=["contain", "cover", "fill"], default="contain"),
            _field("pic.opacity", "透明度", "number", "0 到 1", default=1),
        ],
        {"mode": "preview", "fit": "contain", "opacity": 1, "url": ""},
        keywords=["图片", "图像"],
        layout={"w": 8, "h": 32, "description": "网格单位。"},
    ),
    _content(
        "video",
        "视频",
        "视频。地址写 options.video.url。",
        "video",
        [
            _field("video.url", "地址", "string", "视频 URL"),
            _field("video.fit", "适配", "string", "contain、cover 或 fill", enum=["contain", "cover", "fill"], default="contain"),
            _field("video.autoplay", "自动播放", "boolean", "是否自动播放", default=False),
            _field("video.loop", "循环", "boolean", "是否循环", default=False),
            _field("video.muted", "静音", "boolean", "是否静音", default=False),
        ],
        {"url": "", "fit": "contain", "autoplay": False, "loop": False, "muted": False},
        keywords=["视频"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
    ),
    _content(
        "iframe",
        "IFrame",
        "内嵌网页。地址写 options.iframe.url。",
        "iframe",
        [_field("iframe.url", "地址", "string", "要嵌入的页面 URL")],
        {"url": ""},
        keywords=["iframe", "内嵌网页", "网页"],
    ),
    _content(
        "qrcode",
        "二维码",
        "二维码。内容写 options.qrcode.value。",
        "qrcode",
        [
            _field("qrcode.value", "内容", "string", "二维码里的文本或链接"),
            _field("qrcode.size", "大小", "number", "边长像素"),
            _field("qrcode.color", "前景色", "string", "码的颜色"),
            _field("qrcode.backgroundColor", "背景色", "string", "底色"),
            _field("qrcode.renderType", "渲染", "string", "canvas 或 svg", enum=["canvas", "svg"]),
        ],
        {"value": "", "renderType": "canvas"},
        keywords=["二维码"],
        layout={"w": 6, "h": 16, "description": "网格单位。"},
    ),
    _content(
        "excel",
        "Excel",
        "表格文件。本地内容用 storageType=localJson，已有文件用 file 并填写 filePath。",
        "excel",
        [
            _field("excel.storageType", "存储", "string", "localJson 内容写在卡片里，file 指向磁盘文件", enum=["localJson", "file"], default="localJson"),
            _field("excel.fileType", "格式", "string", "csv 或 xlsx", default="xlsx"),
            _field("excel.filePath", "文件路径", "string", "storageType 为 file 时的路径"),
            _field("excel.content", "内容", "string", "storageType 为 localJson 时的 JSON 字符串"),
            _field("excel.darkMode", "暗色", "boolean", "是否暗色"),
            _field("excel.dataSource", "转数据源", "object", "开启后表格同步到 SQLite，供其他图表按表查询"),
        ],
        {"storageType": "localJson", "fileType": "xlsx", "content": ""},
        keywords=["excel", "表格文件"],
        category="office",
    ),
    _content(
        "word",
        "Word",
        "Word 文档卡片。",
        "word",
        [
            _field("word.storageType", "存储", "string", "localJson 或 file", enum=["localJson", "file"], default="localJson"),
            _field("word.fileType", "格式", "string", "docx", default="docx"),
            _field("word.filePath", "文件路径", "string", "file 存储时的路径"),
            _field("word.content", "内容", "string", "localJson 时的 JSON 字符串"),
        ],
        {"storageType": "localJson", "fileType": "docx", "content": ""},
        keywords=["word", "文档"],
        category="office",
    ),
    _content(
        "ppt",
        "PPT",
        "PPT 卡片。",
        "ppt",
        [
            _field("ppt.storageType", "存储", "string", "localJson 或 file", enum=["localJson", "file"], default="localJson"),
            _field("ppt.filePath", "文件路径", "string", "file 存储时的路径"),
            _field("ppt.content", "内容", "string", "localJson 时的 JSON 字符串"),
        ],
        {"storageType": "localJson", "content": ""},
        keywords=["ppt", "幻灯片"],
        category="office",
    ),
    _content(
        "pdf",
        "PDF",
        "PDF 卡片。文件路径写在 options.pdf.filePath，也可以把内容放在 content。",
        "pdf",
        [
            _field("pdf.filePath", "文件路径", "string", "PDF 文件路径"),
            _field("pdf.content", "内容", "string", "不走文件路径时的内容"),
        ],
        {"filePath": ""},
        keywords=["pdf"],
        category="office",
    ),
    _card(
        "code",
        "代码",
        "在卡片里写 JavaScript 或 Python 并运行。",
        "window",
        [
            _section(
                "options",
                "代码写在 options.code。language 决定执行哪一段。",
                fields=[
                    _field("code.language", "语言", "string", "当前语言", enum=["javascript", "python"], default="javascript"),
                    _field("code.javascript", "JavaScript", "string", "JavaScript 源码"),
                    _field("code.python", "Python", "string", "Python 源码"),
                    _field("code.showTerminal", "终端", "boolean", "是否显示运行输出"),
                    _field("code.terminalPlacement", "终端位置", "string", "输出面板位置", enum=["right", "bottom"]),
                    _field("code.theme", "主题", "string", "编辑器主题", enum=["dark", "light"], default="dark"),
                ],
                example={"code": {"language": "javascript", "javascript": "", "python": "", "theme": "dark"}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["代码", "javascript", "python"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
    ),
    _card(
        "terminal",
        "终端",
        "在卡片里执行本机 shell。命令写在对应 shell 字段，不要把命令写到标题上。",
        "window",
        [
            _section(
                "options",
                "终端配置写在 options.terminal。",
                fields=[
                    _field("terminal.shell", "Shell", "string", "用哪种命令行", enum=["powershell", "cmd", "bash"], default="powershell"),
                    _field("terminal.powershell", "PowerShell", "string", "shell 为 powershell 时执行的命令"),
                    _field("terminal.cmd", "CMD", "string", "shell 为 cmd 时执行的命令"),
                    _field("terminal.bash", "Bash", "string", "shell 为 bash 时执行的命令"),
                    _field("terminal.cwd", "工作目录", "string", "命令的当前目录"),
                    _field("terminal.theme", "主题", "string", "dark 或 light", enum=["dark", "light"], default="dark"),
                    _field("terminal.timeout", "超时", "number", "超时秒数"),
                ],
                example={"terminal": {"shell": "powershell", "powershell": "", "theme": "dark"}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["终端", "命令行", "shell"],
        layout={"w": 12, "h": 24, "description": "网格单位。"},
    ),
    _card(
        "dbSource",
        "数据源",
        "在文件里配置一个数据源，供图表的请求参数引用。页签位置在 options.dbSource.tabsPosition。",
        "data",
        [
            _section(
                "options",
                "连接信息由数据源面板维护。创建时先给页签位置即可。",
                fields=[
                    _field("dbSource.tabsPosition", "页签位置", "string", "配置页签放哪边", enum=["left", "top", "right", "bottom"], default="left"),
                ],
                example={"dbSource": {"tabsPosition": "left"}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["数据源", "数据库"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
    ),
    _card(
        "etlDag",
        "数据加工",
        "ETL 流程图。节点先留空，让用户在卡片里编辑，不要编造节点。",
        "data",
        [
            _section(
                "options",
                "流程在 options.etlDag.etlFlow。nodes 和 lines 用空数组。",
                fields=[
                    _field("etlDag.etlFlow.nodes", "节点", "array", "加工节点，创建时留空"),
                    _field("etlDag.etlFlow.lines", "连线", "array", "节点之间的线，创建时留空"),
                    _field("etlDag.etlFlow.orient", "方向", "string", "horizontal 或 vertical", enum=["horizontal", "vertical"], default="horizontal"),
                ],
                example={"etlDag": {"etlFlow": _FLOW, "flowStyle": {}, "toolbar": {"show": True, "showMode": "hover", "position": "bottom"}}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["数据加工", "etl", "流程"],
        layout={"w": 16, "h": 40, "description": "网格单位。"},
    ),
    _card(
        "filter",
        "通用过滤器",
        "按维度、指标或自定义条件过滤其他卡片。字段列表可以先空着。",
        "filter",
        [
            _section(
                "options",
                "过滤项写在 options.filter。",
                fields=[
                    _field("filter.dsSourceId", "数据源", "string", "字段来自哪个数据源"),
                    _field("filter.dsTableId", "数据项", "string", "字段来自哪张表"),
                    _field("filter.fields", "过滤项", "array", "每一项是一个过滤控件，创建时可以是空数组"),
                    _field("filter.applyMode", "生效方式", "string", "instant 改值立即生效，manual 点应用后生效", enum=["instant", "manual"], default="instant"),
                    _field("filter.showClear", "清空按钮", "boolean", "是否显示清空", default=True),
                ],
                example={"filter": {"fields": [], "applyMode": "instant", "showClear": True}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["过滤器", "筛选"],
        layout={"w": 8, "h": 12, "description": "网格单位。"},
    ),
    _card(
        "timeFilter",
        "时间过滤器",
        "选择查询时间范围，联动其他图表。相对时间写在 relativeTime。",
        "filter",
        [
            _section(
                "options",
                "时间写在 options.timeFilter。relativeTime 有值时按相对时间重算。",
                fields=[
                    _field("timeFilter.relativeTime", "相对时间", "string", "例如最近 1 小时这类相对时间标识"),
                    _field("timeFilter.startTime", "开始", "string", "绝对开始时间"),
                    _field("timeFilter.endTime", "结束", "string", "绝对结束时间"),
                    _field("timeFilter.showAutoRefresh", "自动刷新", "boolean", "是否显示自动刷新"),
                    _field("timeFilter.showManualRefresh", "手动刷新", "boolean", "是否显示刷新按钮"),
                ],
                example={"timeFilter": {"showAutoRefresh": True, "showManualRefresh": True}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["时间过滤器", "时间范围"],
        layout={"w": 8, "h": 8, "description": "网格单位。"},
    ),
    _card(
        "variable",
        "变量",
        "定义一组可被其他卡片引用的变量。",
        "filter",
        [
            _section(
                "options",
                "变量列表在 options.variable.items。",
                fields=[
                    _field("variable.items", "变量项", "array", "变量列表，创建时可以是空数组"),
                    _field("variable.applyMode", "生效方式", "string", "instant 或 manual", enum=["instant", "manual"]),
                    _field("variable.showClear", "清空", "boolean", "是否显示清空"),
                ],
                example={"variable": {"items": [], "showClear": True}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["变量"],
        layout={"w": 6, "h": 10, "description": "网格单位。"},
    ),
    _form(
        "input",
        "输入框",
        "单行、多行、密码或数字输入。",
        "input",
        [
            _field("input.inputType", "类型", "string", "输入类型", enum=["text", "password", "number", "textarea"], default="text"),
            _field("input.placeholder", "提示", "string", "未输入时的提示"),
            _field("input.defaultValue", "默认值", "string", "初始值"),
            _field("input.maxLength", "最大长度", "number", "最多字符数"),
        ],
        {"varName": "inputValue", "inputType": "text", "placeholder": "", "defaultValue": ""},
        keywords=["输入框", "文本框"],
    ),
    _form(
        "button",
        "按钮",
        "按钮。文字写在 options.button.text。",
        "button",
        [
            _field("button.text", "文字", "string", "按钮上的字", default="Button"),
            _field("button.buttonType", "类型", "string", "default、primary、dashed、link、text"),
            _field("button.danger", "危险", "boolean", "是否危险样式"),
            _field("button.block", "撑满", "boolean", "是否占满宽度"),
            _field("button.size", "尺寸", "string", "small、middle、large", enum=["small", "middle", "large"]),
        ],
        {"varName": "button", "text": "按钮", "buttonType": "primary"},
        keywords=["按钮"],
        layout={"w": 4, "h": 6, "description": "网格单位。"},
    ),
    _form(
        "select",
        "下拉框",
        "单选下拉。选项在 options.select.options，每项含 label 和 value。",
        "select",
        [
            _field("select.placeholder", "提示", "string", "未选择时的提示"),
            _field("select.options", "选项", "array", "选项列表，项里写 label 和 value"),
            _field("select.defaultValue", "默认值", "string", "初始选中的 value"),
            _field("select.allowClear", "可清空", "boolean", "是否允许清空"),
        ],
        {"varName": "inputValue", "placeholder": "请选择", "options": [], "allowClear": True},
        keywords=["下拉框", "选择"],
    ),
    _form(
        "mulitSelect",
        "多选下拉",
        "多选下拉。默认值是数组。",
        "mulitSelect",
        [
            _field("mulitSelect.options", "选项", "array", "选项列表，项里写 label 和 value"),
            _field("mulitSelect.defaultValue", "默认值", "array", "初始选中的 value 数组"),
            _field("mulitSelect.placeholder", "提示", "string", "未选择时的提示"),
        ],
        {"varName": "inputValue", "options": [], "defaultValue": []},
        keywords=["多选", "多选下拉"],
    ),
    _form(
        "autoComplete",
        "自动完成",
        "可输入、可提示的自动完成框。选项结构和下拉框相同。",
        "autoComplete",
        [
            _field("autoComplete.options", "选项", "array", "候选项"),
            _field("autoComplete.placeholder", "提示", "string", "未输入时的提示"),
            _field("autoComplete.defaultValue", "默认值", "string", "初始文本"),
        ],
        {"varName": "inputValue", "options": [], "placeholder": ""},
        keywords=["自动完成"],
    ),
    _form(
        "cascader",
        "级联",
        "级联选择。选项是树，子节点放在 children。",
        "cascader",
        [
            _field("cascader.options", "选项树", "array", "节点含 label、value，子级放 children"),
            _field("cascader.placeholder", "提示", "string", "未选择时的提示"),
        ],
        {"varName": "inputValue", "options": []},
        keywords=["级联", "级联选择"],
    ),
    _form(
        "switch",
        "开关",
        "布尔开关。默认值是 true 或 false。",
        "switch",
        [
            _field("switch.defaultValue", "默认值", "boolean", "初始开关", default=False),
            _field("switch.size", "尺寸", "string", "small、middle、large", enum=["small", "middle", "large"]),
        ],
        {"varName": "inputValue", "defaultValue": False},
        keywords=["开关"],
        layout={"w": 4, "h": 6, "description": "网格单位。"},
    ),
    _form(
        "radio",
        "单选",
        "单选框组。选项在 options.radio.options。",
        "radio",
        [
            _field("radio.options", "选项", "array", "每项含 label 和 value"),
            _field("radio.defaultValue", "默认值", "string", "初始 value"),
        ],
        {"varName": "inputValue", "options": []},
        keywords=["单选", "单选框"],
    ),
    _form(
        "checkbox",
        "多选框",
        "多选框组。默认值是数组。",
        "checkbox",
        [
            _field("checkbox.options", "选项", "array", "每项含 label 和 value"),
            _field("checkbox.defaultValue", "默认值", "array", "初始选中的 value"),
        ],
        {"varName": "inputValue", "options": [], "defaultValue": []},
        keywords=["多选框", "复选框"],
    ),
    _form(
        "slider",
        "滑动条",
        "数值滑动条。",
        "slider",
        [
            _field("slider.min", "最小", "number", "最小值", default=0),
            _field("slider.max", "最大", "number", "最大值", default=100),
            _field("slider.step", "步长", "number", "拖动步长", default=1),
            _field("slider.defaultValue", "默认值", "number", "初始数值"),
        ],
        {"varName": "inputValue", "min": 0, "max": 100, "defaultValue": 0},
        keywords=["滑动条", "滑块"],
    ),
    _form(
        "rate",
        "评分",
        "星级评分。",
        "rate",
        [
            _field("rate.count", "星数", "number", "星星个数", default=5),
            _field("rate.allowHalf", "半星", "boolean", "是否允许半选"),
            _field("rate.defaultValue", "默认值", "number", "初始分数"),
            _field("rate.activeColor", "选中颜色", "string", "点亮的颜色"),
        ],
        {"varName": "inputValue", "count": 5, "allowHalf": False, "defaultValue": 0},
        keywords=["评分", "星星"],
    ),
    _form(
        "datePicker",
        "日期选择器",
        "日期或日期时间。",
        "datePicker",
        [
            _field("datePicker.picker", "粒度", "string", "date、week、month、quarter、year"),
            _field("datePicker.showTime", "时间", "boolean", "是否带时间"),
            _field("datePicker.format", "格式", "string", "展示格式，例如 YYYY-MM-DD"),
            _field("datePicker.defaultValue", "默认值", "string", "初始日期字符串"),
        ],
        {"varName": "inputValue", "picker": "date", "format": "YYYY-MM-DD"},
        keywords=["日期", "日期选择"],
    ),
    _form(
        "colorPicker",
        "颜色",
        "颜色选择器。默认值是颜色字符串。",
        "colorPicker",
        [
            _field("colorPicker.defaultValue", "默认颜色", "string", "例如 #1677ff"),
            _field("colorPicker.format", "格式", "string", "hex、rgb 或 hsb", enum=["hex", "rgb", "hsb"], default="hex"),
        ],
        {"varName": "inputValue", "defaultValue": "#1677ff", "format": "hex"},
        keywords=["颜色", "取色"],
    ),
    _container(
        "form",
        "表单",
        "表单容器，里面再放输入框等子卡片。子卡片 id 以后再放进 box.blocks。",
        "form",
        [
            _field("form.varName", "变量名", "string", "表单变量名"),
            _field("form.labelAlign", "标签对齐", "string", "left 或 right", enum=["left", "right"], default="right"),
            _field("form.box", "子卡片容器", "object", "id 加 blocks。blocks 是子卡片 id 列表，新建时留空数组", required=True),
        ],
        {"form": {"varName": "formValue", "labelAlign": "right", "box": _EMPTY_BOX}},
        keywords=["表单"],
    ),
    _container(
        "group",
        "分组",
        "可折叠分组，里面放其他卡片。",
        "layout",
        [
            _field("group.expand", "展开", "boolean", "初始是否展开", default=True),
            _field("group.box", "子卡片容器", "object", "blocks 先留空数组", required=True),
        ],
        {"group": {"expand": True, "box": _EMPTY_BOX, "headerStyle": {"radius": {"all": 0}, "border": []}}},
        keywords=["分组", "折叠"],
    ),
    _container(
        "tabs",
        "页签",
        "页签容器。每个页是 boxs 里的一项，selectedBox 指向当前页 id。",
        "layout",
        [
            _field("tabs.tabsPosition", "位置", "string", "页签在哪边", enum=["top", "bottom", "left", "right"], default="top"),
            _field("tabs.tabsType", "样式", "string", "line 或 card", enum=["line", "card"], default="line"),
            _field("tabs.selectedBox", "当前页", "string", "当前页签的 box id", required=True),
            _field("tabs.boxs", "页签", "array", "每项含 id、blocks，可加 customName", required=True),
        ],
        {"tabs": {"tabsPosition": "top", "tabsType": "line", "tabsSize": "middle", "selectedBox": "tab1", "boxs": [{"id": "tab1", "blocks": [], "customName": "页签1"}]}},
        keywords=["页签", "标签页"],
    ),
    _container(
        "scene",
        "场景",
        "多页面场景。页面在 boxs，selectedBox 是初始页。",
        "layout",
        [
            _field("scene.selectedBox", "当前页", "string", "初始页面 id"),
            _field("scene.boxs", "页面", "array", "每项含 id、blocks，可加 name"),
            _field("scene.showNavigator", "导航", "boolean", "预览时是否显示页面导航"),
        ],
        {"scene": {"selectedBox": "page1", "showNavigator": False, "boxs": [{"id": "page1", "blocks": [], "name": "页面1"}]}},
        keywords=["场景", "多页面"],
    ),
    _container(
        "splitter",
        "分割面板",
        "把区域分成左右或上下两块。",
        "layout",
        [
            _field("splitter.direction", "方向", "string", "horizontal 左右，vertical 上下", enum=["horizontal", "vertical"], default="horizontal"),
            _field("splitter.panels", "面板", "array", "每项含 id、defaultSize、box"),
            _field("splitter.lazy", "延迟渲染", "boolean", "松手后才更新尺寸"),
        ],
        {
            "splitter": {
                "direction": "horizontal",
                "lazy": False,
                "collapsibleEnable": False,
                "collapsible": {"start": False, "end": False, "showCollapsibleIcon": "auto"},
                "panels": [
                    {"id": "panel-a", "defaultSize": 50, "defaultSizeUnit": "%", "resizable": True, "box": {"id": "box-a", "blocks": []}},
                    {"id": "panel-b", "defaultSize": 50, "defaultSizeUnit": "%", "resizable": True, "box": {"id": "box-b", "blocks": []}},
                ],
            }
        },
        keywords=["分割", "分栏"],
    ),
    _container(
        "carousel",
        "走马灯",
        "轮播。每一页在 slides。",
        "layout",
        [
            _field("carousel.slides", "幻灯片", "array", "每项含 id、blocks，可加 customName", required=True),
            _field("carousel.selectedBox", "当前页", "string", "初始幻灯片 id"),
            _field("carousel.autoplay", "自动播放", "boolean", "是否自动切换"),
            _field("carousel.autoplaySpeed", "间隔", "number", "自动切换间隔，秒"),
            _field("carousel.effect", "动画", "string", "scrollx 或 fade", enum=["scrollx", "fade"]),
            _field("carousel.dots", "指示点", "boolean", "是否显示圆点"),
        ],
        {"carousel": {"selectedBox": "slide1", "autoplay": False, "dots": True, "slides": [{"id": "slide1", "blocks": []}]}},
        keywords=["走马灯", "轮播"],
    ),
    _container(
        "blockPanel",
        "块面板",
        "一块可放入子卡片的面板。",
        "layout",
        [_field("panel.box", "容器", "object", "子卡片 id 列表", required=True)],
        {"panel": {"box": _EMPTY_BOX}},
        keywords=["块面板", "面板"],
    ),
    _container(
        "modal",
        "弹框",
        "弹框容器。子卡片放在 options.modal.box。业务字段名 maskClosable 可以保留。",
        "modal",
        [
            _field("modal.title", "标题", "string", "弹框标题"),
            _field("modal.width", "宽度", "number", "宽度，数字或带单位的字符串"),
            _field("modal.centered", "居中", "boolean", "是否居中"),
            _field("modal.mask", "蒙层", "boolean", "是否显示遮罩", default=True),
            _field("modal.maskClosable", "点遮罩关闭", "boolean", "点击遮罩是否关闭"),
            _field("modal.box", "内容", "object", "子卡片容器", required=True),
        ],
        {"modal": {"title": "弹框", "width": 520, "centered": True, "mask": True, "maskClosable": True, "box": _EMPTY_BOX}},
        keywords=["弹框", "对话框"],
    ),
    _container(
        "drawer",
        "抽屉",
        "从边缘滑出的抽屉。",
        "modal",
        [
            _field("drawer.title", "标题", "string", "抽屉标题"),
            _field("drawer.placement", "方向", "string", "从哪边滑出", enum=["right", "left", "top", "bottom"], default="right"),
            _field("drawer.size", "尺寸", "string", "default、large，或具体宽度"),
            _field("drawer.mask", "蒙层", "boolean", "是否显示遮罩"),
            _field("drawer.box", "内容", "object", "子卡片容器", required=True),
        ],
        {"drawer": {"title": "抽屉", "placement": "right", "size": "default", "mask": True, "box": _EMPTY_BOX}},
        keywords=["抽屉"],
    ),
    _card(
        "message",
        "消息",
        "短暂的全局提示。",
        "modal",
        [
            _section(
                "options",
                "文案在 options.message.content。",
                fields=[
                    _field("message.content", "内容", "string", "提示文字"),
                    _field("message.type", "类型", "string", "提示级别", enum=["success", "info", "warning", "error", "loading"], default="info"),
                    _field("message.duration", "时长", "number", "显示毫秒数"),
                    _field("message.contentType", "内容类型", "string", "text 或 itemsBox", enum=["text", "itemsBox"], default="text"),
                ],
                example={"message": {"content": "", "type": "info", "contentType": "text", "duration": 3000}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["消息", "提示"],
        layout={"w": 6, "h": 6, "description": "网格单位。"},
    ),
    _card(
        "notification",
        "通知",
        "通知提醒。标题和描述分开写。",
        "modal",
        [
            _section(
                "options",
                "写在 options.notification。",
                fields=[
                    _field("notification.title", "标题", "string", "通知标题"),
                    _field("notification.description", "描述", "string", "说明文字"),
                    _field("notification.type", "类型", "string", "级别", enum=["success", "info", "warning", "error"], default="info"),
                    _field("notification.duration", "时长", "number", "显示毫秒数，false 表示不自动关闭"),
                ],
                example={"notification": {"title": "通知", "description": "", "type": "info"}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["通知"],
        layout={"w": 8, "h": 8, "description": "网格单位。"},
    ),
    _card(
        "clock",
        "时钟任务",
        "到点触发关联卡片。mode 决定按间隔、cron、每天还是只一次。",
        "other",
        [
            _section(
                "options",
                "写在 options.clock。",
                fields=[
                    _field("clock.enabled", "启用", "boolean", "是否启用", default=True),
                    _field("clock.autoStart", "自动开始", "boolean", "卡片加载后是否自动跑"),
                    _field("clock.mode", "模式", "string", "间隔、cron、每天、只一次", enum=["interval", "cron", "daily", "once"], default="interval"),
                    _field("clock.interval", "间隔", "number", "mode 为 interval 时的数值"),
                    _field("clock.intervalUnit", "间隔单位", "string", "秒、分、时", enum=["second", "minute", "hour"], default="minute"),
                    _field("clock.cron", "Cron", "string", "五段：分 时 日 月 周"),
                    _field("clock.time", "时刻", "string", "daily 模式的 HH:mm"),
                    _field("clock.onceAt", "一次", "string", "once 模式的 YYYY-MM-DD HH:mm:ss"),
                    _field("clock.payload", "出参", "string", "触发时带上的文本"),
                ],
                example={"clock": {"enabled": True, "autoStart": False, "mode": "interval", "interval": 5, "intervalUnit": "minute"}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["时钟", "定时", "定时任务"],
        layout={"w": 6, "h": 10, "description": "网格单位。"},
    ),
    _card(
        "think",
        "思维",
        "思维流程卡片。节点先留空。",
        "ai",
        [
            _section(
                "options",
                "流程在 options.think.thinkFlow，创建时 nodes、lines 留空。",
                example={"think": {"thinkFlow": _FLOW, "flowStyle": {}, "toolbar": {"show": True, "position": "bottom", "showMode": "hover"}}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["思维", "思考流程"],
        layout={"w": 16, "h": 40, "description": "网格单位。"},
    ),
    _card(
        "screenTask",
        "屏幕操作",
        "屏幕操作流程。节点先留空，在卡片里编辑。",
        "other",
        [
            _section(
                "options",
                "流程在 options.screenTask.screenFlow。",
                example={"screenTask": {"screenFlow": _FLOW, "flowStyle": {}, "toolbar": {"show": True, "position": "bottom", "showMode": "hover"}}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["屏幕操作", "屏幕任务"],
        layout={"w": 16, "h": 40, "description": "网格单位。"},
    ),
    _card(
        "functionPanel",
        "功能面板",
        "功能面板容器，可放子卡片。",
        "window",
        [
            _section(
                "options",
                "子卡片在 options.functionPanel.box。",
                fields=[
                    _field("functionPanel.box", "容器", "object", "blocks 先留空"),
                    _field("functionPanel.logoPath", "图标", "string", "可选的 logo 路径"),
                ],
                example={"functionPanel": {"box": _EMPTY_BOX}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["功能面板"],
        layout={"w": 12, "h": 32, "description": "网格单位。"},
    ),
    _container(
        "mainPanel",
        "主面板",
        "宿主主编辑区。",
        "plugin",
        [_field("mainPanel.box", "容器", "object", "子卡片容器")],
        {"mainPanel": {"box": _EMPTY_BOX}},
        keywords=["主面板"],
        notes=_SHELL_NOTE,
    ),
    _container(
        "secondaryPanel",
        "次面板",
        "宿主次要侧栏。",
        "plugin",
        [_field("secondaryPanel.box", "容器", "object", "子卡片容器")],
        {"secondaryPanel": {"box": _EMPTY_BOX}},
        keywords=["次面板"],
        notes=_SHELL_NOTE,
    ),
    _container(
        "primarySidebar",
        "主侧边栏",
        "宿主主侧边栏。",
        "plugin",
        [_field("primarySidebar.box", "容器", "object", "子卡片容器")],
        {"primarySidebar": {"box": _EMPTY_BOX}},
        keywords=["主侧边栏"],
        notes=_SHELL_NOTE,
    ),
    _container(
        "statusBar",
        "状态栏",
        "宿主底部状态栏。",
        "plugin",
        [_field("statusBar.box", "容器", "object", "子卡片容器")],
        {"statusBar": {"box": _EMPTY_BOX}},
        keywords=["状态栏"],
        notes=_SHELL_NOTE,
    ),
    _card(
        "menuBar",
        "菜单栏",
        "宿主顶部菜单。自定义项在 options.menuBar.customMenus。",
        "plugin",
        [
            _section(
                "options",
                "菜单项结构与宿主菜单一致，创建时先给空数组。",
                example={"menuBar": {"customMenus": []}},
            ),
            _NO_QUERY,
            _STYLE,
        ],
        keywords=["菜单栏"],
        notes=_SHELL_NOTE,
        layout={"w": 24, "h": 4, "description": "网格单位。"},
    ),
]
