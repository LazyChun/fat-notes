import React, { useEffect, useMemo } from "react";
import { Select } from "antd";
import { FatForm, HighLightText } from "components";
import { useI18n, useDbs, useFuncs } from "hooks";
import { useAppSelector } from "reducers/store";
import { useSafeState } from "ahooks";

interface DrillDimensionsProps {
  action: Block.Action;
  onSelectDimensions: (dimensions: string[]) => void;
}

// 下钻维度选择
const DrillDimensions = (props: DrillDimensionsProps) => {
  const { action, onSelectDimensions } = props;
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const i18n = useI18n();
  const queries = currentBlock.reqParams.queries;
  const { dimensions } = useFuncs({ queries });
  const { getIntersectDimensions } = useDbs();
  const [values, setValues] = useSafeState<string[]>();
  useEffect(() => {
    if (action && action.drill?.dimensions) {
      setValues(action.drill?.dimensions);
    }
  }, [action]);
  const onMouseLeave = () => {
    if ($.toKey(values) !== $.toKey(action.drill?.dimensions)) {
      onSelectDimensions(values);
    }
  };

  // 未使用的维度
  const unusedDimensions = useMemo(() => {
    const iDimensions = getIntersectDimensions(queries);
    return iDimensions.filter(
      (d) => !dimensions.find((item) => item.dsColumnId === d.id)
    );
  }, [dimensions, queries]);

  const [searchValue, setSearchValue] = useSafeState("");
  const options = useMemo(() => {
    return unusedDimensions
      .map((d) => {
        return {
          label: d.name,
          value: d.id,
        };
      })
      .filter((o) => {
        return o.label.toLowerCase().indexOf(searchValue.toLowerCase()) >= 0;
      });
  }, [unusedDimensions, searchValue]);
  return (
    <FatForm.Item label={i18n.text("action.drill.dimensions.title")}>
      <Select
        searchValue={searchValue}
        placeholder={i18n.text("action.drill.dimensions.placeholder")}
        value={values}
        onSearch={(v) => setSearchValue(v)}
        mode="multiple"
        filterOption={false}
        onChange={(values) => {
          setValues(values);
        }}
        allowClear
        onMouseLeave={() => onMouseLeave()}
      >
        {options.map((item, index) => {
          return (
            <Select.Option key={index} value={item.value}>
              <HighLightText searchText={searchValue}>
                {item.label}
              </HighLightText>
            </Select.Option>
          );
        })}
      </Select>
    </FatForm.Item>
  );
};

export default DrillDimensions;
