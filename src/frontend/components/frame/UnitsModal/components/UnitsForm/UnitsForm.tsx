import React, { useEffect, useMemo } from "react";
import styles from "./UnitsForm.less";
import { UnitLine, AddLine } from "./components";
import { Button, Input, Select } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onUpdateSearch } from "reducers/frame/unitSlice";
import { EditOutlined } from "@ant-design/icons";

import { Form } from "antd";
import { useSafeState } from "ahooks";
import { matchPinyin } from "@/utils/pinyinMatch";

interface UnitsFormProps {
  searchValue?: string;
  unitLines: UnitState.UnitLine[];
  onEdit: (edit: boolean) => void;
  editUnits: boolean;
}

const UnitsForm = (props: UnitsFormProps) => {
  const { unitLines, searchValue, editUnits, onEdit } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const hanldeSearch = (v: string) => {
    dispatch(onUpdateSearch(v));
  };
  const [unitType, setUnitType] = useSafeState<string>();
  useEffect(() => {
    () => {
      hanldeSearch(undefined);
      setUnitType(undefined);
      onEdit(false);
    };
  }, []);
  const filterUnitLines = useMemo(() => {
    const formatUnitLines = unitLines.map((line) => {
      return {
        ...line,
        units: line.units.map((u) => {
          if (u.type === "default") {
            return {
              ...u,
              name:
                i18n.text(u.name) +
                (u.category === "percent" ? "" : `(${u.id})`),
            };
          }
          return u;
        }),
      };
    });
    return formatUnitLines.filter((line) => {
      const units = line.units;
      if (unitType) {
        if (units.find((u) => u.type !== unitType)) {
          return false;
        }
      }
      if (
        searchValue &&
        !units.find((u) => matchPinyin(u.name || "", searchValue))
      ) {
        return false;
      }
      return true;
    });
  }, [unitLines, searchValue, unitType, i18n.locale]);
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Input.Search
          value={searchValue}
          placeholder={i18n.text("common.units.manage.search.placeholder")}
          onChange={(e) => hanldeSearch(e.target.value)}
        />
        <Select
          style={{ minWidth: 112 }}
          placeholder={i18n.text("common.units.manage.type.placeholder")}
          allowClear
          value={unitType}
          onSelect={(v) => setUnitType(v)}
          onClear={() => setUnitType(undefined)}
        >
          <Select.Option value={"default"}>
            {i18n.text("common.units.manage.type.default")}
          </Select.Option>
          <Select.Option value={"custom"}>
            {i18n.text("common.units.manage.type.custom")}
          </Select.Option>
        </Select>
        {editUnits ? (
          <AddLine />
        ) : (
          <Button
            onClick={() => {
              onEdit(true);
            }}
            type={"primary"}
          >
            <EditOutlined />
            {i18n.text("common.header.menu.edit")}
          </Button>
        )}
      </div>
      <div className={styles.content}>
        {filterUnitLines.map((line, index) => {
          return (
            <UnitLine
              key={line.category}
              editUnits={editUnits}
              line={line}
              lineIndex={index}
            />
          );
        })}
      </div>
    </div>
  );
};

export default UnitsForm;
