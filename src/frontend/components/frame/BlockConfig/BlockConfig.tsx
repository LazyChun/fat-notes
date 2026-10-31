import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./BlockConfig.less";
import { FullScreenDrawer, ValidForm } from "components";
import {
  BlockConfigHeader,
  DisplayConfig,
  BlockDisplay,
  DataConfig,
  CustomDataConfig,
} from "./components";
import FilterDataConfig from "./components/DataConfig/components/FilterDataConfig/FilterDataConfig";
import TimeFilterDataConfig from "./components/DataConfig/components/TimeFilterDataConfig/TimeFilterDataConfig";
import VariableDataConfig from "./components/DataConfig/components/VariableDataConfig/VariableDataConfig";
import ExcelDataSourceConfig from "./components/DataConfig/components/ExcelDataSourceConfig/ExcelDataSourceConfig";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { Splitter } from "antd";
import { TimeContext } from "contexts";
import { onUpdateConfigTime } from "reducers/block/blockEditSlice";
import { Else, If, Then } from "react-if";
import { BlockType } from "enums";
import { getBlockType } from "@/pluginSdk/registry";
import type { BlockDataConfigDef } from "@/pluginSdk/types";
import { block as blockUtils } from "utils";

// 组件配置
const BlockConfig = () => {
  const blockEdit = useAppSelector((state) => state.blockEdit);
  const dispatch = useAppDispatch();
  const { currentBlock, startTime, endTime, refreshTime, relativeTime } =
    blockEdit;
  // #region debug-point A:drawer-render
  if (currentBlock) {
    fetch("http://127.0.0.1:7777/event",{method:"POST",body:JSON.stringify({sessionId:"edit-drawer-lag",runId:"pre-fix",hypothesisId:"A",location:"BlockConfig.tsx:render",msg:"[DEBUG] BlockConfig render",data:{},ts:Date.now()})}).catch(()=>{});
  }
  // #endregion
  const boards = useAppSelector((state) => state.board.boards);
  const board = boards.find((b) => b.id === currentBlock?.boardId);
  const onUpdateTime = (
    relativeTime: string,
    startTime: string,
    endTime: string
  ) => {
    dispatch(onUpdateConfigTime({ relativeTime, startTime, endTime }));
  };
  const blockType = currentBlock?.type;
  // 插件可在 registerBlockType 时用 dataConfig 声明隐藏或自定义下方数据区；
  // 原生未用查询的卡片由 needsDataConfigPanel 统一隐藏
  const pluginDataConfig = useMemo(() => {
    if (!blockType) {
      return undefined;
    }
    return getBlockType(blockType)?.dataConfig;
  }, [blockType]);
  const customDataConfig: BlockDataConfigDef | undefined =
    pluginDataConfig && typeof pluginDataConfig === "object"
      ? pluginDataConfig
      : undefined;
  const showDataConfig = blockUtils.needsDataConfigPanel(blockType);
  const showExcelDataSource = blockType === BlockType.excel;
  return (
    <TimeContext.Provider
      value={{ startTime, endTime, relativeTime, refreshTime, onUpdateTime }}
    >
      <FullScreenDrawer visible={!!currentBlock}>
        <ValidForm formData={currentBlock}>
          <div className={classNames(styles.container, "config")}>
            <BlockConfigHeader boardName={board?.name} />
            <div className={classNames(styles.content)}>
              <Splitter style={{ height: "100%" }}>
                <Splitter.Panel>
                  <Splitter orientation={"vertical"} style={{ height: "100%" }}>
                    <Splitter.Panel>
                      <BlockDisplay item={currentBlock} />
                    </Splitter.Panel>
                    {(showDataConfig || showExcelDataSource) && (
                      <Splitter.Panel
                        defaultSize={showExcelDataSource ? "32%" : undefined}
                        min={160}
                      >
                        {showExcelDataSource ? (
                          <ExcelDataSourceConfig />
                        ) : customDataConfig?.render ? (
                          customDataConfig.render()
                        ) : (
                          <If condition={blockType === BlockType.filter}>
                            <Then>
                              <FilterDataConfig />
                            </Then>
                            <Else>
                              <If condition={blockType === BlockType.timeFilter}>
                                <Then>
                                  <TimeFilterDataConfig />
                                </Then>
                                <Else>
                                  <If condition={blockType === BlockType.variable}>
                                    <Then>
                                      <VariableDataConfig />
                                    </Then>
                                    <Else>
                                      <If
                                        condition={[
                                          BlockType.iframe,
                                          BlockType.spider,
                                        ].includes(blockType as BlockType)}
                                      >
                                        <Then>
                                          <CustomDataConfig />
                                        </Then>
                                        <Else>
                                          <DataConfig />
                                        </Else>
                                      </If>
                                    </Else>
                                  </If>
                                </Else>
                              </If>
                            </Else>
                          </If>
                        )}
                      </Splitter.Panel>
                    )}
                  </Splitter>
                </Splitter.Panel>
                <Splitter.Panel defaultSize={400}>
                  <DisplayConfig />
                </Splitter.Panel>
              </Splitter>
            </div>
          </div>
        </ValidForm>
      </FullScreenDrawer>
    </TimeContext.Provider>
  );
};

export default BlockConfig;
