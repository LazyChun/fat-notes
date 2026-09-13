/*
 * @Author: lazychun
 * @Date: 2026-09-13 23:34:24
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-13 23:35:56
 */
//节点
namespace FatNode {
  // 基础节点
  export interface Node {
    // 节点id
    id: string;
    // 父节点id
    parentId?: string;
  }

  export interface TreeNode<T> extends Node, DataNode {
    // 节点id
    id: string;
    children: (T & TreeNode)[];
  }

  // 数据流输入接口  接收点
  export interface In {
    id: string;
    // 组件id
    blockId: string;
    // 数据项id  一些无查询组件可设置为none
    queryId: string;
    // 维度  当dimension等于[value]时，表示指标值  一些无查询组件可设置为none  其它情况表示dsColId
    dimension: string;
    // 匹配方式 = > < 等  一些无查询组件可设置为none
    operator: string;
  }

  // 数据流输出接口  发送点
  export interface Out {
    id: string;
    // 组件id
    blockId: string;
    // 维度  当dimension等于[value]时，表示指标值  一些无查询组件可自定义含义   其它情况表示dsColId
    dimension: string;
  }

  // ant TreeNode
  export interface DataNode extends Node {
    key: Key;
    title?: React.ReactNode | ((data: DataNode) => React.ReactNode);
    className?: string;
  }
}
