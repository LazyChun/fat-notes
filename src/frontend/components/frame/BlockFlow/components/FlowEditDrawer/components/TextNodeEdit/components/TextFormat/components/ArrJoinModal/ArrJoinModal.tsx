import React, { useContext, useMemo } from "react";
import { Popover, AutoComplete } from "antd";
import { useI18n, useFlowNode } from "hooks";
import { FlowNodeContext } from "contexts";
import { SettingOutlined } from "@ant-design/icons";
import styles from "./ArrJoinModal.less";
import { IconButton } from "components";
import { useSafeState } from "ahooks";

const ArrJoinPopover = () => {
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const { onUpdateNode } = useFlowNode<LogicFlow.TextNode>();
  const tNode = node as LogicFlow.TextNode;

  const options = useMemo(
    () => [
      {
        value: ",",
        label: i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.option.comma"
        ),
      },
      {
        value: "\\n",
        label: i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.option.newline"
        ),
      },
      {
        value: "\\t",
        label: i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.option.tab"
        ),
      },
      {
        value: ";",
        label: i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.option.semicolon"
        ),
      },
      {
        value: " ",
        label: i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.option.space"
        ),
      },
    ],
    [i18n.locale]
  );

  const handleChange = (value: string) => {
    onUpdateNode({
      ...tNode,
      arrJoin: value,
    });
  };

  const content = (
    <div className={styles.container}>
      <div className={styles.info}>
        {i18n.text(
          "block.flow.node.config.text.input.textFormat.settings.arrJoin.info"
        )}
      </div>
      <div className={styles.inputRow}>
        <span className={styles.label}>
          {i18n.text(
            "block.flow.node.config.text.input.textFormat.settings.arrJoin.name"
          )}
        </span>
        <AutoComplete
          size="small"
          value={tNode?.arrJoin || ","}
          options={options}
          onChange={handleChange}
          style={{ width: 120 }}
        />
      </div>
    </div>
  );

  const [open, setOpen] = useSafeState(false);
  return (
    <Popover
      content={content}
      title={i18n.text(
        "block.flow.node.config.text.input.textFormat.settings.arrJoin.title"
      )}
      arrow={false}
      placement="bottomRight"
    >
      <div style={{ marginRight: 12 }}>
        <IconButton type={"icon"} size={20}>
          <SettingOutlined
            className={styles.settingsIcon}
            onClick={(e) => e.stopPropagation()}
          />
        </IconButton>
      </div>
    </Popover>
  );
};

export default ArrJoinPopover;
