import React from "react";
import styles from "./FilesTitle.less";
import classNames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { onLoadCatalogs, onNewPending } from "reducers/book/bookSlice";
import { useAppDispatch } from "reducers/store";

interface FilesTitleProps {
  title: string;
}

const FilesTitle = (props: FilesTitleProps) => {
  const { title } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 刷新文件列表
  const handleReload = () => {
    dispatch(onLoadCatalogs({ noLoading: false }));
  };
  // 创建新文件
  const handleNew = () => {
    dispatch(onNewPending(undefined));
  };

  return (
    <div className={classNames(styles.container)}>
      <div>{title}</div>
      <div
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        className={classNames(styles.buttons, "filesButton")}
      >
        <Tip placement={"bottom"} text={i18n.text("common.newFile")}>
          <Icon
            onClick={() => handleNew()}
            type={IconType.NEW_FILE}
            button={true}
            size={16}
          />
        </Tip>

        <Tip placement={"bottom"} text={i18n.text("common.explorer")}>
          <Icon
            onClick={() => {
              handleReload();
            }}
            type={IconType.REFRESH}
            button={true}
            size={16}
          />
        </Tip>
      </div>
    </div>
  );
};

export default FilesTitle;
