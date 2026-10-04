import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./WidthItem.less";
import { Slider, Select } from "antd";
import { ColorSelector } from "components";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { last } from "lodash";
import { useI18n } from "hooks";

interface WidthItemProps {
  borderItem: Block.FrameBorder;
  // 删除配置
  onRemove: (id: string) => void;
  // 添加配置
  onAdd: () => void;
  // 更新配置
  onUpdate: (item: Block.FrameBorder) => void;
  border: Block.FrameBorder[];
  recommend?: string;
}

const ALL_OPTIONS = [
  {
    label: "common.config.display.panel.title.borderWidth.position.all",
    value: "all",
  },
  {
    label: "common.config.display.panel.title.borderWidth.position.top",
    value: "top",
  },
  {
    label: "common.config.display.panel.title.borderWidth.position.right",
    value: "right",
  },
  {
    label: "common.config.display.panel.title.borderWidth.position.bottom",
    value: "bottom",
  },
  {
    label: "common.config.display.panel.title.borderWidth.position.left",
    value: "left",
  },
];

// 边框宽度单项
const WidthItem = (props: WidthItemProps) => {
  const { borderItem, onUpdate, onAdd, onRemove, border, recommend } = props;
  const itemsLength = border.length;
  const isLastOne = last(border).id === borderItem.id;
  const i18n = useI18n();
  const positionOptions = useMemo(() => {
    return ALL_OPTIONS.filter(
      (item) =>
        !border.find((b) => b.position === item.value && b.id !== borderItem.id)
    );
  }, [$.toKey(border)]);

  return (
    <div className={classNames(styles.container)}>
      <Slider
        min={0}
        style={{ flex: 1 }}
        max={20}
        tooltip={{ formatter: (value) => `${value}px` }}
        defaultValue={borderItem.width}
        onChangeComplete={(value: number) =>
          onUpdate({ ...borderItem, width: value })
        }
      />
      <ColorSelector
        value={borderItem.color}
        onSelect={(color) => onUpdate({ ...borderItem, color })}
        type={"textBg"}
        recommend={recommend}
      />
      <Select
        style={{ width: 80 }}
        value={borderItem.position}
        options={positionOptions.map((item) => ({
          value: item.value,
          label: i18n.text(item.label),
        }))}
        onSelect={(value) => onUpdate({ ...borderItem, position: value })}
      ></Select>
      <div className={styles.iconsWrap}>
        {itemsLength > 1 ? (
          <div onClick={() => onRemove(borderItem.id)} className={styles.icon}>
            <MinusCircleOutlined />
          </div>
        ) : null}
        {isLastOne && itemsLength < 5 ? (
          <div onClick={() => onAdd()} className={styles.icon}>
            <PlusCircleOutlined />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default WidthItem;
