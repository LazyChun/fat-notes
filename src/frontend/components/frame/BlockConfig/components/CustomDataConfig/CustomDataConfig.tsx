import React from "react";
import styles from "./CustomDataConfig.less";
import { IFrameDataConfig, SpiderDataConfig } from "./components";
import { useAppSelector } from "reducers/store";
import { Case, Switch } from "react-if";
import { BlockType } from "enums";

// 自定义配置
const CustomDataConfig = () => {
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  return (
    <div className={styles.container}>
      <Switch>
        <Case condition={currentBlock?.type === BlockType.iframe}>
          <IFrameDataConfig />
        </Case>
        <Case condition={currentBlock?.type === BlockType.spider}>
          <SpiderDataConfig />
        </Case>
      </Switch>
    </div>
  );
};

export default CustomDataConfig;
