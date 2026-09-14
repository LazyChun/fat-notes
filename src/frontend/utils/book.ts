/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:32:05
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:32:05
 */
import { cloneDeep } from "lodash";
import { ReactNode } from "react";
import { tree } from "utils";

// 目录转为文件树结构
const catalogsToTreeData = (
  catalogs: Book.Catalog[],
  renderTitle?: (catalog: Book.Catalog) => ReactNode,
  className?: (catalog: Book.Catalog) => string,
  isChildren?: boolean,
) => {
  const categlogList = isChildren ? catalogs : cloneDeep(catalogs);
  const treeData = categlogList.map((catalog) => {
    const data: Book.CatalogTreeNode = {
      ...catalog,
      key: catalog.id,
      title: renderTitle ? renderTitle(catalog) : catalog.name,
      className: className ? className(catalog) : "",
      children: catalogsToTreeData(
        catalog.children,
        renderTitle,
        className,
        true,
      ),
    };
    return data;
  });
  return treeData;
};

// 文件页面信息转为目录
const pageInfosToCatalogs = (pageInfos: Book.PageInfo[]) => {
  const treeData = tree.listToTree(pageInfos);
  return treeData.map((item) => {
    const catalog: Book.Catalog = { name: item.name, ...item };
    return catalog;
  });
};

// 移动目录
const moveCatalog = (
  pageInfos: Book.PageInfo[],
  moveInfo: Book.CatalogMoveInfo,
) => {
  const { originalId, targetId, dropToGap, dropPostion } = moveInfo;
  const filesInfo = cloneDeep(pageInfos);
  const targetFileInfo = filesInfo.find((item) => item.id === targetId);
  const originalFileInfo = filesInfo.find((item) => item.id === originalId);
  if (dropToGap) {
    originalFileInfo.parentId = targetFileInfo.parentId;
  } else {
    originalFileInfo.parentId = targetFileInfo.id;
  }
  const newFilesInfo = filesInfo.filter((item) => item.id !== originalId);
  const targetIndex = newFilesInfo.findIndex((item) => item.id === targetId);
  if (dropPostion === -1) {
    newFilesInfo.splice(targetIndex, 0, originalFileInfo);
  } else {
    newFilesInfo.splice(targetIndex + 1, 0, originalFileInfo);
  }
  return newFilesInfo;
};

export default { pageInfosToCatalogs, catalogsToTreeData, moveCatalog };
