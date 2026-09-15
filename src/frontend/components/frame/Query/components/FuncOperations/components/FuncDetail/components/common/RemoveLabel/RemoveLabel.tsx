import React, { useContext } from "react";
import { MinusCircleOutlined } from "@ant-design/icons";
import { QueryContext } from "@/components/frame/Query/components/query";
import { IconButton } from "components";

interface RemoveLabelProps {
  funcItemId: string;
  dimensionId: string;
}

const RemoveLabel = (props: RemoveLabelProps) => {
  const { funcItemId, dimensionId } = props;
  const { query, updateQuery } = useContext(QueryContext);
  const funcs = query.dataConfig?.funcs;
  const handleRemoveDimension = () => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: funcs.map((f) => {
          if (f.id === funcItemId) {
            return {
              ...f,
              dimensions: f.dimensions.filter((d) => d.id !== dimensionId),
            };
          }
          return f;
        }),
      },
    });
  };
  return (
    <IconButton type={"icon"} size={20} onClick={() => handleRemoveDimension()}>
      <MinusCircleOutlined />
    </IconButton>
  );
};

export default RemoveLabel;
