import React from "react";
import { FatForm, Tip } from "components";
import { useI18n } from "hooks";
import { DisplayHighLight } from "../../../../../../../Common";
import { Input, Space, Radio, Checkbox } from "antd";
import {
  AlignLeftOutlined,
  AlignRightOutlined,
  AlignCenterOutlined,
} from "@ant-design/icons";

interface ColWidthProps {
  col: BlockOptions.TableCol;
  onUpdateCol: (key: string, value: string | number) => void;
}

// 列宽设置
const ColWidth = (props: ColWidthProps) => {
  const { col, onUpdateCol } = props;
  const i18n = useI18n();
  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.table.display.col.width")}
        </DisplayHighLight>
      }
    >
      <Space>
        <DisplayHighLight
          text={i18n.text("block.table.display.col.width.placholder")}
        >
          <Input
            placeholder={i18n.text("block.table.display.col.width.placholder")}
            value={col?.width}
            onChange={(e) => onUpdateCol("width", e.target.value)}
          />
        </DisplayHighLight>
        <Radio.Group
          value={col?.align}
          onChange={(e) => onUpdateCol("align", e.target.value)}
        >
          <Radio.Button value={"left"}>
            <Tip text={i18n.text("block.table.display.col.align.left")}>
              <AlignLeftOutlined />
            </Tip>
          </Radio.Button>
          <Radio.Button value={"center"}>
            <Tip text={i18n.text("block.table.display.col.align.center")}>
              <AlignCenterOutlined />
            </Tip>
          </Radio.Button>
          <Radio.Button value={"right"}>
            <Tip text={i18n.text("block.table.display.col.align.right")}>
              <AlignRightOutlined />
            </Tip>
          </Radio.Button>
        </Radio.Group>
        <Checkbox
          checked={col?.sortable}
          onChange={(e) => onUpdateCol("sortable", e.target.value)}
        >
          <DisplayHighLight
            text={i18n.text("block.table.display.col.width.placholder")}
          >
            {i18n.text("block.table.display.col.sort")}
          </DisplayHighLight>
        </Checkbox>
      </Space>
    </FatForm.Item>
  );
};

export default ColWidth;
