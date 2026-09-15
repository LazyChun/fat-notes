import React, { Key, useMemo } from "react";
import styles from "./EntitySelector.less";
import { Select } from "antd";
import { If, Then, Else } from "react-if";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { useAppSelector } from "reducers/store";
import { Popover } from "antd";
import { QueryOptions } from "./components";
import { isEmpty, isString } from "lodash";

interface EntitySelectorProps {
  children?: React.ReactNode;
  placeholder?: string;
  // 是否是单项模式
  single?: boolean;
  onSelect: (values: Key[], items: Db.DbRow[]) => void;
  dbId: string;
  dbTableId: string;
  rowKey?: string;
  // displayCols为空时全部展示table的Cols
  searchDisplayCols?: string[];
  selectedItems?: Db.DbRow[];
  displayLoading?: boolean;
  displayCol: string;
  onClose?: () => void;
}

// 实体选择器
const EntitySelector = (props: EntitySelectorProps) => {
  const {
    children,
    placeholder = "",
    dbId,
    dbTableId,
    displayLoading,
    searchDisplayCols,
    single,
    displayCol,
    rowKey: rKey,
    onSelect,
    selectedItems,
    onClose,
  } = props;
  const i18n = useI18n();
  // 是否展开弹框
  const [open, setOpen] = useSafeState(false);
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find((item) => item.id === dbId);
  const dbTable = dbItem.tables.find((item) => item.id === dbTableId);
  const displayCols = isEmpty(searchDisplayCols)
    ? dbTable.columns
    : dbTable?.columns?.filter((col) => searchDisplayCols?.includes(col.id));

  const rowKey = useMemo(() => {
    if (rKey) {
      return rKey;
    }
    if (dbItem.dbType === "fatsql") {
      return "ID";
    }
    const primaryCol = dbTable?.columns?.find((c) => c.primary);
    return primaryCol?.name || "id";
  }, [rKey, dbItem, dbTable]);
  const handleClear = () => {
    onSelect?.([], []);
  };
  const hanldeDeleteSelect = (value: Key) => {
    const filterItems = selectedItems.filter((item) => item[rowKey] !== value);
    onSelect(
      filterItems.map((item) => {
        if (isString(item[rowKey])) {
          return String(item[rowKey]);
        }
        return String(item[rowKey]);
      }),
      filterItems
    );
  };

  const handleSelect = (keys: Key[], items: Db.DbRow[]) => {
    onSelect?.(keys, items);
    setOpen(false);
  };

  const hanldeClose = () => {
    setOpen(false);
    onClose?.();
  };

  return (
    <>
      <If condition={!!children}>
        <Then>
          <Popover
            open={open}
            onOpenChange={(visible) => !visible && hanldeClose()}
            trigger={["click"]}
            content={
              <QueryOptions
                rowKey={rowKey}
                dbId={dbItem.id}
                dbTableId={dbTable.id}
                selectedItems={selectedItems}
                displayCols={displayCols}
                single={single}
                onCancel={() => hanldeClose()}
                onConfirm={handleSelect}
              />
            }
          >
            <span onClick={() => setOpen(true)}>{children}</span>
          </Popover>
        </Then>
        <Else>
          <Select
            open={open}
            onDropdownVisibleChange={(open) => {
              setOpen(open);
            }}
            showSearch={false}
            mode={single ? undefined : "multiple"}
            allowClear={true}
            loading={displayLoading}
            popupMatchSelectWidth={false}
            options={selectedItems.map((item) => ({
              value: item[rowKey],
              label: item[displayCol],
            }))}
            onClear={handleClear}
            onDeselect={(value) => hanldeDeleteSelect(value)}
            size={"small"}
            placeholder={
              placeholder || i18n.text("common.entity.selector.placeholder")
            }
            dropdownRender={() => (
              <>
                <QueryOptions
                  rowKey={rowKey}
                  selectedItems={selectedItems}
                  displayCols={displayCols}
                  dbId={dbItem.id}
                  dbTableId={dbTable.id}
                  single={single}
                  onCancel={() => hanldeClose()}
                  onConfirm={handleSelect}
                />
              </>
            )}
          />
        </Else>
      </If>
    </>
  );
};

export default EntitySelector;
