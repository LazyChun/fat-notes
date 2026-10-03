import React, { Key } from "react";
import styles from "./FilesCollapse.less";
import classnames from "classnames";
import { PrimaryCollapse } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { FilesDirectory } from "../";
import { onUpdatedFilesDirectoryExpandedKeys } from "reducers/book/bookSlice";
import { Icon } from "components";
import { IconType } from "enums";
import { FilesTitle } from "./components";

interface FilesCollapseProps {}

// 文件折叠框
const FilesCollapse = (props: FilesCollapseProps) => {
  // 目录加载状态
  const catalogsLoading = useAppSelector((state) => state.book.catalogsLoading);
  const dispatch = useAppDispatch();
  // 文件下拉面板是否展开
  const filesDirectoryExpandedKeys = useAppSelector(
    (state) => state.book.filesDirectoryExpandedKeys,
  );

  // 更新展开面板
  const handleUpdateExpanededKeys = (keys: Key[]) => {
    dispatch(
      onUpdatedFilesDirectoryExpandedKeys(
        keys.map((k) => (typeof k === "bigint" ? String(k) : k)),
      ),
    );
  };
  return (
    <div className={classnames(styles.container)}>
      <PrimaryCollapse
        key={String(catalogsLoading)}
        activeKey={filesDirectoryExpandedKeys}
        onChange={handleUpdateExpanededKeys}
        expandIcon={(item) => {
          return (
            <div className={classnames(styles.icon)}>
              {item.isActive ? (
                <Icon size={16} type={IconType.CHEVRON_DOWN} />
              ) : (
                <Icon size={16} type={IconType.CHEVRON_RIGHT} />
              )}
            </div>
          );
        }}
        items={[
          {
            key: "files",
            label: <FilesTitle />,
            children: <FilesDirectory />,
          },
        ]}
      />
    </div>
  );
};

export default FilesCollapse;
