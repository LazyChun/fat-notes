import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./BoxBordersWidth.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../Common";
import { Form } from "antd";
import { WidthItem } from "./components";
import { get, isEmpty, last } from "lodash";
import { basic } from "utils";

const CONF_TYPE = ["all", "left", "right", "top", "bottom"];

// 默认值
const DEFAULT_ITEM: Block.FrameBorder = {
  id: basic.uuid(),
  position: "all",
  color: "#ccccdc12",
  width: 1,
};

interface BoxBordersWidthProps {
  borderPath: string;
  title?: string;
  // 卡片外框挂在 commonOptions，其余样式仍在 options
  configRoot?: "options" | "commonOptions";
  recommend?: string;
}

const BoxBordersWidth = (props: BoxBordersWidthProps) => {
  const { borderPath, title, configRoot = "options", recommend } = props;
  const i18n = useI18n();
  const rootValue = useAppSelector((state) =>
    configRoot === "commonOptions"
      ? state.blockEdit.currentBlock?.commonOptions
      : state.blockEdit.currentBlock?.options
  );
  const dispatch = useAppDispatch();
  const border = get(rootValue, borderPath, []) as Block.FrameBorder[];

  useEffect(() => {
    if (isEmpty(border)) {
      dispatch(
        onUpdateEditBlock({
          path: configRoot + "." + borderPath,
          value: [DEFAULT_ITEM],
        })
      );
    }
  }, [border.length]);
  // 更新配置
  const handleUpdate = (item: Block.FrameBorder) => {
    dispatch(
      onUpdateEditBlock({
        path: configRoot + "." + borderPath,
        value: border.map((b) => {
          if (b.id === item.id) {
            return item;
          }
          return b;
        }),
      })
    );
  };
  // 添加边设置
  const handleAdd = () => {
    const lastBorder = last(border);
    const newType = CONF_TYPE.find((t) => !border.find((b) => b.position == t));
    if (newType) {
      const newBorder = { ...lastBorder, id: basic.uuid(), position: newType };
      dispatch(
        onUpdateEditBlock({
          path: configRoot + "." + borderPath,
          value: [...border, newBorder],
        })
      );
    }
  };
  // 删除边设置
  const handleRemove = (id: string) => {
    dispatch(
      onUpdateEditBlock({
        path: configRoot + "." + borderPath,
        value: border.filter((item) => item.id !== id),
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        colon={false}
        label={
          <DisplayHighLight>
            {title ||
              i18n.text("common.config.display.panel.title.borderWidth")}
          </DisplayHighLight>
        }
      >
        <div className={classNames(styles.bordersWrap)}>
          {border?.map((b) => {
            return (
              <WidthItem
                key={b.id}
                borderItem={b}
                onUpdate={handleUpdate}
                onAdd={handleAdd}
                border={border}
                onRemove={handleRemove}
                recommend={recommend}
              />
            );
          })}
        </div>
      </Form.Item>
    </DisplayBox>
  );
};

export default BoxBordersWidth;
