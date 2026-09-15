import React from "react";
import { PaginationSelect } from "components";
import { useDropdownFetch } from "hooks";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface DynamicSelectorProps {
  option: Filter.Option;
  onSelect: (value: string) => void;
  size: SizeType;
}

const DynamicSelector = (props: DynamicSelectorProps) => {
  const { option, onSelect, size } = props;
  const { pagination } = option;
  const { items, fetchMore } = useDropdownFetch({
    url: pagination?.queryUrl,
  });
  return (
    <div>
      <PaginationSelect size={size} fetchMore={fetchMore} onSelect={onSelect} />
    </div>
  );
};

export default DynamicSelector;
