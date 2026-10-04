import React from "react";
import { Radio, Space } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import {
  AlignLeftOutlined,
  AlignRightOutlined,
  AlignCenterOutlined,
} from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { ColorSelector, IconButton, FatForm } from "components";
import { IconType } from "enums";
import { When } from "react-if";

interface TitleAlignProps {
  hideTitleAlign?: boolean;
}

// 标题位置
const TitleAlign = (props: TitleAlignProps) => {
  const { hideTitleAlign } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const base = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions
  );
  // 修改字体bold
  const handleChangeBold = (bold: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.titleBold", value: bold })
    );
  };

  // 修改字体italic
  const handleChangeItalic = (italic: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.titleItalic", value: italic })
    );
  };

  // 修改字体颜色
  const handleChangeColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.titleColor", value: color })
    );
  };

  // 修改对齐方式
  const handleTextAlign = (align: string) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.titleAlign", value: align })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {hideTitleAlign
              ? i18n.text("common.config.display.panel.title.style")
              : i18n.text("common.config.display.panel.title.position")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space size={16}>
          <When condition={!hideTitleAlign}>
            <Radio.Group
              onChange={(e) => {
                handleTextAlign(e.target.value);
              }}
              value={base.titleAlign}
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
          </When>
          <IconButton
            selected={base?.titleBold}
            iconType={IconType.BOLD}
            onClick={() => handleChangeBold(!base?.titleBold)}
          />
          <IconButton
            selected={base?.titleItalic}
            iconType={IconType.ITALIC}
            onClick={() => handleChangeItalic(!base?.titleItalic)}
          />
          <ColorSelector
            onSelect={(color) => handleChangeColor(color)}
            type="text"
            value={base.titleColor}
            recommend="panel.title"
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default TitleAlign;
