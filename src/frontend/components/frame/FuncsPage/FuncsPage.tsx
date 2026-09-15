import React, { useEffect, useMemo } from "react";
import { Empty } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onActiveFuncTab,
  onCloseFuncTab,
  onReorderFuncTab,
} from "reducers/func/funcSlice";
import { BlockType, DEFAULT_BLOCK_SIZE } from "enums";
import { block } from "utils";
import { useI18n } from "hooks";
import styles from "./FuncsPage.less";
import { FuncBoard, FuncTabs } from "./components";

const toPositiveInt = (value: unknown): number | undefined => {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  const v = Math.floor(n);
  if (v <= 0) return undefined;
  return v;
};

const FuncsPage = () => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const tabs = useAppSelector((state) => state.func.tabs);
  const activeFuncId = useAppSelector((state) => state.func.activeFuncId);

  useEffect(() => {
    if (!tabs.length) {
      return;
    }
    const existed = tabs.some((tab) => tab.funcId === activeFuncId);
    if (!existed) {
      dispatch(onActiveFuncTab(tabs[0].funcId));
    }
  }, [activeFuncId, dispatch, tabs]);

  const activeTab = useMemo(() => {
    if (!tabs.length) {
      return undefined;
    }
    return tabs.find((tab) => tab.funcId === activeFuncId) || tabs[0];
  }, [activeFuncId, tabs]);

  const buildBlockItem = (tab: FuncState.FuncTab): Block.Item => {
    const conf = block.getDefaultBlockConf(BlockType.functionRender);
    const funcId = tab.funcId;
    const queryId = `func_query_${funcId}`;
    const emptyFilters: Block.Filter[] = [];
    const emptyFuncs: Block.DataFunction[] = [];
    const defaultSize = DEFAULT_BLOCK_SIZE[BlockType.functionRender] || {
      w: 24,
      h: 16,
    };
    const panelW = toPositiveInt(tab.panelW);
    const panelH = toPositiveInt(tab.panelH);
    return {
      id: `func_render_${funcId}`,
      boardId: tab.boardId || funcId,
      type: BlockType.functionRender,
      title: tab.funcName || funcId,
      layout: {
        w: panelW || defaultSize.w || 24,
        h: panelH || defaultSize.h || 16,
        x: 0,
        y: 0,
      },
      reqParams: {
        queries: [
          {
            id: queryId,
            refId: "A",
            type: "query",
            show: true,
            dataConfig: {
              dsTableId: "",
              filters: emptyFilters,
              funcs: emptyFuncs,
              queryType: "range",
            },
          },
        ],
      },
      commonOptions: conf.commonOptions,
      showTitle: conf.showTitle,
      options: {
        ...conf.options,
        functionRender: {
          ...(conf.options?.functionRender || {}),
          funcId,
        },
      },
    } as Block.Item;
  };

  const blockItemMap = useMemo(() => {
    return new Map(
      tabs.map((tab) => [tab.funcId, buildBlockItem(tab)] as const),
    );
  }, [tabs]);

  const cachedFuncIds = useMemo(() => {
    if (!tabs.length) {
      return [];
    }
    const MAX_CACHE = 10;
    if (tabs.length <= MAX_CACHE) {
      return tabs.map((t) => t.funcId);
    }
    const activeIdx = Math.max(
      0,
      tabs.findIndex((t) => t.funcId === activeFuncId),
    );
    const byDistance = tabs
      .map((t, idx) => ({
        funcId: t.funcId,
        distance: Math.abs(idx - activeIdx),
        idx,
      }))
      .sort((a, b) => {
        if (a.distance !== b.distance) return a.distance - b.distance;
        return a.idx - b.idx;
      })
      .slice(0, MAX_CACHE);
    const keepSet = new Set(byDistance.map((t) => t.funcId));
    return tabs.map((t) => t.funcId).filter((fid) => keepSet.has(fid));
  }, [activeFuncId, tabs]);

  return (
    <div className={styles.container}>
      <FuncTabs
        tabs={tabs}
        activeFuncId={activeFuncId}
        onActive={(funcId) => dispatch(onActiveFuncTab(funcId))}
        onClose={(funcId) => dispatch(onCloseFuncTab(funcId))}
        onReorder={(fromFuncId, toFuncId) =>
          dispatch(onReorderFuncTab({ fromFuncId, toFuncId }))
        }
      />
      <div className={styles.content}>
        {activeTab ? (
          <div className={styles.renderWrap}>
            {cachedFuncIds.map((funcId) => {
              const tab = tabs.find((t) => t.funcId === funcId);
              if (!tab) return null;
              const blockItem = blockItemMap.get(funcId);
              if (!blockItem) return null;
              const visible = funcId === activeFuncId;
              return (
                <div
                  key={funcId}
                  style={{
                    visibility: visible ? "visible" : "hidden",
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: visible ? 1 : -1,
                    pointerEvents: visible ? "auto" : "none",
                  }}
                >
                  <FuncBoard blockItem={blockItem} />
                </div>
              );
            })}
          </div>
        ) : (
          <div className={styles.empty}>
            <Empty description={i18n.text("funcs.page.empty")} />
          </div>
        )}
      </div>
    </div>
  );
};

export default FuncsPage;
