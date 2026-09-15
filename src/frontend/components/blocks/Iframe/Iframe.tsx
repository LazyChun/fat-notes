import React, { useContext } from "react";
import styles from "./Iframe.less";
import classNames from "classnames";
import { BlockFrame } from "../";
import { ChartEmpty } from "components";
import { TimeContext } from "contexts";

interface IFrameProps {
  item: Block.Item;
  inConfig?: boolean;
}

// IFrame卡片
const IFrame = (props: IFrameProps) => {
  const { item, inConfig } = props;
  const iframeConf = item.options?.iframe;
  const { refreshTime } = useContext(TimeContext);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty empty={!iframeConf?.url} loading={false}>
          <iframe
            key={refreshTime}
            className={styles.iframe}
            sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads"
            src={iframeConf?.url}
          ></iframe>
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default IFrame;
