import React, { useMemo } from "react";
import styles from "./Radar.less";
import { BlockFrame } from "../";
import { chart, basic } from "utils";
import classNames from "classnames";
import { BlockActions, ChartEmpty, ChartTooltip } from "components";
import { useQuery, useBlockAction, useUnit } from "hooks";
import { SingleRadar, MulitRadars } from "./components";
import { Case, Switch } from "react-if";
import AutoSizer from "react-virtualized-auto-sizer";

interface RadarProps {
  item: Block.Item;
  inConfig?: boolean;
}

const _Radar = (props: RadarProps) => {
  const { item, inConfig } = props;
  const { actionState, onShowActions, onShowEChartActions } = useBlockAction(
    {}
  );
  const radar = item.options?.radar;
  const { queryResult, loading, mergeFrames, empty } = useQuery({
    bConfig: item,
    loadImmediately: true,
  });

  const radarLines = useMemo(() => {
    return chart.toRadarLines(mergeFrames || [], item);
  }, [mergeFrames, item]);

  return (
    <Switch>
      <Case condition={radar?.displayMode === "mulit"}>
        <MulitRadars
          item={item}
          radarLines={radarLines}
          loading={loading}
          empty={empty}
          showActions={actionState.visible}
          onShowActions={onShowActions}
          inConfig={inConfig}
        />
      </Case>
      <Case condition={radar?.displayMode === "single"}>
        <AutoSizer disableWidth={false} disableHeight={false}>
          {({ width, height }) => {
            return (
              <SingleRadar
                loading={loading}
                empty={empty}
                radarLines={radarLines}
                width={width}
                height={height}
                item={item}
                showingActions={actionState.visible}
                onShowEChartActions={onShowEChartActions}
              />
            );
          }}
        </AutoSizer>
      </Case>
    </Switch>
  );
};

const Radar = (props: RadarProps) => {
  const { item, inConfig } = props;
  const chartId = useMemo(() => {
    return "radar_" + basic.uuid();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <_Radar {...props} />
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default Radar;
