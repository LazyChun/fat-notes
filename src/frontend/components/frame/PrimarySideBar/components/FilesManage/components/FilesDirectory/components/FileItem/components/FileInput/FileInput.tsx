import React, { useEffect, useRef } from "react";
import { Input, InputRef } from "antd";
import styles from "./FileInput.less";
import classNames from "classnames";
import { useSafeState } from "ahooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onCreateFile, onRenameFile } from "reducers/book/bookSlice";

// 文件输入
const FileInput = () => {
  const inputRef = useRef<InputRef>();
  // 文件名称
  const [name, setName] = useSafeState("");
  // 重命名分类
  const renamingCatalog = useAppSelector((state) => state.book.renamingCatalog);
  // 创建源
  const creatingOriginalCatalog = useAppSelector(
    (state) => state.book.creatingOriginalCatalog
  );
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const dispatch = useAppDispatch();
  useEffect(() => {
    // 自动聚焦
    inputRef.current.focus();
  }, []);

  // 确认新建文件
  const handleSaveFile = () => {
    if (renamingCatalog) {
      dispatch(onRenameFile({ id: renamingCatalog, name }));
    } else {
      const newPageInfo = pageInfos.find((item) => item.id === "new");
      if (newPageInfo.parentId === creatingOriginalCatalog) {
        dispatch(onCreateFile({ name, parentId: newPageInfo.parentId }));
      } else {
        dispatch(onCreateFile({ name, currentId: creatingOriginalCatalog }));
      }
    }
  };

  useEffect(() => {
    if (renamingCatalog) {
      const renamingCatalogInfo = pageInfos.find(
        (item) => item.id === renamingCatalog
      );
      if (renamingCatalogInfo) {
        setName(renamingCatalogInfo.name);
      }
    }
  }, [renamingCatalog]);

  return (
    <div className={classNames(styles.container)}>
      <Input
        ref={inputRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={classNames(styles.newInput)}
        size="small"
        onKeyDown={(k) => {
          if (k.code === "Enter") {
            k.preventDefault();
            inputRef.current?.blur();
          }
        }}
        onBlur={() => handleSaveFile()}
      />
    </div>
  );
};

export default FileInput;
