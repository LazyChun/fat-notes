import React, { ReactNode, useMemo } from "react";
import styles from "./OutParamsSelector.less";
import { Cascader } from "antd";
import { useI18n } from "hooks";
import { head, isArray, isObject, keysIn, last } from "lodash";

const { SHOW_CHILD } = Cascader;

interface Option {
  value: string | number;
  label: ReactNode;
  dataType: string;
  children?: Option[];
}

interface OutParamsSelectorProps {
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
  outJson: object | object[];
}

const OutParamsSelector = (props: OutParamsSelectorProps) => {
  const { onChange, outJson, spiderConf } = props;
  const i18n = useI18n();
  const jsonToOptions = (json: object | object[]) => {
    const obj = head(isArray(json) ? json : [json]);
    const itemKeys = keysIn(obj);
    const options: Option[] = itemKeys.map((itemKey) => {
      const itemValue = obj[itemKey];
      const itemType = (typeof itemValue).slice(0, 3);
      return {
        value: itemKey,
        dataType: typeof itemValue,
        label: (
          <div className={styles.optionItem}>
            <div>{itemKey}</div>
            <div className={styles.suffixText}>
              {isArray(itemValue) ? `[${itemType}]` : itemType}
            </div>
          </div>
        ),
        children: isObject(itemValue) ? jsonToOptions(itemValue) : [],
      };
    });
    return options;
  };
  const options: Option[] = useMemo(() => {
    return jsonToOptions(outJson);
  }, [outJson]);
  const value = useMemo(() => {
    return spiderConf.outParams.map((item) => {
      return item.path;
    });
  }, [spiderConf.outParams]);

  // 更新出参配置
  const handleChange = (optionPaths: Option[][]) => {
    const selectedSet = new Set(
      optionPaths.map((op) => op.map((o) => String(o.value || "")).join(",")),
    );
    const parentPaths: Option[][] = [];
    const collectLeafPaths = (node: Option, chain: Option[]): string[] => {
      const cur = [...chain, node];
      if (!node.children || node.children.length === 0) {
        return [cur.map((o) => String(o.value || "")).join(",")];
      }
      let res: string[] = [];
      node.children.forEach((child) => {
        res = res.concat(collectLeafPaths(child, cur));
      });
      return res;
    };
    const walk = (nodes: Option[], chain: Option[]) => {
      nodes.forEach((node) => {
        const next = [...chain, node];
        if (node.children && node.children.length > 0) {
          const leafUnderNode = collectLeafPaths(node, chain);
          const allChecked = leafUnderNode.every((p) => selectedSet.has(p));
          if (allChecked) {
            parentPaths.push(next);
          }
          walk(node.children, next);
        }
      });
    };
    walk(options, []);
    const allOptionPaths = [...optionPaths, ...parentPaths];
    const uniq = new Map<string, Option[]>();
    allOptionPaths.forEach((op) => {
      const k = op.map((o) => String(o.value || "")).join(",");
      if (!uniq.has(k)) {
        uniq.set(k, op);
      }
    });
    const newOutParams: BlockOptions.OutParam[] = Array.from(uniq.values()).map(
      (optionPath) => {
        const lastOption = last(optionPath);
        const path = optionPath.map((item) => String(item.value || ""));
        return {
          path,
          dataType: lastOption.dataType,
        };
      },
    );
    onChange("outParams", newOutParams);
  };
  return (
    <Cascader
      multiple
      value={value}
      expandTrigger={"hover"}
      options={options}
      onChange={(_, selectOptions) => {
        handleChange(selectOptions);
      }}
      maxTagCount="responsive"
      showCheckedStrategy={SHOW_CHILD}
      className={styles.container}
      placeholder={i18n.text("block.spider.query.outParams.placeholder")}
    />
  );
};

export default OutParamsSelector;
