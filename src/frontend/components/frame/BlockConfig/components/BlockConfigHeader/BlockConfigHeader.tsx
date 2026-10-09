import React, { useContext } from "react";
import styles from "./BlockConfigHeader.less";
import classNames from "classnames";
import { Button, Space } from "antd";
import { useI18n, useValidForm } from "hooks";
import { Icon, TimeSelector } from "components";
import { IconType } from "enums";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  onClose,
  onAddBlock,
  onEditBlock,
} from "reducers/block/blockEditSlice";
import { TimeContext } from "contexts";

interface BlockConfigHeaderProps {
  // 文件名称
  boardName?: string;
}

// 组件配置头部
const BlockConfigHeader = (props: BlockConfigHeaderProps) => {
  const { boardName } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const saveLoading = useAppSelector((state) => state.blockEdit.saveLoading);

  const dataLoading = useAppSelector((state) => state.blockEdit.dataLoading);

  const { onValid } = useValidForm();

  const { startTime, endTime, relativeTime, onUpdateTime } =
    useContext(TimeContext);

  // 关闭弹框
  const handleClose = () => {
    dispatch(onClose({}));
  };
  // 保存组件
  const handleSaveBlock = async () => {
    const valid = await onValid();
    if (!valid) {
      return;
    }
    if (currentBlock.id === "new") {
      dispatch(onAddBlock({ fromSaveButton: true }));
    } else {
      dispatch(onEditBlock());
    }
  };
  // 运行：按当前配置重新查询预览数据
  const handleRun = () => {
    onUpdateTime(relativeTime, startTime, endTime);
  };

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.left)}>
        <Icon
          onClick={() => handleClose()}
          button
          type={IconType.ARROW_LEFT}
        ></Icon>
        <div className={styles.title}>
          {boardName || "--"}/{currentBlock?.title || "--"}
        </div>
      </div>
      <div>
        <Space>
          <TimeSelector
            showRefresh={true}
            startTime={startTime}
            endTime={endTime}
            relativeTime={relativeTime}
            onUpdateTime={onUpdateTime}
          />
          <Button
            color="primary"
            loading={dataLoading}
            className={classNames(styles.runButton)}
            variant={"outlined"}
            onClick={handleRun}
          >
            <Space size={2}>
              <Icon size={16} type={IconType.RUN}></Icon>
              {i18n.text("common.run")}
            </Space>
          </Button>
          <Button
            loading={saveLoading}
            onClick={() => (saveLoading ? null : handleSaveBlock())}
            type={"primary"}
          >
            {i18n.text("common.save")}
          </Button>
        </Space>
      </div>
    </div>
  );
};

export default BlockConfigHeader;
