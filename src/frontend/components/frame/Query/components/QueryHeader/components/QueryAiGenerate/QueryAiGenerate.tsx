import React from "react";
import { useSafeState } from "ahooks";
import { Tip } from "components";
import { useI18n } from "hooks";
import { QueryAiGenerateModal } from "./components";
import styles from "./QueryAiGenerate.less";

const QueryAiGenerate = () => {
  const i18n = useI18n();
  const [open, setOpen] = useSafeState(false);

  return (
    <div>
      <Tip text={i18n.text("query.ai.generate")}>
        <span
          className={styles.icon}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
        >
          ✦
        </span>
      </Tip>
      <QueryAiGenerateModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
};

export default QueryAiGenerate;
