import React, { forwardRef } from "react";
import styles from "./MenuButton.less";
import classnames from "classnames";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onActiveHeaderMenu } from "reducers/frame/frameSlice";

interface MenuButtonProps extends React.HTMLAttributes<HTMLDivElement> {
  menu: FrameState.Menu;
  opened: boolean;
}

// 菜单按钮
const MenuButton = forwardRef<HTMLDivElement, MenuButtonProps>((props, ref) => {
  const i18n = useI18n();
  const { menu, opened, onMouseEnter, className, ...restProps } = props;
  // 头部激活的菜单id
  const activeHeaderMenuId = useAppSelector(
    (state) => state.frame.activeHeaderMenuId,
  );
  const dispatch = useAppDispatch();
  const handleMouveEnter: React.MouseEventHandler<HTMLDivElement> = (e) => {
    if (activeHeaderMenuId && activeHeaderMenuId !== menu.id) {
      dispatch(onActiveHeaderMenu(menu.id));
    }
    onMouseEnter?.(e);
  };

  // Use locale-specific name if available, otherwise fall back to i18n key
  const displayName = i18n.field(menu, "name") || i18n.text(menu.name);

  return (
    <div
      {...restProps}
      ref={ref}
      onMouseEnter={handleMouveEnter}
      className={classnames(styles.container, className, {
        [styles.opened]: opened,
      })}
    >
      {displayName}
    </div>
  );
});

export default MenuButton;
