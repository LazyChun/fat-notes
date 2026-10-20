import React, { ReactNode, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./DsTableColsSettings.less";
import { useI18n } from "hooks";
import { Popover, Input, Space, Button, Checkbox } from "antd";
import { useSafeState } from "ahooks";
import { If, Then, Else, When } from "react-if";
import { TooltipPlacement } from "antd/es/tooltip";
import { isEmpty, trim, uniq } from "lodash";
import { HighLightText } from "components";
import { matchPinyin } from "@/utils/pinyinMatch";

interface DsTableColsSettingsProps {
  children?: ReactNode;
  cols: Db.DbColumn[];
  dsCols: Db.DbsColumn[];
  placement?: TooltipPlacement;

  // 确定
  onOk: (colIds: string[]) => void;
}

const DsTableColsSettings = (props: DsTableColsSettingsProps) => {
  const { children, placement = "bottomRight", onOk, cols, dsCols } = props;
  const i18n = useI18n();
  // 查询值
  const [searchValue, setSearchValue] = useSafeState("");
  // 选中值
  const [selectedCols, setSelectedCols] = useSafeState<string[]>([]);
  // 浮层是否展开
  const [open, setOpen] = useSafeState(false);
  const showCols = dsCols.map((item) => item.dbColumnId);
  // 确定选中
  const handleOk = () => {
    onOk(selectedCols);
    setOpen(false);
  };

  const filterCols = useMemo(() => {
    return cols.filter((col) => {
      const dsCol = dsCols.find((dsCol) => dsCol.dbColumnId === col.id);
      const text = dsCol
        ? `${col.name}(${dsCol.name})`
        : `${col.name}(${col.name})`;
      return matchPinyin(text, trim(searchValue));
    });
  }, [cols, searchValue, dsCols]);

  // 选中列
  const hanldeCheck = (checked: boolean, colId: string) => {
    if (checked) {
      setSelectedCols(uniq([...selectedCols, colId]));
    } else {
      setSelectedCols(selectedCols.filter((col) => col !== colId));
    }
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
    <Popover
      trigger={"click"}
      arrow={{ pointAtCenter: true }}
      onOpenChange={(v) => setOpen(v)}
      placement={placement}
      open={open}
      content={
        <div className={classNames(styles.content)}>
          <Input.Search
            size={"small"}
            value={searchValue}
            className={classNames(styles.search)}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={i18n.text("common.table.cols.search.placeholder")}
          />
          <div>
            <If condition={!isEmpty(filterCols)}>
              <Then>
                {filterCols.map((item) => {
                  const dsCol = dsCols.find(
                    (dsCol) => dsCol.dbColumnId === item.id
                  );
                  const text = dsCol
                    ? `${item.name}(${dsCol.name})`
                    : `${item.name}(${item.name})`;
                  return (
                    <div key={item.id} className={classNames(styles.item)}>
                      <Checkbox
                        checked={selectedCols.includes(item.id)}
                        onChange={(e) => hanldeCheck(e.target.checked, item.id)}
                      >
                        <HighLightText searchText={searchValue}>
                          {text}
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
              <Button size={"small"} onClick={() => setOpen(false)}>
                {i18n.text("common.cancel")}
              </Button>
            </Space>
          </div>
        </div>
      }
    >
      {children}
    </Popover>
  );
};

export default DsTableColsSettings;
