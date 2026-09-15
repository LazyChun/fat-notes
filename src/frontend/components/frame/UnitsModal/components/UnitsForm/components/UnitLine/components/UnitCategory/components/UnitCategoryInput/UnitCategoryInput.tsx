import React, { useRef, useLayoutEffect, useMemo } from "react";
import { FatForm } from "components";
import { Input, InputRef } from "antd";
import { useI18n } from "hooks";
import { isEmpty } from "lodash";
import { onUpdateLineCategory } from "reducers/frame/unitSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useSafeState } from "ahooks";

interface UnitCategoryInputProps {
  categoryName?: string;
  lineId: string;
  onEndEdit: () => void;
  lineIndex: number;
}

const UnitCategoryInput = (props: UnitCategoryInputProps) => {
  const { categoryName, onEndEdit, lineIndex, lineId } = props;
  const i18n = useI18n();
  const inputRef = useRef<InputRef>();
  const dispatch = useAppDispatch();
  useLayoutEffect(() => {
    inputRef.current.focus();
  }, []);
  // 更新值
  const [value, setValue] = useSafeState(categoryName);
  const lines = useAppSelector((state) => state.unit.unitLines);
  const otherLines = lines.filter((l) => l.id !== lineId);
  const errors = useMemo(() => {
    if (!value) {
      return [i18n.text("unit.category.empty.error")];
    }
    if (otherLines.find((l) => l.category === value)) {
      return [i18n.text("unit.category.same.error")];
    }
    return [];
  }, [otherLines, value, i18n.locale]);

  const handleEnd = async () => {
    if (isEmpty(errors)) {
      hanldeUpdateCategory(value);
      onEndEdit();
    }
  };
  const hanldeUpdateCategory = (value: string) => {
    dispatch(onUpdateLineCategory({ categoryId: lineId, category: value }));
  };
  return (
    <FatForm.Item
      validateFirst
      style={{ marginRight: 8, marginBottom: 0 }}
      errors={errors}
    >
      <Input
        ref={inputRef}
        value={value}
        placeholder={categoryName}
        onBlur={() => handleEnd()}
        onChange={(e) => setValue(e.target.value)}
        maxLength={20}
        style={{ maxWidth: 100 }}
      />
    </FatForm.Item>
  );
};

export default UnitCategoryInput;
