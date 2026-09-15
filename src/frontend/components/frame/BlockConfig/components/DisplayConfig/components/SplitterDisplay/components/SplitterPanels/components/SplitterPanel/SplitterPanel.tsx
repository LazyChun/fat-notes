import React, { useMemo } from "react";
import styles from "./SplitterPanel.less";
import { DisplayBox, DisplayHighLight } from "../../../../../Common";
import { useI18n } from "hooks";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { isEmpty } from "lodash";
import { Space, Switch, InputNumber, Select } from "antd";
import { When } from "react-if";

interface SplitPanelProps {
  panel: BlockOptions.SplitterPanel;
  index: number;
  onUpatePanel: (
    key: keyof BlockOptions.SplitterPanel,
    value: number | string | boolean,
  ) => void;
  isFirstOne: boolean;
  isLastOne: boolean;
  panelLength: number;
  direction: string;
  onDelete: (panelId: string) => void;
}

const SplitPanel = (props: SplitPanelProps) => {
  const {
    panel,
    onUpatePanel,
    isFirstOne,
    isLastOne,
    index,
    panelLength,
    direction,
    onDelete,
  } = props;
  const i18n = useI18n();
  // 面板名称
  const panelName = useMemo(() => {
    let name = i18n.text("block.splitter.display.name", {
      order: String(index + 1),
    });
    if (panelLength === 2) {
      if (direction === "horizontal") {
        if (isFirstOne) {
          name =
            name + `(${i18n.text("block.splitter.display.panel.left.short")})`;
        } else if (isLastOne) {
          name =
            name + `(${i18n.text("block.splitter.display.panel.right.short")})`;
        }
      } else {
        if (isFirstOne) {
          name =
            name + `(${i18n.text("block.splitter.display.panel.top.short")})`;
        } else if (isLastOne) {
          name =
            name +
            `(${i18n.text("block.splitter.display.panel.bottom.short")})`;
        }
      }
    } else if (panelLength > 2) {
      if (direction === "horizontal") {
        if (isFirstOne) {
          name = name + `(${i18n.text("block.splitter.display.panel.left")})`;
        } else if (isLastOne) {
          name = name + `(${i18n.text("block.splitter.display.panel.right")})`;
        }
      } else {
        if (isFirstOne) {
          name = name + `(${i18n.text("block.splitter.display.panel.top")})`;
        } else if (isLastOne) {
          name = name + `(${i18n.text("block.splitter.display.panel.bottom")})`;
        }
      }
    }
    return name;
  }, [i18n.locale, index, isFirstOne, isLastOne]);
  const handleDelete = async () => {
    if (isEmpty(panel.box.blocks)) {
      onDelete(panel.id);
    } else {
      const confirmed = await $.confirm(
        i18n.text("block.splitter.display.panel.delete.title"),
        i18n.text("block.splitter.display.panel.delete.hint"),
      );
      if (confirmed) {
        onDelete(panel.id);
      }
    }
  };
  return (
    <DisplayBox className={styles.container}>
      <div className={styles.content}>
        <div className={styles.header}>
          <div>{panelName}</div>
          <When condition={panelLength > 1}>
            <Icon
              className={styles.delButton}
              type={IconType.TRASH}
              size={16}
              onClick={handleDelete}
              button
            />
          </When>
        </div>
        <div className={styles.sizeContent}>
          <div className={styles.sizeTitle}>
            <DisplayHighLight>
              {i18n.text("block.splitter.display.panel.size")}
            </DisplayHighLight>
          </div>

          <div className={styles.sizeWrap}>
            <Space.Compact>
              <InputNumber
                placeholder={i18n.text(
                  "block.splitter.display.panel.defaultSize",
                )}
                size={"small"}
                className={styles.sizeInput}
                value={panel?.defaultSize}
                controls={false}
                onChange={(v) => onUpatePanel("defaultSize", v)}
              />

              <Select
                size={"small"}
                value={panel?.defaultSizeUnit}
                onChange={(v) => onUpatePanel("defaultSizeUnit", v)}
              >
                <Select.Option value={"px"}>px</Select.Option>
                <Select.Option value={"%"}>%</Select.Option>
              </Select>
            </Space.Compact>
            <Space.Compact>
              <InputNumber
                placeholder={i18n.text("block.splitter.display.panel.minSize")}
                className={styles.sizeInput}
                controls={false}
                size={"small"}
                value={panel?.minSize}
                onChange={(v) => onUpatePanel("minSize", v)}
              />

              <Select
                size={"small"}
                value={panel?.minSizeUnit}
                onChange={(v) => onUpatePanel("minSizeUnit", v)}
              >
                <Select.Option value={"px"}>px</Select.Option>
                <Select.Option value={"%"}>%</Select.Option>
              </Select>

              <InputNumber
                placeholder={i18n.text("block.splitter.display.panel.maxSize")}
                controls={false}
                className={styles.sizeInput}
                size={"small"}
                value={panel?.maxSize}
                onChange={(v) => onUpatePanel("maxSize", v)}
              />

              <Select
                size={"small"}
                value={panel?.maxSizeUnit}
                onChange={(v) => onUpatePanel("maxSizeUnit", v)}
              >
                <Select.Option value={"px"}>px</Select.Option>
                <Select.Option value={"%"}>%</Select.Option>
              </Select>
            </Space.Compact>
          </div>
        </div>

        <Space>
          <DisplayHighLight>
            {i18n.text("block.splitter.display.panel.resizable")}
          </DisplayHighLight>
          <Switch
            checked={panel.resizable}
            size={"small"}
            onChange={(v) => onUpatePanel("resizable", v)}
          />
        </Space>
      </div>
    </DisplayBox>
  );
};

export default SplitPanel;
