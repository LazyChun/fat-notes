import React, { Key, useMemo } from "react";
import styles from "./ActionMenus.less";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { LevelTree } from "components";
import {
  onMoveAction,
  onAddAction,
  onRemoveAction,
  onSelectAction,
  onExpandKeys,
} from "reducers/block/blockActionSlice";
import { ActionItem, ActionsFilter } from "./components";
import { useI18n } from "hooks";
import { tree, action } from "utils";
import { cloneDeep, head, isEmpty } from "lodash";
import { If, Then, Else } from "react-if";
import { Empty, Flex } from "antd";

interface ActionMenusProps {
  wConig: Block.Item;
}

const ActionMenus = (props: ActionMenusProps) => {
  const { wConig } = props;
  const { selectedKey, actionTreeNodes, actions, searchValue, expandedKeys } =
    useAppSelector((state) => state.blockAction);
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  // 移动事件
  const handleMove = (
    originalId: string,
    targetId: string,
    dropToGap: boolean,
    dropPostion: number
  ) => {
    dispatch(onMoveAction({ originalId, targetId, dropPostion, dropToGap }));
  };

  // 添加事件
  const handleAdd = (parentId?: string) => {
    dispatch(
      onAddAction({ parentId, namePrefix: i18n.text("action.name.prefix") })
    );
  };

  // 删除事件
  const handleDelete = async (actionId: string) => {
    const confirm = await $.confirm(
      i18n.text("action.delete.confirm.title"),
      i18n.text("action.delete.confirm.text")
    );
    if (confirm) {
      dispatch(onRemoveAction({ actionId }));
    }
  };
  // 菜单展开
  const handleExpandKeys = (keys: Key[]) => {
    dispatch(onExpandKeys(keys));
  };
  // 选中事件
  const hanldeSelect = (key: Key) => {
    dispatch(onSelectAction(key));
  };
  // 如果搜索，全部展开
  const expanded = useMemo(() => {
    if (searchValue) {
      return actions.map((item) => item.id);
    }
    return expandedKeys;
  }, [expandedKeys, actions, searchValue]);
  return (
    <div className={styles.container}>
      <ActionsFilter onAdd={() => handleAdd()} />
      <If condition={!isEmpty(actionTreeNodes)}>
        <Then>
          <LevelTree
            showLine={false}
            expandedKeys={expanded}
            treeData={action.toTreeData(
              cloneDeep(actionTreeNodes),
              searchValue,
              (node) => {
                return (
                  <ActionItem
                    action={node}
                    searchValue={searchValue}
                    selected={node.id === selectedKey}
                    onDeleteAction={handleDelete}
                    onAddAction={handleAdd}
                  />
                );
              }
            )}
            onExpand={handleExpandKeys}
            onSelect={(keys) => hanldeSelect(head(keys))}
            activeKey={selectedKey}
            onDrop={(info) => {
              handleMove(
                info.dragNode.id,
                info.node.id,
                info.dropToGap,
                info.dropPosition
              );
            }}
          />
        </Then>
        <Else>
          <Flex
            style={{ height: "100%", flex: 1 }}
            flex={1}
            justify="center"
            align="center"
          >
            <Empty />
          </Flex>
        </Else>
      </If>
    </div>
  );
};

export default ActionMenus;
