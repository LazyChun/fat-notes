import React, { useMemo } from "react";
import { BlockFrame } from "../";
import classNames from "classnames";
import styles from "./Text.less";
import { Tooltip } from "antd";
import { If, Then, Else } from "react-if";
import { useSafeState } from "ahooks";
import { MulitHighLight } from "components";
import { useBlockInputBindings } from "hooks";

interface TextProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Text = (props: TextProps) => {
  const { item, inConfig } = props;
  const textProperty = item.options?.text;
  const { inputValues } = useBlockInputBindings({ bConfig: item });
  const [contentVisibility, setVisibility] = useSafeState<"hidden" | undefined>(
    "hidden",
  );

  const substitutedContent = useMemo(() => {
    const content = textProperty.content || "";
    if (!inputValues || Object.keys(inputValues).length === 0) {
      return content;
    }

    let res = content;
    Object.entries(inputValues).forEach(([key, val]) => {
      const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(
        `\\$${escapedKey}(?:&|(?![a-zA-Z0-9_]))`,
        "g",
      );

      let replacement = "";
      if (val === undefined || val === null) {
        replacement = "";
      } else if (typeof val === "object") {
        replacement = JSON.stringify(val);
      } else {
        replacement = String(val);
      }
      res = res.replace(regex, replacement);
    });
    return res;
  }, [inputValues, textProperty.content]);

  const text = useMemo(() => {
    return substitutedContent.replace(/ /g, "\xa0");
  }, [substitutedContent]);

  const fontStyle = {
    fontSize: textProperty.fontSize,
    color: textProperty.fontColor,
    fontWeight: textProperty.bold ? "bold" : undefined,
    fontStyle: textProperty.italic ? "italic" : undefined,
  };

  // 文本内容
  const textContent = useMemo(() => {
    if (textProperty.textHighLight?.length) {
      return (
        <MulitHighLight
          highLightFontWeight={textProperty.bold ? 800 : 600}
          items={textProperty?.textHighLight || []}
        >
          {text}
        </MulitHighLight>
      );
    }
    return text;
  }, [text, textProperty.textHighLight]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <div
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
          className={classNames(styles.textContent)}
          style={{ overflowY: textProperty?.autoNewline ? "auto" : "hidden" }}
        >
          <If condition={textProperty?.autoNewline}>
            <Then>
              <span
                className={styles.textArea}
                style={{
                  ...fontStyle,

                  // visibility: contentVisibility,
                }}
                onDragStart={(e) => e.preventDefault()}
                draggable={false}
              >
                {textContent}
              </span>
            </Then>
            <Else>
              <Tooltip placement="topLeft" title={substitutedContent || ""}>
                <span
                  className={styles.textArea}
                  style={{
                    ...fontStyle,
                    // visibility: contentVisibility,
                  }}
                  onDragStart={(e) => e.preventDefault()}
                  draggable={false}
                >
                  {textContent}
                </span>
              </Tooltip>
            </Else>
          </If>
        </div>
      </div>
    </BlockFrame>
  );
};

export default Text;
