import React from "react";
import styles from "./UsableDimensions.less";
import { FatForm } from "components";
import { useAppSelector } from "reducers/store";
import { useDbs, useFuncs, useI18n } from "hooks";
import { DimensionLabel } from "./components";
import { Else, If, Then } from "react-if";
import { isEmpty } from "lodash";
import { block, action } from "utils";

interface UsableDimensionsProps {
  title: string;
}

const UsableDimensions = (props: UsableDimensionsProps) => {
  const { title } = props;
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock,
  );
  const queries = currentBlock.reqParams.queries;
  const { dimensions } = useFuncs({ queries });
  const { getDsColByDsColumnId } = useDbs();
  const i18n = useI18n();
  return (
    <FatForm.Item label={title} className={styles.container}>
      <div className={styles.content}>
        <If condition={block.isTriggerBlock(currentBlock.type)}>
          <Then>
            {action
              .getTriggerBlockOutDimensions(currentBlock.type)
              .map((d) => (
                <DimensionLabel
                  key={d}
                  text={
                    i18n.text("action.relate.out.dimension." + d, {
                      blockType: i18n.text(
                        `block.name.${currentBlock?.type}`,
                      ),
                    }) +
                    "(" +
                    d +
                    ")"
                  }
                />
              ))}
          </Then>
          <Else>
            <If condition={!isEmpty(dimensions)}>
              <Then>
                {dimensions.map((d) => {
                  const query = queries.find((q) => q.id === d.queryId);
                  const dsCol = getDsColByDsColumnId(query, d.dsColumnId);
                  return (
                    <DimensionLabel key={d.id} text={dsCol?.name || "--"} />
                  );
                })}
              </Then>
              <Else>
                <div>--</div>
              </Else>
            </If>
          </Else>
        </If>
      </div>
    </FatForm.Item>
  );
};

export default UsableDimensions;
