import React, { useEffect, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "reducers/store";
import { Spin } from "antd";
import { LevelTree } from "components";
import { useI18n } from "hooks";
import { FileItem, ResultItem, EmptyResult } from "./components";
import { setExpandedKeys } from "reducers/search/contentSearchSlice";
import styles from "./SearchResults.less";

interface SearchTreeNode extends FatNode.DataNode {
  children?: SearchTreeNode[];
  isLeaf?: boolean;
}

const SearchResults = () => {
  const i18n = useI18n();
  const dispatch = useDispatch();
  const { results, loading, error, keyword, expandedKeys } = useSelector(
    (state: RootState) => state.contentSearch,
  );
  const pageInfos = useSelector((state: RootState) => state.book.pageInfos);

  const treeData: SearchTreeNode[] = useMemo(() => {
    const boardsMap = new Map<string, SearchTreeNode>();
    const pageInfoMap = new Map(
      pageInfos.map((item) => [item.id, item] as const),
    );

    const getParentPath = (boardId: string) => {
      const pathParts: string[] = [];
      const visited = new Set<string>();
      let currentId = pageInfoMap.get(boardId)?.parentId || "";

      while (currentId && !visited.has(currentId)) {
        visited.add(currentId);
        const currentNode = pageInfoMap.get(currentId);
        if (!currentNode) break;
        pathParts.push(currentNode.name || "Unnamed Board");
        currentId = currentNode.parentId || "";
      }

      return pathParts.reverse().join("\\");
    };

    results.forEach((result) => {
      let boardNode = boardsMap.get(result.boardId);
      if (!boardNode) {
        const parentPath = getParentPath(result.boardId);
        boardNode = {
          id: result.boardId,
          title: (
            <FileItem
              type="board"
              name={result.boardName}
              subName={parentPath}
            />
          ),
          key: result.boardId,
          children: [],
        };
        boardsMap.set(result.boardId, boardNode);
      }

      const blockNode: SearchTreeNode = {
        id: `${result.boardId}-${result.widgetId}`,
        title: <ResultItem result={result} />,
        key: `${result.boardId}-${result.widgetId}`,
        isLeaf: true,
      };

      boardNode.children?.push(blockNode);
    });

    return Array.from(boardsMap.values());
  }, [results, pageInfos]);

  useEffect(() => {
    dispatch(setExpandedKeys(treeData.map((node) => String(node.key))));
  }, [treeData, dispatch]);

  if (loading && results.length === 0) {
    return (
      <div className="flex justify-center p-8">
        <Spin description={i18n.text("search.searching")} />
      </div>
    );
  }

  if (error) {
    return <div className="p-4 text-center text-sm text-red-500">{error}</div>;
  }

  if (results.length === 0 && keyword) {
    return <EmptyResult />;
  }

  if (results.length === 0) {
    return null;
  }

  return (
    <div className={`flex-1 ${styles.container}`}>
      <LevelTree
        treeData={treeData}
        expandedKeys={expandedKeys}
        onExpand={(keys) => {
          dispatch(setExpandedKeys(keys.map((k) => String(k))));
        }}
        draggable={false}
        showLine={false}
      />
    </div>
  );
};

export default SearchResults;
