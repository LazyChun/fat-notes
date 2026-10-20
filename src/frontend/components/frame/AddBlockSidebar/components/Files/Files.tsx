import React, { Key, useMemo, useState } from "react";
import styles from "./Files.less";
import classNames from "classnames";
import { book } from "utils";
import { useAppSelector } from "reducers/store";
import { LevelTree } from "components";
import { FilePreviewDrawer, FileTreeItem } from "./components";
import { matchPinyin } from "@/utils/pinyinMatch";

interface FilesProps {}

const Files = (props: FilesProps) => {
  const catalogs = useAppSelector((state) => state.book.catalogs);
  const searchValue = useAppSelector(
    (state) => state.blockEdit.addBlockSearchValue,
  );
  const [expandedKeys, setExpandedKeys] = useState<Key[]>();
  const [previewBoardId, setPreviewBoardId] = useState("");
  const normalizedSearchValue = useMemo(() => {
    return String(searchValue || "").trim();
  }, [searchValue]);

  const filteredCatalogs = useMemo(() => {
    if (!normalizedSearchValue) {
      return catalogs;
    }
    const filterCatalogs = (items: Book.Catalog[]) => {
      return items.reduce<Book.Catalog[]>((result, item) => {
        const children = filterCatalogs(item.children || []);
        const matched = matchPinyin(
          String(item.name || ""),
          normalizedSearchValue,
        );
        if (matched || children.length > 0) {
          result.push({
            ...item,
            children,
          });
        }
        return result;
      }, []);
    };
    return filterCatalogs(catalogs);
  }, [catalogs, normalizedSearchValue]);

  const searchExpandedKeys = useMemo(() => {
    if (!normalizedSearchValue) {
      return [];
    }
    const keys: Key[] = [];
    const walk = (items: Book.Catalog[]) => {
      items.forEach((item) => {
        keys.push(item.id);
        if (item.children?.length) {
          walk(item.children);
        }
      });
    };
    walk(filteredCatalogs);
    return keys;
  }, [filteredCatalogs, normalizedSearchValue]);

  const treeData = useMemo(() => {
    return book.catalogsToTreeData(filteredCatalogs, (catalog) => {
      return (
        <FileTreeItem
          catalog={catalog}
          searchText={searchValue}
          onPreview={(boardId) => setPreviewBoardId(boardId)}
        />
      );
    });
  }, [filteredCatalogs]);

  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.treeWrap)}>
        <LevelTree<Book.CatalogTreeNode>
          draggable={false}
          treeData={treeData}
          showLine={true}
          activeKey={previewBoardId}
          expandedKeys={
            normalizedSearchValue ? searchExpandedKeys : expandedKeys
          }
          onExpand={
            normalizedSearchValue ? undefined : (keys) => setExpandedKeys(keys)
          }
        />
      </div>
      <FilePreviewDrawer
        boardId={previewBoardId}
        open={!!previewBoardId}
        onClose={() => setPreviewBoardId("")}
      />
    </div>
  );
};

export default Files;
