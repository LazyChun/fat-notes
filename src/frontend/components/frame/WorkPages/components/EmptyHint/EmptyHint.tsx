import React from "react";
import styles from "./EmptyHint.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onCreateNew } from "reducers/frame/workSlice";

// 无面板时的空提示
const EmptyHint = () => {
  const dispatch = useAppDispatch();
  // 新建空文件
  const handleCreate = () => {
    dispatch(onCreateNew());
  };
  return (
    <div
      onDoubleClick={() => {
        handleCreate();
      }}
      className={styles.container}
    >
      <div>Empty</div>
    </div>
  );
};

export default EmptyHint;
