import React from "react";
import { BoxPadding } from "../../../../Common";

interface PaddingProps {
  toolbarPath: string;
}

// 内边距
const Padding = (props: PaddingProps) => {
  const { toolbarPath } = props;
  return <BoxPadding paddingPath={toolbarPath + ".padding"} />;
};

export default Padding;
