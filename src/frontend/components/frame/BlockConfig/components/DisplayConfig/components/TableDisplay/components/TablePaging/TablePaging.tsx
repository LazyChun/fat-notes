import React from "react";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { Switch, Radio, Select, Space } from "antd";
import {
  AlignLeftOutlined,
  AlignRightOutlined,
  AlignCenterOutlined,
} from "@ant-design/icons";
import styles from "./TablePaging.less";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

interface TablePagingProps {}

// 表格配置
const TablePaging = (props: TablePagingProps) => {
  const i18n = useI18n();
  const tableConf = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.table
  );
  const dispatch = useAppDispatch();
  // 是否分页
  const handleUpdatePaging = (paging: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "options.table.paging", value: paging })
    );
  };
  // 更新对齐方式
  const handleUpdateColAlign = (align: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.table.colAlign", value: align })
    );
  };
  // 更新左冻结
  const handleUpdateFrozenLeft = (fLeftNumber: number) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.table.frozenLeft",
        value: fLeftNumber,
      })
    );
  };
  // 更新右冻结
  const handleUpdateFrozenRight = (fRightNumber: number) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.table.frozenRight",
        value: fRightNumber,
      })
    );
  };
  return (
    <DisplayCollapse title={i18n.text("block.table.display.table.title")}>
      <FatForm>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.table.display.table.paging")}
            </DisplayHighLight>
          }
        >
          <Switch
            checked={!!tableConf?.paging}
            onChange={(v) => handleUpdatePaging(v)}
          />
        </FatForm.Item>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.table.display.table.align")}
            </DisplayHighLight>
          }
        >
          <Radio.Group
            onChange={(e) => {
              handleUpdateColAlign(e.target.value);
            }}
            value={tableConf?.colAlign}
          >
            <Radio.Button value={"left"}>
              <AlignLeftOutlined />
            </Radio.Button>
            <Radio.Button value={"center"}>
              <AlignCenterOutlined />
            </Radio.Button>
            <Radio.Button value={"right"}>
              <AlignRightOutlined />
            </Radio.Button>
          </Radio.Group>
        </FatForm.Item>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.table.display.table.freezeCols")}
            </DisplayHighLight>
          }
        >
          <Space.Compact>
            <Select
              prefix={
                <DisplayHighLight>
                  {i18n.text("common.position.left")}
                </DisplayHighLight>
              }
              className={styles.freezeItemWidth}
              style={{ width: 120 }}
              value={tableConf?.frozenLeft}
              onSelect={(v) => handleUpdateFrozenLeft(v)}
              placeholder={i18n.text(
                "block.table.display.table.freezeCols.placeholder"
              )}
            >
              {[1, 2, 3].map((value) => {
                return (
                  <Select.Option key={value} value={value}>
                    <DisplayHighLight>
                      {i18n.text("block.table.display.table.freezeCols.item", {
                        count: "" + value,
                      })}
                    </DisplayHighLight>
                  </Select.Option>
                );
              })}
            </Select>
            <Select
              className={styles.freezeItemWidth}
              style={{ width: 120 }}
              value={tableConf?.frozenRight}
              onSelect={(v) => handleUpdateFrozenRight(v)}
              prefix={
                <DisplayHighLight>
                  {i18n.text("common.position.right")}
                </DisplayHighLight>
              }
              placeholder={i18n.text(
                "block.table.display.table.freezeCols.placeholder"
              )}
            >
              {[1, 2, 3].map((value) => {
                return (
                  <Select.Option key={value} value={value}>
                    <DisplayHighLight>
                      {i18n.text("block.table.display.table.freezeCols.item", {
                        count: "" + value,
                      })}
                    </DisplayHighLight>
                  </Select.Option>
                );
              })}
            </Select>
          </Space.Compact>
        </FatForm.Item>
      </FatForm>
    </DisplayCollapse>
  );
};

export default TablePaging;
