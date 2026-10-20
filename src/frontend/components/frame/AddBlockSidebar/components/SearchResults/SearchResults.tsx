import React, { useMemo } from "react";
import styles from "./SearchResults.less";
import classNames from "classnames";
import { board } from "utils";
import { SearchResultItem } from "./components";
import { trim, isEmpty } from "lodash";
import { useI18n } from "hooks";
import { If, Else, Then } from "react-if";
import { Empty } from "antd";
import { useAppSelector } from "reducers/store";
import { ActiveMenuType } from "enums";
import { selectAppliedAddBarLayout } from "reducers/settings/componentConfSlice";
import { selectVisibleAddBarBlocks } from "@/utils/addBarLayout";
import { matchPinyin } from "@/utils/pinyinMatch";

interface SearchResultsProps {
  searchValue?: string;
}

const SearchResults = (props: SearchResultsProps) => {
  const { searchValue } = props;
  const i18n = useI18n();
  const addBlockContext = useAppSelector(
    (state) => state.blockEdit.addBlockContext,
  );
  const inEditTabs = useAppSelector((state) => state.board.inEditTabs);
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const activityMenuKey = useAppSelector((state) => state.frame.activityMenuKey);
  const isPluginEdit = String(activeCatalogKey || "").startsWith("customPlugins.");
  const showPlugin =
    (activityMenuKey === ActiveMenuType.EXTENSION && isPluginEdit) ||
    (!!addBlockContext?.boardId?.startsWith("plugin:") &&
      !!addBlockContext?.tabId &&
      inEditTabs.includes(addBlockContext.tabId));
  const appliedLayout = useAppSelector(selectAppliedAddBarLayout);
  const filterBlockTypes = useMemo(() => {
    const typeItems = selectVisibleAddBarBlocks(
      board.getBlockTypes({ includePlugin: showPlugin }),
      appliedLayout,
    );
    return typeItems.filter((type) => {
      const typeName = board.getBlockTypeName(type.type, i18n.text);
      return matchPinyin(typeName, trim(searchValue));
    });
  }, [appliedLayout, i18n.locale, searchValue, showPlugin]);
  return (
    <If condition={!isEmpty(filterBlockTypes)}>
      <Then>
        <div className={classNames(styles.container)}>
          {filterBlockTypes.map((item) => {
            return (
              <SearchResultItem
                key={item.id}
                menuItem={item}
                searchValue={searchValue}
              />
            );
          })}
        </div>
      </Then>
      <Else>
        <div className={classNames(styles.empty)}>
          <Empty description={i18n.text("common.search.empty")} />
        </div>
      </Else>
    </If>
  );
};

export default SearchResults;
