import React, { useContext, useMemo } from "react";
import { FatForm, Tip, HighLightText } from "components";
import { Select, Space } from "antd";
import { useI18n, useDbs } from "hooks";
import { QueryContext } from "@/components/frame/Query/components/query";
import { useSafeState } from "ahooks";
import { trim } from "lodash";
import { RemoveLabel } from "../";
import { matchPinyin } from "@/utils/pinyinMatch";

interface LabelSelectorProps {
  dimension: Block.FuncLabel;
  funcItemId: string;
}

const LabelSelector = (props: LabelSelectorProps) => {
  const { dimension, funcItemId } = props;
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);
  const { dsItems } = useDbs();
  const [searchValue, setSearchValue] = useSafeState("");
  const dsItem = dsItems.find((item) => item.id === query.dbSource);
  const dsTable = dsItem?.tables?.find(
    (t) => t.id === query?.dataConfig?.dsTableId
  );
  const dimensionLabels = useMemo(() => {
    return (
      dsTable?.columns?.filter(
        (c) =>
          c.colType === "dimension" &&
          matchPinyin(c.name, trim(searchValue)),
      ) || []
    );
  }, [$.toKey(dsTable), searchValue]);

  // 选择Label
  const handleSelect = (labelId: string) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.map((f) => {
          if (f.id === funcItemId) {
            return {
              ...f,
              dimensions: f.dimensions.map((d) => {
                if (d.id === dimension.id) {
                  return { ...dimension, dsColumnId: labelId };
                }
                return d;
              }),
            };
          }
          return f;
        }),
      },
    });
  };

  return (
    <FatForm.Item
      style={{ marginBottom: 0 }}
      label={i18n.text("block.query.func.label")}
    >
      <Space>
        <Select
          value={dimension?.dsColumnId}
          placeholder={i18n.text("common.select.placeohoder")}
          showSearch
          style={{ minWidth: 88 }}
          size={"small"}
          searchValue={searchValue}
          filterOption={false}
          onSelect={(v) => handleSelect(v)}
          onSearch={(v) => setSearchValue(v)}
        >
          {dimensionLabels.map((label) => {
            return (
              <Select.Option key={label.id} value={label.id}>
                <Tip text={label.name}>
                  <HighLightText searchText={trim(searchValue)}>
                    {label.name}
                  </HighLightText>
                </Tip>
              </Select.Option>
            );
          })}
        </Select>
        <RemoveLabel funcItemId={funcItemId} dimensionId={dimension.id} />
      </Space>
    </FatForm.Item>
  );
};

export default LabelSelector;
