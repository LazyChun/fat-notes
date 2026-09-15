import React, { CSSProperties } from "react";
import { Cascader } from "antd";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { head, last } from "lodash";

interface UnitSelectorProps {
  placeholder?: string;
  value?: string;
  onSelect: (unidId: string) => void;
  enUnit?: boolean;
  style?: CSSProperties;
  className?: string;
}

const UnitSelector = (props: UnitSelectorProps) => {
  const { placeholder, value, onSelect, enUnit, style, className } = props;
  const i18n = useI18n();
  const { unitLines, units } = useAppSelector((state) => state.unit);
  const currentUnit = units.find((u) => u.id === value);
  return (
    <Cascader
      placeholder={placeholder}
      expandTrigger="hover"
      showSearch
      className={className}
      style={style}
      displayRender={(labels: string[]) => labels[labels.length - 1]}
      value={currentUnit ? [currentUnit?.category, currentUnit?.id] : undefined}
      onChange={(value: string[]) => {
        onSelect(last(value));
      }}
      options={unitLines.map((line) => {
        const lineType = head(line.units)?.type;
        const lineName =
          lineType === "default"
            ? i18n.text("unit.category." + line.category)
            : line.category;
        return {
          label: lineName,
          value: line.category,

          children: line.units.map((u) => {
            const uName =
              u.type === "default"
                ? enUnit
                  ? u.id
                  : i18n.text(u.name)
                : u.name;
            return {
              label: uName,
              title:
                u.type === "default" ? i18n.text(u.description) : u.description,
              value: u.id,
            };
          }),
        };
      })}
    />
  );
};

export default UnitSelector;
