import React from "react";
import { ApiOutlined, AppstoreOutlined } from "@ant-design/icons";
import { CacheImg, HighLightText } from "components";
import searchItemStyles from "../../SearchItem.less";
import { GlobalSearchItem } from "../../../SearchTypes";

interface FuncSearchItemProps {
  item: GlobalSearchItem;
  query: string;
}

const FuncSearchItem: React.FC<FuncSearchItemProps> = (props) => {
  const { item, query } = props;
  const match = item.match || { field: "name", ranges: [], score: 0 };
  const defaultIcon =
    item.type === "workflow" ? <ApiOutlined /> : <AppstoreOutlined />;
  const descSearchText = match.field !== "name" ? query : "";

  return (
    <span className={searchItemStyles.left}>
      <span className={searchItemStyles.icon}>
        {item.icon ? (
          <CacheImg
            imageUrl={item.icon}
            alt={item.name}
            className={searchItemStyles.iconImg}
            fallBackText={item.name.slice(0, 1)}
          />
        ) : (
          defaultIcon
        )}
      </span>
      <span className={searchItemStyles.texts}>
        <span className={searchItemStyles.title}>
          <HighLightText searchText={query}>{item.name}</HighLightText>
        </span>
        <span className={searchItemStyles.desc}>
          <HighLightText searchText={descSearchText}>
            {item.desc || ""}
          </HighLightText>
        </span>
      </span>
    </span>
  );
};

export default FuncSearchItem;
