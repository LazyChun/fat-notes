import React, { ReactNode } from "react";
import styles from "./DotRegion.less";

interface DotRegionProps {
  children: ReactNode;
  dotPosition?: "right" | string;
  dotRefId?: string;
  dotRefType?: string;
}

const DotRegion = (props: DotRegionProps) => {
  const { children, dotPosition = "right", dotRefId, dotRefType } = props;
  return (
    <div
      className={styles.container}
      data-dot-position={dotPosition}
      data-dot-ref-id={dotRefId}
      data-dot-ref-type={dotRefType}
    >
      {children}
    </div>
  );
};

export default DotRegion;
