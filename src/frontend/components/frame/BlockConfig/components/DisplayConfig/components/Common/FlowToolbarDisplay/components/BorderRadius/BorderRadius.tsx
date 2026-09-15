import React from "react";
import { BoxBordersRadius } from "../../../../Common";

interface BorderRadiusProps {
  toolbarPath: string;
}

// 边框圆角
const BorderRadius = (props: BorderRadiusProps) => {
  const { toolbarPath } = props;
  return <BoxBordersRadius radiusPath={toolbarPath + ".radius"} />;
};

export default BorderRadius;
