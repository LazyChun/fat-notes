import React, { ReactNode, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./TableColsSettings.less";
import { useI18n } from "hooks";
import { Icon, IconButton, Tip, HighLightText } from "components";
import { IconType } from "enums";
import { Popover, Input, Button, Space, Checkbox } from "antd";
import { useSafeState } from "ahooks";
import { isEmpty, trim, uniq } from "lodash";
import { If, Then, Else, When } from "react-if";
import { TooltipPlacement } from "antd/es/tooltip";
import { matchPinyin } from "@/utils/pinyinMatch";

interface TableColsSettingsProps {
  cols: Db.DbColumn[];
  // 展示的列的id
  showCols: string[];
  // 恢复排序
  onResetSort?: () => void;
  // 恢复默认
  onResetDefault?: () => void;
  placement?: TooltipPlacement;
  // 确定
  onOk: (colIds: string[]) => void;
  children?: ReactNode;
}

const TableColsSettings = (props: TableColsSettingsProps) => {
  const {
    cols,
    showCols,
    onResetSort,
    placement = "bottomRight",
    onOk,
    onResetDefault,
    children,
  } = props;
  const i18n = useI18n();
  // 查询值
  const [searchValue, setSearchValue] = useSafeState("");
  // 选中值
  const [selectedCols, setSelectedCols] = useSafeState<string[]>([]);
  // 浮层是否展开
  const [open, setOpen] = useSafeState(false);
  const filterCols = useMemo(() => {
    return cols.filter((col) => matchPinyin(col.name, trim(searchValue)));
  }, [cols, searchValue]);

  // 选中列
  const hanldeCheck = (checked: boolean, colId: string) => {
    if (checked) {
      setSelectedCols(uniq([...selectedCols, colId]));
    } else {
      setSelectedCols(selectedCols.filter((col) => col !== colId));
    }
  };

  // 确定选中
  const handleOk = () => {
    onOk(selectedCols);
    setOpen(false);
  };

  // 恢复默认
  const handleResetDefault = () => {
    onResetDefault?.();
    setOpen(false);
  };

  useEffect(() => {
    if (open) {
      setSelectedCols(showCols);
    } else {
      setSearchValue("");
      setSelectedCols([]);
    }
  }, [open]);

  return (
    <>
      <Popover
        trigger={"click"}
        open={open}
        arrow={{ pointAtCenter: true }}
        placement={placement}
        onOpenChange={(v) => setOpen(v)}
        content={
          <div className={classNames(styles.content)}>
            <Input.Search
              size={"small"}
              value={searchValue}
              className={classNames(styles.search)}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={i18n.text("common.table.cols.search.placeholder")}
            ></Input.Search>
            <div>
              <If condition={!isEmpty(filterCols)}>
                <Then>
                  {filterCols.map((item) => {
                    return (
                      <div key={item.id} className={classNames(styles.item)}>
                        <Checkbox
                          checked={selectedCols.includes(item.id)}
                          onChange={(e) =>
                            hanldeCheck(e.target.checked, item.id)
                          }
                        >
                          <HighLightText searchText={searchValue}>
                            {item.name}
                          </HighLightText>
                        </Checkbox>
                      </div>
                    );
                  })}
                </Then>
                <Else>
                  <div className={classNames(styles.empty)}>
                    {i18n.text("common.match.error")}
                  </div>
                </Else>
              </If>
            </div>
            <div className={classNames(styles.footer)}>
              <Space>
                <Button
                  size={"small"}
                  onClick={() => handleOk()}
                  type={"primary"}
                >
                  {i18n.text("common.ok")}
                </Button>
                <Button size={"small"} onClick={() => handleResetDefault()}>
                  {i18n.text("common.table.cols.settings.discard")}
                </Button>
                <When condition={!!onResetSort}>
                  <Button size={"small"}>
                    {i18n.text("common.table.cols.settings.sort.discard")}
                  </Button>
                </When>
              </Space>
            </div>
          </div>
        }
      >
        {children ? (
          children
        ) : (
          <Tip text={i18n.text("common.table.cols.settings")}>
            <IconButton size={24}>
              <Icon size={16} type={IconType.SERVER_PROCESS} />
            </IconButton>
          </Tip>
        )}
      </Popover>
    </>
  );
};

export default TableColsSettings;
