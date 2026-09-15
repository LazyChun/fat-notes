import React from "react";
import styles from "./SpiderOptions.less";
import { FatForm } from "components";

interface SpiderOptionsProps {
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
}

const SpiderOptions = (props: SpiderOptionsProps) => {
  const { spiderConf, onChange } = props;
  return <></>;
};

export default SpiderOptions;
