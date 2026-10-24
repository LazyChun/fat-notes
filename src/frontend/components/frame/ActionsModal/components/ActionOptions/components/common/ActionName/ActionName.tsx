import React, { useEffect, useMemo, useState } from "react";
import styles from "./ActionName.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useSafeState } from "ahooks";
import { Input, Space, Select, Switch } from "antd";
import { Icon, Tip } from "components";
import { BlockType, IconType } from "enums";
import { onEditActionName } from "reducers/block/blockActionSlice";
import { useI18n } from "hooks";
import { action as aUtils, block } from "utils";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { getBlockType, subscribe } from "@/pluginSdk/registry";

interface ActionNameProps {
  action: Block.Action;
  onUpdateActionParams: (params: object) => void;
}

const ActionName = (props: ActionNameProps) => {
  const { action, onUpdateActionParams } = props;
  const i18n = useI18n();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const dispatch = useAppDispatch();
  const [editMode, setEditMode] = useSafeState(false);
  const [name, setName] = useSafeState("");

  // 编辑事件名称
  const handleEditName = async () => {
    if (!name) {
      handleCancel();
      return;
    }
    dispatch(onEditActionName({ actionId: action.id, actionName: name }));
    setEditMode(false);
  };
  useEffect(() => {
    if (action) {
      setName(action?.name);
    }
  }, [action]);

  // 取消编辑
  const handleCancel = () => {
    setEditMode(false);
    setName(action.name);
  };
  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const disposable = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => disposable.dispose();
  }, []);
  const actionIds = useMemo(() => {
    const actions = currentBlock?.actions || [];
    const builtin = aUtils.getActionIdsByBlockType(currentBlock.type);
    const registered = getBlockType(currentBlock.type)?.actionIds || [];
    const ids = Array.from(new Set([...builtin, ...registered]));
    if (
      currentBlock?.type === BlockType.filter &&
      action?.actionId === "relate" &&
      !ids.includes("relate")
    ) {
      ids.unshift("relate");
    }
    return ids.filter((id) => {
      // 如果已经有下钻事件，过滤掉下钻选项
      if (
        actions.find(
          (a) =>
            a.actionId !== action.actionId &&
            a.actionId === "drill" &&
            id === "drill",
        )
      ) {
        return false;
      }
      return true;
    });
  }, [currentBlock.type, currentBlock.actions, action, registryVersion]);
  // Flow 卡片以前新建事件会落成跳转，但跳转不在可选列表里。打开时改成联动
  useEffect(() => {
    if (!block.isFlowBlock(currentBlock?.type)) return;
    if (!action?.id || !actionIds.length) return;
    if (actionIds.includes(action.actionId)) return;
    onUpdateActionParams({
      actionId: actionIds[0],
      trigger: action.trigger || "output",
    });
  }, [action?.id, action?.actionId, action?.trigger, actionIds, currentBlock?.type]);
  // 切换事件类型
  const handleSelect = (actionId: string) => {
    onUpdateActionParams({ actionId });
  };
  // 更新可用状态
  const hanldeUpdateEnable = (enable: boolean) => {
    onUpdateActionParams({ enable });
  };
  return (
    <div className={styles.container}>
      <Space>
        {editMode ? (
          <Input
            value={name}
            size={"small"}
            placeholder={action.name}
            style={{ maxWidth: 240 }}
            onKeyDown={(event) => {
              if (event.code === "Enter") {
                handleEditName();
              }
            }}
            onChange={(e) => setName(e.target.value)}
          />
        ) : (
          <div className={styles.name}>{name}</div>
        )}
        {editMode ? (
          <Space className={styles.icons}>
            <Tip text={i18n.text("action.name.save.hint")}>
              <Icon
                size={16}
                type={IconType.CHECK}
                button
                onClick={() => handleEditName()}
              />
            </Tip>
            <Tip text={i18n.text("action.name.cancel.hint")}>
              <Icon
                size={16}
                type={IconType.CLOSE}
                button
                onClick={() => handleCancel()}
              />
            </Tip>
          </Space>
        ) : (
          <Tip text={i18n.text("action.name.edit.hint")}>
            <Icon
              className={styles.editBtn}
              size={16}
              onClick={() => setEditMode(true)}
              type={IconType.EDIT}
              button
            />
          </Tip>
        )}
      </Space>
      <Space size={24}>
        <Tip
          text={
            action.enable
              ? i18n.text("action.enable.hint.true")
              : i18n.text("action.enable.hint.false")
          }
        >
          <Switch
            checked={!!action.enable}
            size={"small"}
            checkedChildren={<CheckOutlined />}
            unCheckedChildren={<CloseOutlined />}
            onChange={(e) => hanldeUpdateEnable(e)}
          ></Switch>
        </Tip>

        <Tip text={i18n.text("action.type")}>
          <Select
            style={{ width: 120 }}
            onSelect={(v) => handleSelect(v)}
            value={action.actionId}
            size={"small"}
            variant={"filled"}
          >
            {actionIds.map((actionId, index) => {
              return (
                <Select.Option key={index} value={actionId}>
                  {i18n.text("action.type." + actionId)}
                </Select.Option>
              );
            })}
          </Select>
        </Tip>
      </Space>
    </div>
  );
};

export default ActionName;
