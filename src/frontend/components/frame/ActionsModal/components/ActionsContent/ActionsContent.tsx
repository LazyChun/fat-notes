import React, { useMemo } from "react";
import styles from "./ActionsContent.less";
import { ActionMenus, ActionOptions } from "../";
import { useAppSelector } from "reducers/store";
import { Splitter, Empty, Flex } from "antd";
import { Else, If, Then } from "react-if";

interface ActionsContentProps {
  wConig: Block.Item;
  saveLoading: boolean;
  dataLoading: boolean;
}

const ActionsContent = (props: ActionsContentProps) => {
  const { wConig, saveLoading, dataLoading } = props;
  const actions = wConig.actions;
  const selectedAction = useAppSelector(
    (state) => state.blockAction.selectedAction
  );

  return (
    <div className={styles.container}>
      <Splitter className={styles.splitContainer}>
        <Splitter.Panel defaultSize="30%" min="15%" max="45%">
          <ActionMenus wConig={wConig} />
        </Splitter.Panel>
        <Splitter.Panel>
          <If condition={!!selectedAction}>
            <Then>
              <ActionOptions action={selectedAction} />
            </Then>
            <Else>
              <Flex style={{ height: "100%" }} justify="center" align="center">
                <Empty />
              </Flex>
            </Else>
          </If>
        </Splitter.Panel>
      </Splitter>
    </div>
  );
};

export default ActionsContent;
