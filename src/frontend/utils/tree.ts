/*
 * @Author: lazychun
 * @Date: 2026-09-14 22:47:33
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 22:47:33
 */

const getListChildren = <O extends FatNode.Node>(
  list: O[],
  parentList: O[],
) => {
  const treeNodes = parentList.map((item) => {
    const childrenList = list.filter((i) => i.parentId === item.id);
    const treeNode: O & FatNode.TreeNode<O> & FatNode.DataNode = {
      key: item.id,
      ...item,
      children: getListChildren(list, childrenList),
    };
    return treeNode;
  });
  return treeNodes;
};

// 将列表转为tree
const listToTree = <T extends FatNode.Node>(list: T[]) => {
  const topList = list.filter((item) => !item.parentId);
  return getListChildren(list, topList);
};

// 将tree转换为列表
const treeToList = <T>(treeNode: FatNode.TreeNode<T>[]) => {
  const list: (T & FatNode.TreeNode<T>)[] = [];

  const traverse = (nodes: FatNode.TreeNode<T>[]) => {
    nodes.forEach((node) => {
      list.push(node as T & FatNode.TreeNode<T>);
      if (node.children && node.children.length > 0) {
        traverse(node.children);
      }
    });
  };

  traverse(treeNode);
  return list;
};

// 遍历树节点
const traverseTree = <T extends FatNode.Node>(
  nodes: FatNode.TreeNode<T>[],
  callback: (node: FatNode.TreeNode<T>) => void,
) => {
  nodes.forEach((node) => {
    callback(node);
    if (node.children && node.children.length > 0) {
      traverseTree(node.children, callback);
    }
  });
  return nodes;
};

// 查找树节点
const findTreeNode = <T extends FatNode.Node>(
  nodes: FatNode.TreeNode<T>[],
  nodeId: string,
): FatNode.TreeNode<T> | null => {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }
    if (node.children && node.children.length > 0) {
      const found = findTreeNode(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
};

const deleteTreeNode = <T extends FatNode.Node>(
  nodes: FatNode.TreeNode<T>[],
  nodeId: string,
) => {
  const node = findTreeNode(nodes, nodeId);
  if (!node) {
    return nodes;
  }
  const parentNode = findTreeNode(nodes, node.parentId);
  if (!parentNode) {
    return nodes.filter((n) => n.id !== node.id);
  }
  parentNode.children = parentNode.children.filter(
    (c: FatNode.TreeNode<T>) => c.id !== nodeId,
  );
  return nodes;
};

// 过滤树节点
const filterTreeNode = <T extends FatNode.Node>(
  nodes: FatNode.TreeNode<T>[],
  filterCallback: (node: FatNode.TreeNode<T>) => boolean,
): FatNode.TreeNode<T>[] => {
  return nodes.reduce((acc, node) => {
    const children = node.children
      ? filterTreeNode(node.children, filterCallback)
      : [];

    if (filterCallback(node) || children.length > 0) {
      acc.push({ ...node, children });
    }

    return acc;
  }, [] as FatNode.TreeNode<T>[]);
};

export default {
  listToTree,
  treeToList,
  traverseTree,
  findTreeNode,
  deleteTreeNode,
  filterTreeNode,
};
