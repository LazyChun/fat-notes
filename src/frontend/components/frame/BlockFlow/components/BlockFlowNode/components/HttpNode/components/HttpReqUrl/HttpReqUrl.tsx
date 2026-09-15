import React from "react";
import styles from "./HttpReqUrl.less";
import { EllipsisText } from "components";

const HttpReqUrl = (props: { url: string; reqType: string }) => {
  const { reqType, url } = props;
  return (
    <div className={styles.container}>
      <div className={styles.label}>{reqType}</div>
      <div className={styles.content}>
        <EllipsisText>{url}</EllipsisText>
      </div>
    </div>
  );
};

export default HttpReqUrl;
