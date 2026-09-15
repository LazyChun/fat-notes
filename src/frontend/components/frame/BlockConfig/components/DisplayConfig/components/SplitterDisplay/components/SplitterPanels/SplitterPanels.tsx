import React from "react";
import styles from "./SplitterPanels.less";
import { SplitPanel } from "./components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";

const SplitterPanels = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const panels = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.splitter?.panels,
  );

  const direction = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.splitter?.direction,
  );
  // 删除面板
  const handleDelete = (panelId: string) => {
    if (panels && panels.length > 1) {
      dispatch(
        onUpdateEditBlock({
          path: "options.splitter.panels",
          value: panels.filter((p) => p.id !== panelId),
        }),
      );
    }
  };

  // 添加面板
  const handleAdd = () => {
    const newPanel: BlockOptions.SplitterPanel = {
      id: basic.uuid(),
      defaultSizeUnit: "%",
      minSizeUnit: "%",
      maxSizeUnit: "%",
      resizable: true,
      box: { id: basic.uuid(), blocks: [] },
    };
    dispatch(
      onUpdateEditBlock({
        path: "options.splitter.panels",
        value: panels.concat(newPanel),
      }),
    );
  };

  // 需改面板值
  const hanldeUpdatePanel = (
    panelId: string,
    key: keyof BlockOptions.SplitterPanel,
    value: string | boolean | number,
  ) => {
    const newPanels = panels.map((p) => {
      if (p.id === panelId) {
        return { ...p, [key]: value };
      }
      return p;
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.splitter.panels",
        value: newPanels,
      }),
    );
  };

  return (
    <DisplayCollapse
      defaultExpand={true}
      title={i18n.text("block.splitter.display.panels")}
    >
      <div className={styles.container}>
        {panels?.map((panel, index) => {
          return (
            <SplitPanel
              key={panel.id}
              panel={panel}
              index={index}
              onDelete={handleDelete}
              onUpatePanel={(key, value) =>
                hanldeUpdatePanel(panel.id, key, value)
              }
              direction={direction}
              panelLength={panels.length}
              isFirstOne={index === 0}
              isLastOne={index === panels.length - 1}
            />
          );
        })}

        <Button
          onClick={() => handleAdd()}
          icon={<PlusOutlined />}
          size={"small"}
          type={"primary"}
        >
          <DisplayHighLight>
            {i18n.text("block.splitter.display.panels.add")}
          </DisplayHighLight>
        </Button>
      </div>
    </DisplayCollapse>
  );
};

export default SplitterPanels;
