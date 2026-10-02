/*
 * 折线图折线类型配置（图标按钮切换）
 * options.line.lineType: default 斜角 smooth 圆角 step 直角
 */
import React from "react";
import classNames from "classnames";
import { Radio } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./LineType.less";

type LineIconType = "default" | "smooth" | "step";

// 折线类型图标路径
const LINE_PATH: Record<LineIconType, string> = {
  default:
    "M12,4 C13.1045695,4 14,4.8954305 14,6 C14,6.47259729 13.8360814,6.90690934 13.5619972,7.2491831 L20.2379859,16.1502882 C20.4728424,16.0534305 20.7301815,16 21,16 C22.1045695,16 23,16.8954305 23,18 C23,19.1045695 22.1045695,20 21,20 C19.8954305,20 19,19.1045695 19,18 C19,17.5274027 19.1639186,17.0930907 19.4380028,16.7508169 L12.7620141,7.84971183 C12.5271576,7.9465695 12.2698185,8 12,8 C11.7301815,8 11.4728424,7.9465695 11.2379859,7.84971183 L4.56199724,16.7508169 C4.8360814,17.0930907 5,17.5274027 5,18 C5,19.1045695 4.1045695,20 3,20 C1.8954305,20 1,19.1045695 1,18 C1,16.8954305 1.8954305,16 3,16 C3.2698185,16 3.52715765,16.0534305 3.76201409,16.1502882 L10.4380028,7.2491831 C10.1639186,6.90690934 10,6.47259729 10,6 C10,4.8954305 10.8954305,4 12,4 Z",
  smooth:
    "M12,4 C13.0189413,4 13.8599124,4.76198095 13.9841761,5.74720565 C17.4585725,6.66292784 19.8347633,10.113307 21.1260069,16.0038208 C22.1715583,16.068595 23,16.9375511 23,18 C23,19.1045695 22.1045695,20 21,20 C19.8954305,20 19,19.1045695 19,18 C19,17.2014967 19.4679498,16.5122889 20.1445749,16.191651 C18.949045,10.7405603 16.8472619,7.62512273 13.85196,6.75415014 C13.5546551,7.48530872 12.8374339,8 12,8 C11.1625661,8 10.4453449,7.48530872 10.1474118,6.75500177 C7.15258534,7.62522076 5.05080726,10.7407788 3.85585669,16.1911391 C4.53252087,16.5129823 5,17.2018983 5,18 C5,19.1045695 4.1045695,20 3,20 C1.8954305,20 1,19.1045695 1,18 C1,16.8954305 1.8954305,16 3,16 L2.87405924,16.0035209 C4.16532252,10.1131912 6.54155413,6.66292964 10.0167185,5.7474353 C10.1400876,4.76198095 10.9810587,4 12,4 Z",
  step: "M12,4 C13.1045695,4 14,4.8954305 14,6 C14,6.93155158 13.3631171,7.71435119 12.5010222,7.93672788 L12.5,17.5 L19.0630137,17.4999808 C19.2850418,16.6373769 20.0680872,16 21,16 C22.1045695,16 23,16.8954305 23,18 C23,19.1045695 22.1045695,20 21,20 C20.0684484,20 19.2856488,19.3631171 19.0632721,18.5010222 L11.5,18.5 L11.4999808,7.93698631 C10.797527,7.75617972 10.2444328,7.20333368 10.0632721,6.50102216 L3.5,6.5 L3.50102216,16.0632721 C4.36311708,16.2856488 5,17.0684484 5,18 C5,19.1045695 4.1045695,20 3,20 C1.8954305,20 1,19.1045695 1,18 C1,17.0680872 1.63737692,16.2850418 2.49998077,16.0630137 L2.5,5.5 L10.0630137,5.49998077 C10.2850418,4.63737692 11.0680872,4 12,4 Z",
};

// 折线类型图标
const LineIcon: React.FC<{ type: LineIconType }> = ({ type }) => {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d={LINE_PATH[type]} fill="#6F7782" />
    </svg>
  );
};

// 折线类型配置
const LineType = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const lineOptions = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.line,
  );
  const lineType = lineOptions?.lineType || "default";
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.line.config.lineType")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          className={styles.lineType}
          value={lineType}
          onChange={(e) =>
            dispatch(
              onUpdateEditBlock({
                path: "options.line.lineType",
                value: e.target.value,
              }),
            )
          }
        >
          {(["default", "smooth", "step"] as LineIconType[]).map((type) => (
            <Radio.Button
              key={type}
              className={classNames(styles.lineButton, {
                [styles.actived]: lineType === type,
              })}
              value={type}
            >
              <LineIcon type={type} />
            </Radio.Button>
          ))}
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LineType;
