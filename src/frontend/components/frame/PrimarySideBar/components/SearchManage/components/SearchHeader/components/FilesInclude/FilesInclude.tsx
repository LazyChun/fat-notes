import React from "react";
import { Input } from "antd";
import styles from "./FilesInclude.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setFilesInclude } from "reducers/search/contentSearchSlice";
import { useI18n } from "hooks";

const FilesInclude = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const filesInclude = useAppSelector(
    (state) => state.contentSearch.filesInclude,
  );

  return (
    <Input
      className={styles.input}
      placeholder={i18n.text("search.files.include.placeholder")}
      value={filesInclude}
      onChange={(e) => dispatch(setFilesInclude(e.target.value))}
    />
  );
};

export default FilesInclude;
