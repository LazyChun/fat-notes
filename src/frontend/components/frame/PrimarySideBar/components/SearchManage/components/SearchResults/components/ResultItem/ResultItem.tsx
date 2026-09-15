import React from "react";
import { ContentSearchResult } from "reducers/search/contentSearchSlice";
import { BlockResultItem } from "./components";

interface ResultItemProps {
  result: ContentSearchResult;
}

const ResultItem: React.FC<ResultItemProps> = ({ result }) => {
  return <BlockResultItem result={result} />;
};

export default ResultItem;
