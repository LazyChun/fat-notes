/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:56:23
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:56:23
 */
import React, { CSSProperties, useContext, useMemo } from "react";
import styles from "./TitleActions.less";
import classNames from "classnames";
import { Switch, Case, Default, When } from "react-if";
import { ActionsButton } from "..";
import { MulitHighLight } from "components";
import { BlockContext } from "contexts";
import { useBoardVariables, useI18n } from "hooks";
import { board } from "utils";
import { replaceBoardVariables } from "@/utils/boardVariable";
interface TitleActionsProps {
  title?: string;
  // 标题位置  left center right
  align?: string;
  // 组件数据
  item: Block.Item;
  // 是否是配置状态
  inConfig?: boolean;
  // 隐藏名称
  hideName?: boolean;
}

// 标题与操作
const TitleActions = (props: TitleActionsProps) => {
  const { title, align, item, inConfig, hideName } = props;
  const { readonly } = useContext(BlockContext);
  const i18n = useI18n();
  const variableValues = useBoardVariables(item.boardId);
  const base = item.commonOptions;
  const titleHightLight = base?.titleHighLight || [];
  const showTitle = !hideName && item.showTitle;
  // 未填写标题时用类型名，插件卡片头部才有可拖拽、可编辑的名字 - AgentCode
  const displayTitle = replaceBoardVariables(
    title || item.defaultTitle || board.getBlockTypeName(item.type, i18n.text),
    variableValues,
  );
  // 标题样式
  const titleStyle = useMemo(() => {
    let style: CSSProperties = {};
    if (base.titleBold) {
      style.fontWeight = "bold";
    }
    if (base.titleItalic) {
      style.fontStyle = "italic";
    }
    if (base.titleColor) {
      style.color = base.titleColor;
    }
    return style;
  }, [base.titleBold, base.titleItalic, base.titleColor]);

  const showActions = !inConfig && !readonly;

  return (
    <div className={classNames(styles.container)}>
      <Switch>
        <Case condition={align === "right"}>
          <When condition={showActions}>
            <ActionsButton item={item} />
          </When>
          <When condition={showTitle}>
            <div className={classNames(styles.title)} style={titleStyle}>
              <MulitHighLight
                highLightFontWeight={base.titleBold ? 800 : 600}
                items={titleHightLight}
              >
                {displayTitle}
              </MulitHighLight>
            </div>
          </When>
        </Case>
        <Default>
          <When condition={showTitle}>
            <div className={classNames(styles.title)} style={titleStyle}>
              <MulitHighLight
                highLightFontWeight={base.titleBold ? 800 : 600}
                items={titleHightLight}
              >
                {displayTitle}
              </MulitHighLight>
            </div>
          </When>
          <When condition={showActions}>
            <ActionsButton item={item} />
          </When>
        </Default>
      </Switch>
    </div>
  );
};

export default TitleActions;
