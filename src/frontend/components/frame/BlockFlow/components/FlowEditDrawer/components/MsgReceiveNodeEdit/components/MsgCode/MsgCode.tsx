import React from "react";
import styles from "./MsgCode.less";
import { useI18n } from "hooks";
import { FlowCollapse } from "../../../base";
import { EasyVarInput } from "components";

interface MsgCodeProps {
  vars: LogicFlow.VarItem[];
  onMsgCodeChange: (code: string) => void;
  msgCode?: string;
}

const MsgCode = (props: MsgCodeProps) => {
  const { vars, msgCode, onMsgCodeChange } = props;
  const i18n = useI18n();
  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.config.msgReceive.code.title")}
      defaultExpand
    >
      <div className={styles.container}>
        <EasyVarInput
          vars={vars}
          value={msgCode}
          size="small"
          placeholder={i18n.text(
            "block.flow.node.config.msgSend.content.placeholder"
          )}
          onChange={(e) => onMsgCodeChange(e.target.value)}
        />
      </div>
    </FlowCollapse>
  );
};

export default MsgCode;
