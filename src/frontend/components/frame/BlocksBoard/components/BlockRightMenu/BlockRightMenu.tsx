import React from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import {
  CHAT_INPUT_ADD_REF_EVENT,
  type ChatRef,
} from "@/components/frame/FatAgentChat/types";
import "./BlockRightMenu.less";

interface BlockRightMenuProps {
  blockId: string;
  blockName?: string;
  blockType?: string;
  boardId: string;
  children: React.ReactNode;
}

// Right-click wrapper that exposes an "Add to AI chat" action for a block
// (card) on a board. Inserts a ref chip into the global chat input.
const BlockRightMenu: React.FC<BlockRightMenuProps> = ({
  blockId,
  blockName,
  blockType,
  boardId,
  children,
}) => {
  const i18n = useI18n();

  const handleAddToChat = () => {
    const ref: ChatRef = {
      id: `block:${blockId}`,
      type: "block",
      label: blockName || blockId,
      blockId,
      blockType,
      boardId,
    };
    window.dispatchEvent(
      new CustomEvent(CHAT_INPUT_ADD_REF_EVENT, { detail: ref }),
    );
  };

  return (
    <RightMenu
      items={[
        {
          id: "addToChat",
          title: i18n.text("chat.context.addToChat"),
          onClick: handleAddToChat,
        },
      ]}
    >
      {children}
    </RightMenu>
  );
};

export default BlockRightMenu;
