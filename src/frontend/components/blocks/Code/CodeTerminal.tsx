import React, { useEffect, useRef } from "react";
import classNames from "classnames";
import { Button } from "antd";
import { ClearOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import styles from "./Code.less";
import type { CodeLogLine } from "./runCode";

interface CodeTerminalProps {
  lines: CodeLogLine[];
  onClear: () => void;
}

const CodeTerminal = (props: CodeTerminalProps) => {
  const { lines, onClear } = props;
  const i18n = useI18n();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [lines]);

  return (
    <div className={styles.terminal}>
      <div className={styles.terminalBar}>
        <span>{i18n.text("block.code.terminal")}</span>
        <Button
          type="text"
          size="small"
          icon={<ClearOutlined />}
          onClick={onClear}
        >
          {i18n.text("block.code.terminal.clear")}
        </Button>
      </div>
      <div className={styles.terminalBody} ref={scroller}>
        {lines.length === 0 ? (
          <div className={classNames(styles.line, styles.system)}>
            {i18n.text("block.code.terminal.empty")}
          </div>
        ) : (
          lines.map((line, index) => (
            <div
              key={`${index}-${line.level}`}
              className={classNames(styles.line, styles[line.level])}
            >
              {line.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default CodeTerminal;
