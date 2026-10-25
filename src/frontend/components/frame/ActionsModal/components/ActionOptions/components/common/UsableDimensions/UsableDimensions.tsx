import React from "react";
import styles from "./UsableDimensions.less";
import { FatForm } from "components";
import { useAppSelector } from "reducers/store";
import { useDbs, useFuncs, useI18n } from "hooks";
import { DimensionLabel } from "./components";
import { Else, If, Then } from "react-if";
import { isEmpty } from "lodash";
import { block, action, board } from "utils";
import { BlockType } from "enums";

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
  const blockTypeName = board.getBlockTypeName(currentBlock?.type, i18n.text);
  const flowOutParams = block.isFlowBlock(currentBlock?.type)
    ? block.getFlowEndOutParams(currentBlock)
    : [];
  const labelOf = (dim: string) => {
    if (dim === "triggerDate") {
      return i18n.text("action.relate.out.dimension.triggerDate", {
        blockType: blockTypeName,
      });
    }
    if (currentBlock.type === BlockType.variable) {
      const variable = currentBlock.options?.variable?.items?.find(
        (item) => item.id === dim,
      );
      if (!variable) {
        return dim;
      }
      const label = String(variable.label || "").trim();
      const name = variable.name || dim;
      return label ? `${label} ($${name})` : `$${name}`;
    }
    if (currentBlock.type === BlockType.filter) {
      const field = currentBlock.options?.filter?.fields?.find(
        (item) => item.id === dim,
      );
      return field?.alias || field?.name || field?.key || dim;
    }
    return (
      i18n.text("action.relate.out.dimension." + dim, {
        blockType: blockTypeName,
      }) +
      "(" +
      dim +
      ")"
    );
  };
  return (
    <FatForm.Item label={title} className={styles.container}>
      <div className={styles.content}>
        <If condition={block.isScriptRelateBlock(currentBlock.type)}>
          <Then>
            <If
              condition={
                !!action
                  .getTriggerBlockOutDimensions(currentBlock.type, currentBlock)
                  .length
              }
            >
              <Then>
                {action
                  .getTriggerBlockOutDimensions(currentBlock.type, currentBlock)
                  .map((key) => (
                    <DimensionLabel key={key} text={key} />
                  ))}
              </Then>
              <Else>
                <div>{i18n.text("block.code.outKeys.empty")}</div>
              </Else>
            </If>
          </Then>
          <Else>
        <If condition={block.isFlowBlock(currentBlock.type)}>
          <Then>
            <If condition={!!flowOutParams.length}>
              <Then>
                {flowOutParams.map((param) => (
                  <DimensionLabel key={param.id} text={param.name || "--"} />
                ))}
              </Then>
              <Else>
                <div>--</div>
              </Else>
            </If>
          </Then>
          <Else>
            <If condition={block.isTriggerBlock(currentBlock.type)}>
              <Then>
                {action
                  .getTriggerBlockOutDimensions(currentBlock.type, currentBlock)
                  .map((d) => (
                    <DimensionLabel key={d} text={labelOf(d)} />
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
          </Else>
        </If>
          </Else>
        </If>
      </div>
    </FatForm.Item>
  );
};

export default UsableDimensions;
