import React, { useMemo } from "react";
import { useI18n } from "hooks";
import { FatForm, ColorSelector, Tip } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Select, Space, Slider } from "antd";
import { max, min } from "lodash";
import styles from "./ToDotStyle.less";
interface ToDotStyleProps {
  flowStyleConf: Block.FlowStyle;
  onUpdateFlowLine: (newLine: Block.FlowLineStyle) => void;
}

const ToDotStyle = (props: ToDotStyleProps) => {
  const { flowStyleConf, onUpdateFlowLine } = props;
  const i18n = useI18n();
  const line = flowStyleConf.line;
  const handleChangeColor = (color: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, toDotColor: color });
  };
  const handleChangeHoverColor = (color: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, toDotHoverColor: color });
  };
  const handleChangeShape = (shape: string) => {
    onUpdateFlowLine({ ...flowStyleConf.line, toDotShape: shape });
  };

  const sizeValue = useMemo(() => {
    return [line.toDotSize, line.toDotHoverSize].sort((a, b) => a - b);
  }, [line.toDotSize, line.toDotHoverSize]);

  const hanldeChangeSize = (size: [number, number]) => {
    const minValue = min(size);
    const maxValue = max(size);
    onUpdateFlowLine({
      ...flowStyleConf.line,
      toDotSize: minValue,
      toDotHoverSize: maxValue,
    });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.dot.to.title")}
          </DisplayHighLight>
        }
      >
        <Space>
          <ColorSelector
            type={"textBg"}
            onSelect={(v) => handleChangeColor(v)}
            value={line.toDotColor}
          />
          <Select
            value={line.toDotShape}
            style={{ minWidth: 80 }}
            onSelect={(v) => handleChangeShape(v)}
          >
            <Select.Option value={"circle"}>
              <DisplayHighLight>
                {i18n.text("block.flow.flowStyle.dot.shape.circle")}
              </DisplayHighLight>
            </Select.Option>
            <Select.Option value={"suqare"}>
              <DisplayHighLight>
                {i18n.text("block.flow.flowStyle.dot.shape.suqare")}
              </DisplayHighLight>
            </Select.Option>
          </Select>
          <ColorSelector
            type={"textBg"}
            onSelect={(v) => handleChangeHoverColor(v)}
            value={line.toDotHoverColor}
          />
          <Tip
            placement={"left"}
            text={i18n.text("block.flow.flowStyle.dot.to.size.hint")}
          >
            <Slider
              range={true}
              className={styles.slider}
              classNames={{
                handle: styles.sliderHandle,
              }}
              style={{
                width: 90,
              }}
              onChange={(v: [number, number]) => hanldeChangeSize(v)}
              value={sizeValue}
              styles={{
                track: {
                  background: "none",
                },
              }}
              tooltip={{
                formatter: (value) => {
                  const maxValue = max(sizeValue);
                  if (value < maxValue) {
                    return value + "px";
                  }
                  return (
                    value +
                    "px" +
                    " " +
                    i18n.text("block.flow.flowStyle.dot.size.hover")
                  );
                },
              }}
              handleStyle={[
                {
                  borderRadius: 10,
                  background: line.toDotColor,
                },
                {
                  borderRadius: 10,
                  background: line.toDotHoverColor,
                },
              ]}
              min={2}
              max={20}
            />
          </Tip>
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ToDotStyle;
