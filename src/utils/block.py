import uuid
from utils import arr
from enums.WidgetType import WidgetType


SIMPLE_BOX_KEYS = [
    "group",
    "container",
    "mainPanel",
    "secondaryPanel",
    "primarySidebar",
    "statusBar",
    "functionPanel",
    "functionRender",
    "modal",
    "drawer",
    "form",
    "panel",
]


def get_options(block: dict) -> dict:
    if not isinstance(block, dict):
        return {}
    options = block.get("options")
    return options if isinstance(options, dict) else {}


def get_title(block: dict) -> str:
    if not isinstance(block, dict):
        return ""
    return str(block.get("title") or block.get("defaultTitle") or "")


def get_layout(block: dict) -> dict:
    if not isinstance(block, dict):
        return {}
    layout = block.get("layout")
    return layout if isinstance(layout, dict) else {}


def get_blocks(board: dict) -> list:
    if not isinstance(board, dict):
        return []
    blocks = board.get("blocks")
    return blocks if isinstance(blocks, list) else []


def set_blocks(board: dict, blocks: list) -> None:
    if not isinstance(board, dict):
        return
    board["blocks"] = blocks if isinstance(blocks, list) else []


def get_box_items(box) -> list:
    if not isinstance(box, dict):
        return []
    items = box.get("blocks")
    return items if isinstance(items, list) else []


def get_box_child_ids(box) -> list:
    ids = []
    for item in get_box_items(box):
        if not isinstance(item, dict):
            continue
        item_id = item.get("id")
        if item_id:
            ids.append(item_id)
    return ids


def get_type_box(block: dict, type_key: str):
    conf = get_options(block).get(type_key) or {}
    if not isinstance(conf, dict):
        return {}
    box = conf.get("box")
    return box if isinstance(box, dict) else {}


def get_line_block_id(line, side: str = "in"):
    if not isinstance(line, dict):
        return None
    node = line.get(side)
    if not isinstance(node, dict):
        return None
    return node.get("blockId")


def normalize_block(block: dict) -> dict:
    if not isinstance(block, dict):
        return block
    if not isinstance(block.get("commonOptions"), dict):
        block["commonOptions"] = {}
    if not isinstance(block.get("reqParams"), dict):
        block["reqParams"] = {}
    if not isinstance(block.get("options"), dict):
        block["options"] = {}
    return block


def normalize_board(board: dict) -> dict:
    if not isinstance(board, dict):
        return board
    blocks = get_blocks(board)
    normalized = []
    for item in blocks:
        if isinstance(item, dict):
            normalized.append(normalize_block(item))
        else:
            normalized.append(item)
    set_blocks(board, normalized)
    return board


def get_flow_from_block(block: dict):
    if not isinstance(block, dict):
        return None
    block_type = block.get("type")
    options = get_options(block)
    if block_type == "etlDag":
        flow = (options.get("etlDag") or {}).get("etlFlow")
        return flow if isinstance(flow, dict) else None
    if block_type == "screenTask":
        flow = (options.get("screenTask") or {}).get("screenFlow")
        return flow if isinstance(flow, dict) else None
    if block_type == "think":
        flow = (options.get("think") or {}).get("thinkFlow")
        return flow if isinstance(flow, dict) else None
    return None


def get_ds_info(block: dict) -> dict:
    options = get_options(block)
    ds_conf = options.get("dbSource") or {}
    if not isinstance(ds_conf, dict):
        return {}
    ds_info = ds_conf.get("dsInfo") or {}
    return ds_info if isinstance(ds_info, dict) else {}


def get_block_dimensions(block: dict):
    queries = (block.get("reqParams") or {}).get("queries", [])
    d_list = []
    for q in queries:
        if q and q.get("type") == "query":
            funcs = q.get("dataConfig", {}).get("funcs", [])
            new_dimensions = []
            for func in funcs:
                if func.get("dimensionsType") != "none":
                    dimension_list = [{**d, "queryId": q.get("id")} for d in func.get("dimensions", [])]
                    if dimension_list:
                        new_dimensions.extend(dimension_list)
            d_list.extend(new_dimensions)
    seen = set()
    unique_dimensions = []
    for d in d_list:
        key = d.get("dsColumnId")
        if key not in seen:
            unique_dimensions.append(d)
            seen.add(key)
    return unique_dimensions


def is_block_dimension(block: dict, dsColId: str, hasValue: bool = False):
    if hasValue and dsColId == "[value]":
        return True
    if (block or {}).get("type") == WidgetType.TIME_FILTER.value:
        return dsColId in ("[time]", "triggerDate")
    if (block or {}).get("type") == WidgetType.VARIABLE.value:
        if dsColId == "triggerDate":
            return True
        items = ((block.get("options") or {}).get("variable") or {}).get("items") or []
        return any(isinstance(item, dict) and item.get("id") == dsColId for item in items)
    if (block or {}).get("type") == WidgetType.FILTER.value:
        if dsColId == "triggerDate":
            return True
        fields = ((block.get("options") or {}).get("filter") or {}).get("fields") or []
        return any(isinstance(field, dict) and field.get("id") == dsColId for field in fields)
    dims = get_block_dimensions(block)
    dim = arr.find(dims, lambda d: d.get("dsColumnId") == dsColId)
    return dim is not None


def is_chart_block(block_type: str) -> bool:
    return block_type in [
        WidgetType.TREND.value,
        WidgetType.LINE.value,
        WidgetType.MAP.value,
        WidgetType.HONEYCOMB.value,
        WidgetType.HEAT.value,
        WidgetType.RADAR.value,
        WidgetType.CANDLESTICK.value,
        WidgetType.TREE.value,
        WidgetType.TREEMAP.value,
        WidgetType.SANKEY.value,
        WidgetType.FUNNEL.value,
        WidgetType.PICTORIAL_BAR.value,
        WidgetType.THEME_RIVER.value,
        WidgetType.CALENDAR.value,
    ]


def is_trigger_block(block_type: str) -> bool:
    return block_type in [
        WidgetType.BUTTON.value,
        WidgetType.SWITCH.value,
        WidgetType.PIC.value,
        WidgetType.INPUT.value,
        WidgetType.SELECT.value,
        WidgetType.SLIDER.value,
    ]


def is_flow_block(block_type: str) -> bool:
    return block_type in [
        WidgetType.THINK.value,
        WidgetType.SCREEN_TASK.value,
        WidgetType.ETL_DAG.value,
    ]


def get_child_block_ids(block: dict) -> list:
    ids = []
    w_type = block.get("type", "")
    options = get_options(block)
    for key in SIMPLE_BOX_KEYS:
        if w_type == key:
            ids.extend(get_box_child_ids(get_type_box(block, key)))
    if w_type == "message":
        box = (options.get("message") or {}).get("contentItemsBox") or {}
        ids.extend(get_box_child_ids(box))
    if w_type == "notification":
        box = (options.get("notification") or {}).get("descriptionItemsBox") or {}
        ids.extend(get_box_child_ids(box))
    if w_type == "tabs":
        for box in (options.get("tabs") or {}).get("boxs") or []:
            ids.extend(get_box_child_ids(box))
    if w_type == "scene":
        for box in (options.get("scene") or {}).get("boxs") or []:
            ids.extend(get_box_child_ids(box))
    if w_type == "splitter":
        for panel in (options.get("splitter") or {}).get("panels", []) or []:
            if not isinstance(panel, dict):
                continue
            ids.extend(get_box_child_ids(panel.get("box") if isinstance(panel.get("box"), dict) else {}))
    if w_type == "carousel":
        for box in (options.get("carousel") or {}).get("slides") or []:
            ids.extend(get_box_child_ids(box))
    return ids


def get_all_descendant_block_ids(all_blocks: list, block: dict) -> list:
    direct_children_ids = get_child_block_ids(block)
    all_ids = list(direct_children_ids)
    for child_id in direct_children_ids:
        child = arr.find(all_blocks, lambda w, *_args, cid=child_id: w.get("id") == cid)
        if child:
            all_ids.extend(get_all_descendant_block_ids(all_blocks, child))
    return all_ids


# 递归替换值中所有与 id_map 键完全相等的字符串
def replace_ids(value, id_map: dict):
    if isinstance(value, str):
        return id_map.get(value, value)
    if isinstance(value, list):
        return [replace_ids(item, id_map) for item in value]
    if isinstance(value, dict):
        return {key: replace_ids(item, id_map) for key, item in value.items()}
    return value


# 克隆卡片列表：卡片 id、流程 id 全部重新生成，卡片间的引用（容器子卡片、管线、连接线、事件等）同步替换
def clone_blocks(blocks: list, id_map: dict = None) -> list:
    id_map = dict(id_map or {})
    for w in blocks or []:
        if not isinstance(w, dict):
            continue
        w_id = w.get("id")
        if w_id and w_id not in id_map:
            id_map[w_id] = uuid.uuid4().__str__()
        flow = get_flow_from_block(w)
        flow_id = flow.get("id") if flow else None
        if flow_id and flow_id not in id_map:
            id_map[flow_id] = uuid.uuid4().__str__()
    cloned = replace_ids(blocks or [], id_map)
    for w in cloned:
        if not isinstance(w, dict) or w.get("type") != "dbSource":
            continue
        # 克隆的数据源卡片不持有私有表，避免删除克隆卡片时连带删除原数据表
        for t in get_ds_info(w).get("tables") or []:
            if isinstance(t, dict):
                t["privateDbTable"] = False
    return cloned
