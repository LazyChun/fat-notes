import React, { ReactNode, useEffect, useMemo } from "react";
import styles from "./VisualMapLegend.less";
import { useSafeState } from "ahooks";
import { When } from "react-if";
import classNames from "classnames";
import { Slider, Tooltip } from "antd";
import { useUnit } from "hooks";
import { SliderMarks } from "antd/es/slider";
import { head, last } from "lodash";
import { color } from "utils";

interface VisualMapLegendProps {
  min?: number;
  max?: number;
  children: ReactNode;
  vLegend: Block.VisualMapLegend;
  mode: "bar" | "list" | string;
  displayValues: Block.DisplayValue[];
  activeDisplayValues: string[];
  serie: Query.DataSerie;
  onUpdateRange: (min: number, max: number) => void;
  gradientColors: string[];
}

// visualMap图例
const VisualMapLegend = (props: VisualMapLegendProps) => {
  const {
    min,
    max,
    vLegend,
    children,
    mode,
    serie,
    onUpdateRange,
    gradientColors,
    displayValues,
    activeDisplayValues,
  } = props;
  // 自动slider图例
  const [sliderValue, setSliderValue] = useSafeState<[number, number]>([
    min || 0,
    max || 0,
  ]);
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  useEffect(() => {
    setSliderValue([min || 0, max || 0]);
  }, [min, max]);
  const legendPosition = vLegend?.position || "left";
  // slider marks
  const marks: SliderMarks = useMemo(() => {
    return {
      [sliderValue[0]]: {
        label: convertUnitStr(sliderValue[0], serie?.unit, {
          enUnit: serie?.enUnit,
          precision: serie?.precision,
          autoCarryOverOfUnits: serie?.autoCarryOverOfUnits,
          valueConversion: serie?.valueConversion,
        }),
      },
      [sliderValue[1]]: {
        label: convertUnitStr(sliderValue[1], serie?.unit, {
          enUnit: serie?.enUnit,
          precision: serie?.precision,
          autoCarryOverOfUnits: serie?.autoCarryOverOfUnits,
          valueConversion: serie?.valueConversion,
        }),
      },
    };
  }, [sliderValue, serie]);

  // 当前选中范围渐变颜色列表
  const colorList = useMemo(() => {
    return color.getRangeGradientColors2(gradientColors, min, max, sliderValue);
  }, [gradientColors, sliderValue, min, max]);

  // 自动图例渐变颜色
  const trackStyle: React.CSSProperties = useMemo(() => {
    const gradient = legendPosition === "bottom" ? "to left" : "to bottom";
    return {
      background: `linear-gradient(${gradient}, ${
        colorList?.[colorList?.length - 1]
      }, ${colorList?.[0]})`,
    };
  }, [legendPosition, colorList]);

  // 自动图例滑块颜色
  const handleStyle: React.CSSProperties[] = useMemo(() => {
    return [
      {
        background: head(colorList),
      },
      {
        background: last(colorList),
      },
    ];
  }, [colorList]);

  // 更新滑动选项值
  const handleSliderChange = (value: [number, number]) => {
    setSliderValue(value);
    onUpdateRange(value[0], value[1]);
  };

  const handleClickListItem = (displayValueId: string) => {};
  return (
    <div className={styles.container}>
      {children}
      <When condition={legendPosition !== "none"}>
        <When condition={mode === "bar"}>
          <div
            className={classNames({
              [styles.sliderLegend]: legendPosition !== "bottom",
              [styles.sliderLegendLeft]: legendPosition === "left",
              [styles.sliderLegendBottom]: legendPosition === "bottom",
              [styles.sliderLegendRight]: legendPosition === "right",
            })}
          >
            <Slider
              vertical={legendPosition === "bottom" ? false : true}
              range
              min={min}
              max={max}
              dots={false}
              className={styles.slider}
              classNames={{
                handle: styles.sliderHandle,
                tracks: styles.sliderTracks,
                rail: styles.sliderRail,
                track: styles.sliderTrack,
              }}
              marks={marks}
              value={sliderValue}
              onChange={handleSliderChange}
              tooltip={{ open: false }}
              styles={{
                tracks: trackStyle,
                track: {
                  background: "none",
                },
              }}
              handleStyle={handleStyle}
              step={0.01}
            />
          </div>
        </When>
        <When condition={mode === "list"}>
          <div
            className={classNames({
              [styles.listLegend]: legendPosition !== "bottom",
              [styles.listLegendLeft]: legendPosition === "left",
              [styles.listLegendBottom]: legendPosition === "bottom",
              [styles.listLegendRight]: legendPosition === "right",
            })}
          >
            {displayValues.map((item, index) => {
              const isActived = activeDisplayValues.includes(item.id);

              return (
                <div
                  key={index}
                  className={styles.legendItem}
                  onClick={() => handleClickListItem(item.id)}
                >
                  {legendPosition !== "right" && (
                    <i
                      className={styles.itemColor}
                      style={{ background: isActived ? item.color : "#9aa4b2" }}
                    ></i>
                  )}
                  <span className={styles.itemName}>
                    <Tooltip
                      title={""}
                      getTooltipContainer={() => document.body}
                    >
                      <span style={{ color: !isActived ? "#9aa4b2" : "" }}>
                        {""}
                      </span>
                    </Tooltip>
                  </span>
                  {legendPosition === "right" && (
                    <i
                      className={styles.itemColor}
                      style={{ background: isActived ? item.color : "#9aa4b2" }}
                    ></i>
                  )}
                </div>
              );
            })}
          </div>
        </When>
      </When>
    </div>
  );
};

export default VisualMapLegend;
