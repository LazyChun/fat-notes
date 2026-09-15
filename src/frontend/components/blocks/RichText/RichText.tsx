import React, { useCallback, useMemo } from "react";
import { Descendant, Element as SlateElement, Text as SlateText } from "slate";
import styles from "./RichText.less";
import classNames from "classnames";
import { BlockFrame } from "../";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { FatRichTextEditor } from "components";
import { useI18n, useBlockInputBindings } from "hooks";

interface RichTextProps {
  item: Block.Item;
  inConfig?: boolean;
}

const DEFAULT_VALUE: Descendant[] = [
  {
    type: "paragraph",
    children: [{ text: "A line of text in a paragraph." }],
  },
] as unknown as Descendant[];

const RichText = (props: RichTextProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { inputVars, inputValues } = useBlockInputBindings({ bConfig: item });

  const richTextProperty = item.options?.richText;
  const initialValue = Array.isArray(richTextProperty?.content)
    ? (richTextProperty?.content as unknown as Descendant[])
    : DEFAULT_VALUE;

  const substitutedValue = useMemo(() => {
    if (inConfig) return initialValue;
    if (!inputValues || Object.keys(inputValues).length === 0) {
      return initialValue;
    }

    const substituteString = (input: string) => {
      let res = input;
      Object.entries(inputValues).forEach(([key, val]) => {
        const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`\\$${escapedKey}(?:&|(?![a-zA-Z0-9_]))`, "g");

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
    };

    const mapNode = (node: Descendant): Descendant => {
      if (SlateText.isText(node)) {
        const nextText = substituteString(node.text);
        if (nextText === node.text) return node;
        return { ...node, text: nextText };
      }
      if (SlateElement.isElement(node)) {
        const nextChildren = node.children.map(mapNode);
        const changed =
          nextChildren.length !== node.children.length ||
          nextChildren.some((c, idx) => c !== node.children[idx]);
        if (!changed) return node;
        return { ...node, children: nextChildren };
      }
      return node;
    };

    return initialValue.map(mapNode);
  }, [inConfig, initialValue, inputValues]);

  const slateKey = inConfig
    ? item.id
    : item.id + "_" + $.toKey(substitutedValue);

  const handleChange = useCallback(
    (value: Descendant[]) => {
      if (!inConfig) {
        return;
      }
      dispatch(
        onUpdateEditBlock({
          path: "properties.richText.content",
          value: value,
        }),
      );
    },
    [dispatch, inConfig],
  );

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <FatRichTextEditor
          slateKey={slateKey}
          value={substitutedValue}
          onChange={handleChange}
          readOnly={!inConfig}
          showToolbar={!!inConfig}
          placeholder={i18n.text("block.richText.placeholder")}
          enableVariableInput={!!inConfig}
          variableOptions={inputVars}
        />
      </div>
    </BlockFrame>
  );
};

export default RichText;
