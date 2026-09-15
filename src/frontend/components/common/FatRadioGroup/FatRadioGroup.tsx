import { Radio, RadioGroupProps } from "antd";
import React, { useLayoutEffect } from "react";
import classNames from "classnames";
import styles from "./FatRadioGroup.less";

interface FatRadioGroupProps extends RadioGroupProps {}

const FatRadioGroup = (props: FatRadioGroupProps) => {
  const groupRef = React.useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = groupRef.current;
    if (!el) return;
    const btns = el.querySelectorAll(".ant-radio-button-wrapper");
    let max = 0;
    btns.forEach((n) => {
      const w = (n as HTMLElement).offsetWidth;
      if (w > max) max = w;
    });
    if (max > 0) {
      btns.forEach((b) => {
        b.setAttribute("style", `width:${max}px`);
      });
    }
  }, []);
  return (
    <Radio.Group
      ref={groupRef}
      {...props}
      className={classNames(styles.radioGroup, props.className)}
    />
  );
};

export default FatRadioGroup;
