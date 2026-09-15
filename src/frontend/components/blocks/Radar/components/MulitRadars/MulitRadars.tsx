import React, { useContext } from "react";
import { ChartEmpty, ChartTooltip } from "components";
import { useUnit, useFixLayout, useTooltipFuncs } from "hooks";
import styles from "./MulitRadars.less";
import { SingleRadar } from "../";
import classNames from "classnames";
import { head } from "lodash";
interface MulitRadarsProps {
  empty: boolean;
  loading: boolean;
  showActions: boolean;
  item: Block.Item;
  radarLines: Draw.RadarLine[];
  onShowActions: UI.ShowActionsFunc;
  inConfig?: boolean;
}

const _MulitRadars = (props: MulitRadarsProps) => {
  const { item, radarLines, onShowActions, inConfig } = props;

  const { containerRef, itemHeight, itemWidth, col, sizeInited } = useFixLayout(
    { itemsCount: radarLines.length }
  );

  const { onHover, onLeave, onMosueMove } = useTooltipFuncs();

  const handleClick = (e: React.MouseEvent, line: Draw.RadarLine) => {
    if (!inConfig) {
      e.stopPropagation();
      e.preventDefault();
      const serie = head(line.series);
      onShowActions({
        posX: e.pageX,
        posY: e.pageY,
        serieId: line.id,
        mValue: -1,
        xValue: 0,
        dimensions: serie.dimensions,
      });
    }
  };
  return (
    <div ref={containerRef} className={styles.container}>
      {radarLines.map((rLine, index) => {
        const rowIndex = parseInt((index / col).toString(), 10);
        const colIndex = index % col;
        return sizeInited ? (
          <div
            key={index}
            className={classNames(styles.radarItem, {
              [styles.itemGap]: radarLines.length > 1,
            })}
            style={{
              width: itemWidth,
              height: itemHeight,
              top: rowIndex * itemHeight,
              left: colIndex * itemWidth,
            }}
            onMouseEnter={() => onHover(rLine)}
            onMouseLeave={onLeave}
            onMouseMove={onMosueMove}
            onClick={(e) => handleClick(e, rLine)}
          >
            <SingleRadar
              item={item}
              width={itemWidth - 8}
              height={itemHeight - 8}
              radarLines={[rLine]}
              index={index}
              isChild={true}
            />
          </div>
        ) : null;
      })}
    </div>
  );
};

const MulitRadars = (props: MulitRadarsProps) => {
  const { loading, empty, item, showActions } = props;
  const tooltipConf = item.commonOptions?.tooltip;
  const chartDisplay = item.commonOptions?.chartDisplay;
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  return (
    <ChartEmpty empty={empty} loading={loading}>
      <ChartTooltip<Draw.RadarLine>
        hide={showActions}
        tooltipConf={tooltipConf}
        tooltipTitle={(line: Draw.RadarLine) => {
          return line.name;
        }}
        tooltipFormat={(line: Draw.RadarLine) => {
          const series = line.series;
          return series?.map((serie) => {
            const formatValue = convertUnitStr(serie.value, serie.unit, {
              enUnit: serie.enUnit,
              precision: serie.precision,
              autoCarryOverOfUnits: serie.autoCarryOverOfUnits,
              valueConversion: serie.valueConversion,
            });
            return {
              namePrefix: serie.queryRefId,
              namePrefixColor: line.color,
              namePrefixFontWeight: "bold",
              name: serie.metricName,
              value: formatValue,
            };
          });
        }}
      >
        <_MulitRadars {...props} />
      </ChartTooltip>
    </ChartEmpty>
  );
};

export default MulitRadars;
