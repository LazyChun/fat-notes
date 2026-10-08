import React from "react";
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
    <div className={styles.box}>
      <input
        className={styles.input}
        placeholder={i18n.text("search.files.exclude.placeholder")}
        value={filesExclude}
        spellCheck={false}
        onChange={(e) => dispatch(setFilesExclude(e.target.value))}
      />
    </div>
  );
};

export default FilesExclude;
