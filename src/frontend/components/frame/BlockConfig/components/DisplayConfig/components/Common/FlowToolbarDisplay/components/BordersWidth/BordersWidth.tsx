import React from "react";
import { BoxBordersWidth } from "../../../../Common";

interface BordersWidthProps {
  toolbarPath: string;
}

// 边宽
const BordersWidth = (props: BordersWidthProps) => {
  const { toolbarPath } = props;
  return <BoxBordersWidth borderPath={toolbarPath + ".border"} />;
};

export default BordersWidth;
