import React, { useContext, useMemo } from "react";
import styles from "./FuncHeader.less";
import classNames from "classnames";
import { Icon, Tip } from "components";
import { IconType, FUNC_TYPES } from "enums";
import { Space, Dropdown } from "antd";
import { useI18n } from "hooks";
import { block } from "utils";
import { useSortable } from "@dnd-kit/sortable";
import { QueryContext } from "@/components/frame/Query/components/query";

interface FuncHeaderProps {
  funcItem: Block.DataFunction;
  onUpdateFilter: (filterItem: Block.DataFunction) => void;
  // 删除函数
  onRemove: () => void;
}

const FuncHeader = (props: FuncHeaderProps) => {
  const { funcItem, onUpdateFilter, onRemove } = props;
  const i18n = useI18n();
  const { query } = useContext(QueryContext);
  const funcs = query.dataConfig?.funcs;
  const { attributes, listeners } = useSortable({ id: funcItem.id });
  const funcType = FUNC_TYPES.find((t) => t.type === funcItem?.type);
  const handleSwitchFunc = (funcId: string) => {
    onUpdateFilter({ ...funcItem, funcId });
  };
  // 是否展示流程箭头
  const showArrow = useMemo(() => {
    if (funcs.length < 2) {
      return false;
    }
    const funcIndex = funcs.findIndex((f) => f.id === funcItem?.id);
    if (funcIndex < funcs.length - 1) {
      return true;
    }
    return false;
  }, [$.toKey(funcs, funcItem?.id)]);
  return (
    <div className={classNames(styles.container)}>
      <div
        className={classNames(styles.funcName)}
        {...attributes}
        {...listeners}
        style={{ opacity: 1 }}
      >
        {block.getQueryFuncNameByFunc(funcItem)}
      </div>
      <Space size={4} style={{ marginLeft: 8 }}>
        <Dropdown
          trigger={["click"]}
          menu={{
            items: funcType?.children.map((c) => {
              const isActived = c.funcId === funcItem.funcId;
              return {
                key: c.funcId,
                label: isActived ? (
                  <span style={{ color: "#006aff" }}>{c.name}</span>
                ) : (
                  c.name
                ),
                onClick: () => {
                  handleSwitchFunc(c.funcId);
                },
              };
            }),
          }}
        >
          <span>
            <Icon
              type={IconType.CHEVRON_DOWN}
              button
              noStopPropagation
              size={16}
            />
          </span>
        </Dropdown>
        <Tip text={i18n.text("block.query.func.remove.hint")}>
          <Icon
            onClick={() => onRemove()}
            type={IconType.TRASH}
            button
            size={16}
          />
        </Tip>
      </Space>
      {showArrow ? (
        <div className={classNames(styles.arrow)}>
          <Icon size={16} type={IconType.ARROW_TO} />
        </div>
      ) : null}
    </div>
  );
};

export default FuncHeader;
