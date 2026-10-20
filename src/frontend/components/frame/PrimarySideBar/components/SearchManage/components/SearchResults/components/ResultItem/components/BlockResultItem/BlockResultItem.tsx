import React, { useMemo } from "react";
import { LayoutTemplate } from "lucide-react";
import { ContentSearchResult } from "reducers/search/contentSearchSlice";
import styles from "./BlockResultItem.less";
import classnames from "classnames";
import { Icon, HighLightText } from "components";
import { IconType } from "enums";
import { board } from "utils";
import { useSelector } from "react-redux";
import { RootState, useAppDispatch } from "reducers/store";
import { onNavigate } from "reducers/router/routerSlice";

interface BlockResultItemProps {
  result: ContentSearchResult;
}

const getIconTypeByBlockType = (widgetType: string): IconType | null => {
  if (!widgetType) {
    return null;
  }
  const wTypes = board.getBlockTypes();
  const wType = wTypes.find((item) => item.type === widgetType);
  if (!wType) {
    return null;
  }
  return wType.iconType;
};

const BlockResultItem: React.FC<BlockResultItemProps> = ({ result }) => {
  const dispatch = useAppDispatch();
  const { keyword } = useSelector((state: RootState) => state.contentSearch);

  const iconType = useMemo(
    () => getIconTypeByBlockType(result.widgetType),
    [result.widgetType],
  );

  const nameFields = [
    "name",
    "defaultName",
    "title",
    "defaultTitle",
    "boardName",
  ];
  const nameMatch = result.matchedFields?.find((mf) =>
    nameFields.includes(mf.field),
  );
  const contentMatch = result.matchedFields?.find(
    (mf) => !nameFields.includes(mf.field),
  );
  const nameRanges = nameMatch?.matches;
  const contentRanges = contentMatch?.matches;

  const handleClick = () => {
    if (!result.boardId) return;
    dispatch(
      onNavigate({
        targetType: "board",
        targetId: result.boardId,
        params: {
          blockId: result.widgetId,
          nonce: Date.now(),
        },
      }),
    );
  };

  return (
    <div
      className={styles.container}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      title={result.widgetName || "Unnamed Card"}
    >
      {nameMatch && (
        <div className={styles.nameRow}>
          {iconType ? (
            <Icon type={iconType} size={20} className={styles.icon} />
          ) : (
            <LayoutTemplate className={styles.icon} size={20} />
          )}
          <span
            className={styles.text}
            title={result.widgetName || "Unnamed Card"}
          >
            <HighLightText
              searchText={keyword}
              ranges={nameRanges}
              highLightColor="#1677ff"
            >
              {result.widgetName || "Unnamed Card"}
            </HighLightText>
          </span>
        </div>
      )}

      {contentMatch && (
        <div
          className={classnames(styles.contentRow, {
            [styles.withIndent]: nameMatch,
            [styles.withIcon]: !nameMatch,
          })}
        >
          {!nameMatch &&
            (iconType ? (
              <Icon type={iconType} size={20} className={styles.icon} />
            ) : (
              <LayoutTemplate className={styles.icon} size={20} />
            ))}
          <span className={styles.text} title={contentMatch.text}>
            <HighLightText
              searchText={keyword}
              ranges={contentRanges}
              highLightColor="#1677ff"
            >
              {contentMatch.text}
            </HighLightText>
          </span>
        </div>
      )}
    </div>
  );
};

export default BlockResultItem;
