import React from "react";
import styles from "./ActionOptions.less";
import {
  DrillAction,
  LinkAction,
  RelateAction,
  SwitchSceneAction,
} from "./components";
import { Switch, Case } from "react-if";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onEditAction } from "reducers/block/blockActionSlice";
import { ActionName } from "./components/common";

interface ActionOptionsProps {
  action?: Block.Action;
}

const ActionOptions = (props: ActionOptionsProps) => {
  const { action } = props;
  const dispatch = useAppDispatch();
  const handleUpdateValue = (key: string, value: any) => {
    dispatch(onEditAction({ ...action, [key]: value }));
  };
  const handleUpdateActionParams = (params: object) => {
    dispatch(onEditAction({ ...action, ...params }));
  };
  return (
    <div className={styles.container}>
      <ActionName
        action={action}
        onUpdateActionParams={handleUpdateActionParams}
      />
      <Switch>
        <Case condition={action.actionId === "linkTo"}>
          <LinkAction action={action} onUpdateValue={handleUpdateValue} />
        </Case>
        <Case condition={action.actionId === "drill"}>
          <DrillAction action={action} onUpdateValue={handleUpdateValue} />
        </Case>
        <Case condition={action.actionId === "relate"}>
          <RelateAction action={action} onUpdateValue={handleUpdateValue} />
        </Case>
        <Case condition={action.actionId === "switchScene"}>
          <SwitchSceneAction
            action={action}
            onUpdateValue={handleUpdateValue}
          />
        </Case>
      </Switch>
    </div>
  );
};

export default ActionOptions;
