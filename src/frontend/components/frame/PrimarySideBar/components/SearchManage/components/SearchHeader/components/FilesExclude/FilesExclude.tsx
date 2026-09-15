import React from "react";
import { Input } from "antd";
import styles from "./FilesExclude.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setFilesExclude } from "reducers/search/contentSearchSlice";
import { useI18n } from "hooks";

const FilesExclude = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const filesExclude = useAppSelector(
    (state) => state.contentSearch.filesExclude,
  );

  return (
    <Input
      className={styles.input}
      placeholder={i18n.text("search.files.exclude.placeholder")}
      value={filesExclude}
      onChange={(e) => dispatch(setFilesExclude(e.target.value))}
    />
  );
};

export default FilesExclude;
