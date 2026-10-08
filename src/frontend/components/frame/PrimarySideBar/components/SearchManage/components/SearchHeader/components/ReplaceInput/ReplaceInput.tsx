import React from "react";
import { Replace, ReplaceAll } from "lucide-react";
import { Tip } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setReplaceText } from "reducers/search/contentSearchSlice";
import styles from "./ReplaceInput.less";

const ReplaceInput = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const replaceText = useAppSelector(
    (state) => state.contentSearch.replaceText,
  );

  return (
    <div className={styles.box}>
      <input
        className={styles.input}
        placeholder={i18n.text("search.replace.placeholder")}
        value={replaceText}
        spellCheck={false}
        onChange={(e) => dispatch(setReplaceText(e.target.value))}
      />
      <div className={styles.controls}>
        <Tip title={i18n.text("search.replace")} type="tooltip">
          <button
            type="button"
            className={styles.toggle}
            aria-label={i18n.text("search.replace")}
          >
            <Replace size={14} />
          </button>
        </Tip>
        <Tip title={i18n.text("search.replaceAll")} type="tooltip">
          <button
            type="button"
            className={styles.toggle}
            aria-label={i18n.text("search.replaceAll")}
          >
            <ReplaceAll size={14} />
          </button>
        </Tip>
      </div>
    </div>
  );
};

export default ReplaceInput;
