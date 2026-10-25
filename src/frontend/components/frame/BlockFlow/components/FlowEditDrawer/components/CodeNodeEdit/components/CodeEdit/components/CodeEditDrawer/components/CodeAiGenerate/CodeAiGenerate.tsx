import React from "react";
import { useSafeState } from "ahooks";
import { Tip } from "components";
import { useI18n } from "hooks";
import { CodeAiGenerateModal } from "./components";
import styles from "./CodeAiGenerate.less";

interface CodeAiGenerateProps {
  codeType?: string;
  code?: string;
  node: LogicFlow.CodeNode;
  onApply: (code: string) => void;
}

const CodeAiGenerate = (props: CodeAiGenerateProps) => {
  const { codeType, code, node, onApply } = props;
  const i18n = useI18n();
  const [open, setOpen] = useSafeState(false);

  return (
    <div>
      <Tip text={i18n.text("flow.code.ai.generate")}>
        <button
          type="button"
          className={styles.icon}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
        >
          ✦
        </button>
      </Tip>
      <CodeAiGenerateModal
        open={open}
        onClose={() => setOpen(false)}
        codeType={codeType || "javascript"}
        code={code || ""}
        node={node}
        onApply={onApply}
      />
    </div>
  );
};

export default CodeAiGenerate;
