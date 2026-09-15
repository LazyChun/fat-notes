import React from "react";
import { Tip, Icon } from "components";
import { useI18n } from "hooks";
import { IconType } from "enums";

interface FixLayoutProps {
  isBgDark: boolean;
}

const FixLayout = (props: FixLayoutProps) => {
  const { isBgDark } = props;
  const i18n = useI18n();
  return (
    <Tip text={i18n.text("block.flow.zoom.fixLayout.hint")}>
      <Icon
        style={{ color: isBgDark ? "white" : undefined }}
        size={20}
        button
        type={IconType.LAYOUT}
      />
    </Tip>
  );
};

export default FixLayout;
