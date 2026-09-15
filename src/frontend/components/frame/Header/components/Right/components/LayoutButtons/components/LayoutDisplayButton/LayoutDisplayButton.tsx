import React, { MouseEvent } from "react";
import styles from "./LayoutDisplayButton.less";
import classnames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { If, Else, Then } from "react-if";

interface LayoutDisplayButtonProps {
  showIconType: IconType;
  hideIconType: IconType;
  // 是否已展示
  showed: boolean;
  onShow: (show: boolean) => void;
}

// 布局展示按钮
const LayoutDisplayButton = (props: LayoutDisplayButtonProps) => {
  const { onShow, showed, showIconType, hideIconType } = props;
  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onShow(!showed);
  };
  return (
    <div onClick={handleClick} className={classnames(styles.container)}>
      <If condition={showed}>
        <Then>
          <Icon size={16} type={showIconType} />
        </Then>
        <Else>
          <Icon size={16} type={hideIconType} />
        </Else>
      </If>
    </div>
  );
};

export default LayoutDisplayButton;
