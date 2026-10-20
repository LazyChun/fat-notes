import React from "react";
import styles from "./WinButtons.less";
import classnames from "classnames";
import { If, Else, Then } from "react-if";
import {
  maxWin,
  minWin,
  restoreWin,
  onSaveLayout,
} from "reducers/frame/frameSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { IconType, WinStatus } from "enums";
import { WinButton } from "../";
import { Icon } from "components";
import { getWindowUid } from "@/utils/windowUid";

// win按钮
const WinButtons = () => {
  const winStatus = useAppSelector((state) => state.frame.winStatus);
  const dispatch = useAppDispatch();
  return (
    <div className={classnames(styles.container)}>
      <WinButton
        onClick={() => {
          dispatch(minWin());
        }}
      >
        <Icon size={16} type={IconType.WIN_MIN}></Icon>
      </WinButton>
      <If condition={winStatus === WinStatus.Max}>
        <Then>
          <WinButton
            onClick={() => {
              dispatch(restoreWin());
            }}
          >
            <Icon size={16} type={IconType.WIN_RESTORE}></Icon>
          </WinButton>
        </Then>
        <Else>
          <WinButton
            onClick={() => {
              dispatch(maxWin());
            }}
          >
            <Icon size={16} type={IconType.WIN_MAX}></Icon>
          </WinButton>
        </Else>
      </If>
      <WinButton
        isClose={true}
        onClick={() => {
          const uid = getWindowUid();
          // 保存失败也要关闭，避免卡在 then 链上关不掉
          Promise.resolve(dispatch(onSaveLayout())).finally(() => {
            $.get(`/closeWindow/${uid}`);
          });
        }}
      >
        <Icon size={16} type={IconType.CLOSE}></Icon>
      </WinButton>
    </div>
  );
};

export default WinButtons;
