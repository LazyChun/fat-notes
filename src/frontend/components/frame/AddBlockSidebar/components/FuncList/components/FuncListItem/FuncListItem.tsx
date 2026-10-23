import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import classNames from "classnames";
import styles from "./FuncListItem.less";
import { Icon } from "components";
import { IconType, BlockType } from "enums";
import { Tooltip } from "antd";
import { board } from "utils";
import { getServerBase } from "@/utils/serverInfo";
import { GridStack } from "gridstack";
import { usePaletteBlockClick } from "../../../../usePaletteBlockClick";

interface FuncIndexItem {
  funcId: string;
  funcName?: string;
  description?: string;
  funcDesc?: string;
  boardId?: string;
}

interface FuncListItemProps {
  item: FuncIndexItem;
}

const FuncListItem = (props: FuncListItemProps) => {
  const { item } = props;
  const [imgError, setImgError] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const paletteClick = usePaletteBlockClick({
    type: BlockType.functionRender,
    subType: item.funcId,
    name: item.funcName,
  });

  const iconUrl = useMemo(() => {
    const funcId = encodeURIComponent(String(item.funcId || ""));
    return `${getServerBase()}/app/func/getFuncIcon?funcId=${funcId}`;
  }, [item.funcId]);

  const desc = useMemo(() => {
    const raw = String(item.description || item.funcDesc || "").trim();
    return raw || "--";
  }, [item.description, item.funcDesc]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    (el as any).gridstackNode = {
      w: board.getBlockW(BlockType.functionRender),
      h: board.getBlockH(BlockType.functionRender),
      blockType: BlockType.functionRender,
      blockSubType: item.funcId,
      blockName: item.funcName,
    };
    GridStack.setupDragIn([el], {
      helper: "clone",
      appendTo: "body",
    });
  }, [item.funcId, item.funcName]);

  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <div
      ref={ref}
      className={classNames(styles.container)}
      onPointerDown={paletteClick.onPointerDown}
      onPointerMove={paletteClick.onPointerMove}
      onPointerUp={paletteClick.onPointerUp}
      {...({
        "gs-w": board.getBlockW(BlockType.functionRender),
        "gs-h": board.getBlockH(BlockType.functionRender),
        "gs-x": 0,
        "gs-y": 0,
      } as any)}
    >
      <div className={classNames(styles.icon)}>
        {!imgError ? (
          <img
            className={classNames(styles.iconImg)}
            src={iconUrl}
            onError={() => setImgError(true)}
          />
        ) : (
          <Icon type={IconType.CIRCUIT_BOARD} size={20} />
        )}
      </div>
      <div className={classNames(styles.content)}>
        <Tooltip title={item.funcName || "-"}>
          <div className={classNames(styles.name)}>{item.funcName || "-"}</div>
        </Tooltip>
        <Tooltip title={desc}>
          <div className={classNames(styles.desc)}>{desc}</div>
        </Tooltip>
      </div>
    </div>
  );
};

export default FuncListItem;
