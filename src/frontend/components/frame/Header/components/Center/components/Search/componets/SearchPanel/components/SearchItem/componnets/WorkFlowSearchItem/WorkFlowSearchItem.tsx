import React from "react";
import { ApiOutlined } from "@ant-design/icons";
import { CacheImg, HighLightText } from "components";
import styles from "../../SearchItem.less";
import { GlobalSearchItem } from "../../../SearchTypes";

interface WorkFlowSearchItemProps {
  item: GlobalSearchItem;
  query: string;
}

const WorkFlowSearchItem: React.FC<WorkFlowSearchItemProps> = (props) => {
  const { item, query } = props;
  const match = item.match || { field: "name", ranges: [], score: 0 };
  const descSearchText = match.field !== "name" ? query : "";

  return (
    <span className={styles.left}>
      <span className={styles.icon}>
        {item.icon ? (
          <CacheImg
            imageUrl={item.icon}
            alt={item.name}
            className={styles.iconImg}
            fallBackText={item.name.slice(0, 1)}
          />
        ) : (
          <ApiOutlined />
        )}
      </span>
      <span className={styles.texts}>
        <span className={styles.title}>
          <HighLightText searchText={query}>{item.name}</HighLightText>
        </span>
        <span className={styles.desc}>
          <HighLightText searchText={descSearchText}>
            {item.desc || ""}
          </HighLightText>
        </span>
      </span>
    </span>
  );
};

export default WorkFlowSearchItem;
