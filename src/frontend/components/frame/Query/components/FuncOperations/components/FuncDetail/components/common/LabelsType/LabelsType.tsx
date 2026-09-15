import React, { useContext, useEffect, useMemo } from "react";
import styles from "./LabelsType.less";
import classNames from "classnames";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Select } from "antd";
import { QueryContext } from "@/components/frame/Query/components/query";

interface LabelsTypeProps {
  funcItem: Block.DataFunction;
  defaultValue?: string;
}

const LabelsType = (props: LabelsTypeProps) => {
  const { funcItem, defaultValue } = props;
  const { query, updateQuery } = useContext(QueryContext);
  const i18n = useI18n();
  const handleSelect = (v: string) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.map((f) => {
          if (f.id === funcItem.id) {
            return {
              ...f,
              dimensionsType: v,
            };
          }
          return f;
        }),
      },
    });
  };
  const options = useMemo(() => {
    return [
      { label: i18n.text("block.func.dimensionsType.all"), value: "all" },
      {
        label: i18n.text("block.func.dimensionsType.custom"),
        value: "custom",
      },
      { label: i18n.text("block.func.dimensionsType.none"), value: "none" },
    ];
  }, [i18n.locale]);

  useEffect(() => {
    if (options.length && !funcItem.dimensionsType) {
      handleSelect(defaultValue);
    }
  }, [funcItem?.dimensionsType, funcItem]);

  return (
    <FatForm.Item
      style={{ marginBottom: 0 }}
      label={i18n.text("block.func.dimensionsType")}
    >
      <Select
        className={classNames(styles.select)}
        value={funcItem.dimensionsType}
        filterOption={false}
        size={"small"}
        placeholder={i18n.text("common.select.placeohoder")}
        onSelect={(v) => handleSelect(v)}
      >
        {options.map((item) => {
          return (
            <Select.Option key={item.value} value={item.value}>
              {item.label}
            </Select.Option>
          );
        })}
      </Select>
    </FatForm.Item>
  );
};

export default LabelsType;
