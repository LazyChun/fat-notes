import React, { useContext, useLayoutEffect, useMemo, useRef } from "react";
import styles from "./MenusPanel.less";
import { MenusLevel, MenusEmpty } from "./components";
import { action, basic } from "utils";
import { BlockActionsContext, BlockContext } from "contexts";
import { useClickAway, useSafeState } from "ahooks";
import classNames from "classnames";
import { If, Then, Else } from "react-if";
import { isEmpty, isEqual, uniq } from "lodash";
import { useI18n, useDbs } from "hooks";
import { useAppSelector } from "reducers/store";

interface MenusPanelProps {
  bConfig: Block.Item;
  chartId: string;
}

// 菜单安全距离
const SAFE_DISTANCE = 20;

interface IMenuState {
  x: number;
  y: number;
  chartW: number;
  chartH: number;
}

// 菜单面板
const MenusPanel = (props: MenusPanelProps) => {
  const { bConfig, chartId } = props;
  const i18n = useI18n();
  const { actionState, setActionState, onClose } =
    useContext(BlockActionsContext);
  const { wrapId } = useContext(BlockContext);
  const [menuState, setMenuState] = useSafeState<IMenuState>({
    x: 0,
    y: 0,
    chartW: actionState.blockW,
    chartH: actionState.blockH,
  });
  const { getDsColByQueriesAndDsColId } = useDbs();
  const queries = bConfig.reqParams?.queries;
  const drillEventItem = useAppSelector(
    (state) =>
      state.eventAction.actionsStorage[bConfig.boardId]?.find(
        (item) =>
          item.type === "drill" &&
          item.fromBlockId === bConfig.id &&
          item.toBlockId === bConfig.id
      ),
    isEqual
  );
  // 面板div
  const menusRef = useRef<HTMLDivElement>(null);
  // 对未开启的事件进行过滤
  const wActions = useMemo(() => {
    const actions = bConfig.actions || [];
    return actions.filter((item) => {
      if (
        item.enable === false &&
        !action.hasChildrenEnable(item.id, actions)
      ) {
        return false;
      }
      if (
        item.actionId === "drill" &&
        !action.hasChildrenEnable(item.id, actions)
      ) {
        return false;
      }
      return true;
    });
  }, [bConfig.actions]);

  const actionNodes = useMemo(() => {
    const drillActions =
      bConfig.actions?.filter((w) => w.actionId === "drill" && w.enable) || [];

    let aNodes = action.actionsToTreeNode(wActions || []);
    if (
      !isEmpty(drillActions) &&
      drillActions.find((dA) => !isEmpty(dA.drill?.dimensions))
    ) {
      let dims: string[] = [];
      drillActions.forEach((item) => {
        const dimensions = item.drill?.dimensions || [];
        dims = dims.concat(dimensions);
      });
      dims = uniq(dims).filter(
        (dim) =>
          !drillEventItem?.params?.drillDimensions?.find(
            (d) => d.dsColId === dim
          )
      );

      if (!isEmpty(dims)) {
        const key = basic.uuid() + "_drill";
        const drillNode: BlockAction.ActionTreeNode = {
          id: key,
          key,
          name: i18n.text("action.drill.option"),
          title: i18n.text("action.drill.option"),
          actionId: "drill",
          enable: false,
          type: "system",
          children: dims.map((dim) => {
            const dimName =
              getDsColByQueriesAndDsColId(queries, dim)?.name || "";
            const children: BlockAction.ActionTreeNode[] = [];
            return {
              id: dim,
              key: dim,
              name: dimName,
              title: dimName,
              actionId: "drill",
              enable: true,
              type: "system",
              parentId: key,
              children: children,
            };
          }),
        };
        aNodes.push(drillNode);
      }
    }
    return aNodes;
  }, [wActions, bConfig.actions, queries, drillEventItem]);

  useClickAway(() => {
    onClose();
  }, [menusRef]);

  // 计算菜单边距安全距离坐标
  const calcSafeArea = () => {
    const boardWrapId = wrapId;
    // 仪表盘浮层挂在 #dashboard-wrap 中
    const {
      left: boxLeft,
      top: boxTop,
      width,
      height,
    } = document.getElementById(boardWrapId)?.getBoundingClientRect() || {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    };
    // 仪表盘滚动的高度
    const scrollY = document.getElementById(boardWrapId)?.scrollTop || 0;
    const chartDom = document.getElementById(chartId);
    // 当前图形的位置
    const { left: chartLeft, top: chartTop } =
      chartDom?.getBoundingClientRect() || { left: 0, top: 0 };
    // 组件的宽
    const componentsW = menusRef.current?.clientWidth || 110;
    // 组件的高
    const componentsH = menusRef.current?.clientHeight || 104;
    // 浮层位置
    let x = chartLeft + actionState.posX - boxLeft;
    let y = chartTop + actionState.posY - boxTop;
    // 兼容边界情况
    if (x + componentsW + SAFE_DISTANCE > width) {
      x = width - componentsW - SAFE_DISTANCE;
    }
    if (y + componentsH + SAFE_DISTANCE > height) {
      y = height - componentsH - SAFE_DISTANCE;
    }
    setMenuState({ ...menuState, x, y: y + scrollY });
  };

  useLayoutEffect(() => {
    calcSafeArea();
  }, [
    actionState.posX,
    actionState.posY,
    menusRef.current?.clientWidth,
    menusRef.current?.clientHeight,
  ]);

  return (
    <div
      ref={menusRef}
      className={classNames(styles.container, "actionMenus")}
      style={{
        left: `${Number(menuState.x)}px`,
        top: `${Number(menuState.y)}px`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <If condition={!isEmpty(actionNodes)}>
        <Then>
          <MenusLevel
            actionNodes={actionNodes}
            drillEventItem={drillEventItem}
          />
        </Then>
        <Else>
          <MenusEmpty />
        </Else>
      </If>
    </div>
  );
};

export default MenusPanel;
