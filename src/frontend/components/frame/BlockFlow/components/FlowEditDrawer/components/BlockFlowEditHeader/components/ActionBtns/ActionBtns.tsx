import React from "react";
import styles from "./ActionBtns.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import classNames from "classnames";
import { Dropdown } from "antd";
import { useSafeState } from "ahooks";
import { When } from "react-if";
import { flow } from "utils";
import { useI18n } from "hooks";

interface ActionBtnsProps {
  nodeInfo?: LogicFlow.Node;
  onDeleteNode?: (nodeId: string) => void;
  onRename?: () => void;
}

const ActionBtns = (props: ActionBtnsProps) => {
  const { nodeInfo, onDeleteNode, onRename } = props;
  const i18n = useI18n();
  const hoverBg = "rgba(0, 0, 0, 0.1)";
  const [showOptions, setShowOptions] = useSafeState(false);
  return (
    <div className={classNames(styles.container)}>
      <When condition={flow.isTestRunableNode(nodeInfo?.type)}>
        <Tip text={i18n.text("block.flow.action.btn.text.hint")}>
          <Icon
            size={20}
            button
            type={IconType.TRIANGLE_RIGHT}
            hoverBgColor={hoverBg}
          />
        </Tip>
      </When>
      <Dropdown
        open={showOptions}
        onOpenChange={setShowOptions}
        menu={{
          items: [
            {
              key: "rename",
              label: i18n.text("common.rename"),
              onClick: onRename,
            },
            {
              key: "delete",
              label: i18n.text("common.delete"),
              onClick: () => onDeleteNode?.(nodeInfo?.id),
            },
          ],
        }}
      >
        <span>
          <Icon
            size={20}
            button
            type={IconType.KEBAB_VERTICAL}
            hoverBgColor={hoverBg}
          />
        </span>
      </Dropdown>
    </div>
  );
};

export default ActionBtns;
