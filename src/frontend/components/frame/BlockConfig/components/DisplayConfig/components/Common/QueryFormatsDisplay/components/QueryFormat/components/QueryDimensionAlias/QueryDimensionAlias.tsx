import React, { useMemo } from "react";
import { DisplayBox, DisplayHighLight } from "../../../../../../Common";
import { Input, Space } from "antd";
import { useI18n } from "hooks";

interface QueryDimensionAliasProps {
  dimensionAlias: Block.DimensionAlias;
  onGetDimensionName: (dimensionId: string) => string;
  onUpdateAlias: (dimensionId: string, alias: string) => void;
}

// 维度别名单项
const QueryDimensionAlias = (props: QueryDimensionAliasProps) => {
  const { dimensionAlias, onGetDimensionName, onUpdateAlias } = props;
  const i18n = useI18n();
  const dimensionName = useMemo(() => {
    return onGetDimensionName(dimensionAlias?.dimensionId);
  }, [dimensionAlias?.dimensionId]);
  return (
    <DisplayBox>
      <Space>
        <DisplayHighLight text={i18n.text("common.input.placeholder")}>
          <Input
            value={dimensionAlias.alias}
            onChange={(e) =>
              onUpdateAlias(dimensionAlias?.dimensionId, e.target.value)
            }
            placeholder={i18n.text("common.input.placeholder")}
          />
        </DisplayHighLight>
        -<DisplayHighLight>{dimensionName}</DisplayHighLight>
      </Space>
    </DisplayBox>
  );
};

export default QueryDimensionAlias;
