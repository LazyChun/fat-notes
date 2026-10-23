import React, { useEffect, useRef } from "react";
import classNames from "classnames";
import styles from "./SearchResultItem.less";
import { Icon, HighLightText } from "components";
import { trim } from "lodash";
import { useI18n } from "hooks";
import { When } from "react-if";
import { board } from "utils";
import { GridStack } from "gridstack";
import { usePaletteBlockClick } from "../../../../usePaletteBlockClick";

interface SearchResultItemProps {
  menuItem: Block.BlockTypeItem;
  searchValue?: string;
}

//组件菜单查询结果单项
const SearchResultItem = (props: SearchResultItemProps) => {
  const { menuItem, searchValue } = props;
  const i18n = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const paletteClick = usePaletteBlockClick({
    type: menuItem.type,
    subType: menuItem.id,
    name: menuItem.name,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    (el as any).gridstackNode = {
      w: board.getBlockW(menuItem.type),
      h: board.getBlockH(menuItem.type),
      blockType: menuItem.type,
      blockSubType: menuItem.id,
      blockName: menuItem.name,
    };
    GridStack.setupDragIn([el], {
      helper: "clone",
      appendTo: "body",
    });
  }, [menuItem.type, menuItem.id, menuItem.name]);

  return (
    <div
      ref={ref}
      className={classNames(styles.container)}
      onPointerDown={paletteClick.onPointerDown}
      onPointerMove={paletteClick.onPointerMove}
      onPointerUp={paletteClick.onPointerUp}
      {...({
        "gs-w": board.getBlockW(menuItem.type),
        "gs-h": board.getBlockH(menuItem.type),
        "gs-x": 0,
        "gs-y": 0,
      } as any)}
    >
      <div
        className={classNames(styles.cardImg, {
          [styles.cardImg_small]: true,
        })}
      >
        <div className={classNames(styles.img)}>
          <When condition={!!menuItem?.iconUrl}>
            <img
              src={menuItem.iconUrl}
              alt={menuItem.name}
              style={{ width: 48, height: 48, objectFit: "contain" }}
            />
          </When>
          <When condition={!menuItem?.iconUrl && !!menuItem?.iconType}>
            <Icon type={menuItem.iconType} size={48} />
          </When>
        </div>
      </div>
      <div className={styles.title}>
        <HighLightText searchText={trim(searchValue)}>
          {board.getBlockTypeName(menuItem.type, i18n.text)}
        </HighLightText>
      </div>
    </div>
  );
};

export default SearchResultItem;
