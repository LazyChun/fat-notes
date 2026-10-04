import React, { useMemo } from "react";
import styles from "./Slots.less";
import classNames from "classnames";
import { useAppSelector } from "reducers/store";
import { isEqual } from "lodash";

const DOT_COLORS = [
  { name: "out", color: "#006aff", hoverColor: "#2989ff" },
  { name: "in", color: "#fa5050", hoverColor: "#fa5050cc" },
  { name: "all", color: "#fa7d00", hoverColor: "#fa7d00cc" },
];

interface SlotsProps {
  // 组件数据
  bConfig: Block.Item;
  inConfig: boolean;
}

const _Slots = (props: SlotsProps) => {
  const { bConfig } = props;
  const boardId = bConfig.boardId;
  const connections = useAppSelector((state) => {
    return state.board.connectionsMap?.[boardId] || [];
  }, isEqual);
  const showEventLinkLines = useAppSelector(
    (state) => state.settings.showEventLinkLines !== false,
  );
  const [left, right, top, bottom] = useMemo(() => {
    const linklines = connections?.filter(
      (item) => item.fromId === bConfig.id || item.toId === bConfig.id
    );
    let l = "",
      r = "",
      t = "",
      b = "";
    linklines?.forEach((item) => {
      if (item.fromId === bConfig.id) {
        switch (item.fromAnchor) {
          case "left":
            if (!l) {
              l = "out";
            } else if (l !== "out") {
              l = "all";
            }
            break;
          case "right":
            if (!r) {
              r = "out";
            } else if (r !== "out") {
              r = "all";
            }
            break;
          case "top":
            if (!t) {
              t = "out";
            } else if (t !== "out") {
              t = "all";
            }
            break;
          case "bottom":
            if (!b) {
              b = "out";
            } else if (b !== "out") {
              b = "all";
            }
            break;
        }
      } else if (item.toId === bConfig.id) {
        switch (item.toAnchor) {
          case "left":
            if (!l) {
              l = "in";
            } else if (l !== "in") {
              l = "all";
            }
            break;

          case "right":
            if (!r) {
              r = "in";
            } else if (r !== "in") {
              r = "all";
            }
            break;
          case "top":
            if (!t) {
              t = "in";
            } else if (t !== "in") {
              t = "all";
            }
            break;
          case "bottom":
            if (!b) {
              b = "in";
            } else if (b !== "in") {
              b = "all";
            }
            break;
        }
      }
    });
    return [l, r, t, b].map((key) =>
      DOT_COLORS.find((color) => color.name === key)
    );
  }, [connections, bConfig.id]);

  return (
    <>
      <div
        id={"dot_" + bConfig.id + "_slot_left"}
        className={classNames(styles.dot, styles.left, {
          [styles.show]: showEventLinkLines && !!left,
        })}
        style={
          {
            background: left?.color,
            "--hover-color": left?.hoverColor,
          } as React.CSSProperties
        }
      ></div>
      <div
        id={"dot_" + bConfig.id + "_slot_top"}
        className={classNames(styles.dot, styles.top, {
          [styles.show]: showEventLinkLines && !!top,
        })}
        style={
          {
            background: top?.color,
            "--hover-color": top?.hoverColor,
          } as React.CSSProperties
        }
      ></div>
      <div
        id={"dot_" + bConfig.id + "_slot_right"}
        className={classNames(styles.dot, styles.right, {
          [styles.show]: showEventLinkLines && !!right,
        })}
        style={
          {
            background: right?.color,
            "--hover-color": right?.hoverColor,
          } as React.CSSProperties
        }
      ></div>
      <div
        id={"dot_" + bConfig.id + "_slot_bottom"}
        className={classNames(styles.dot, styles.bottom, {
          [styles.show]: showEventLinkLines && !!bottom,
        })}
        style={
          {
            background: bottom?.color,
            "--hover-color": bottom?.hoverColor,
          } as React.CSSProperties
        }
      ></div>
    </>
  );
};

const Slots = (props: SlotsProps) => {
  const { inConfig } = props;
  return inConfig ? null : <_Slots {...props} />;
};

export default Slots;
