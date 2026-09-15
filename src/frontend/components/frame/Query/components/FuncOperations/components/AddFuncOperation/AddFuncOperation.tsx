import React, { useContext } from "react";
import { Popover, Space, Input, Empty } from "antd";
import { useI18n } from "hooks";
import { Icon, HighLightText } from "components";
import { IconType, FUNC_TYPES } from "enums";
import classNames from "classnames";
import styles from "./AddFuncOperation.less";
import { QueryContext } from "../../../query";
import { basic } from "utils";
import { useSafeState } from "ahooks";
import { If, Else, Then } from "react-if";

interface SearchFunctionItem {
  type: string;
  typeName: string;
  funcId: string;
  name: string;
}

const AddFuncOperation = () => {
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);
  const [open, setOpen] = useSafeState(false);
  // 搜索内容
  const [searchText, setSearchText] = useSafeState("");
  // 函数类型
  const [type, setType] = useSafeState("aggregate");
  // 搜索到的函数
  const [searchFunction, setSearchFunction] = useSafeState<
    SearchFunctionItem[]
  >([]);
  // 添加函数
  const hanldeAddFunc = (type: string, funcId: string) => {
    const funcs = query.dataConfig?.funcs || [];
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: [...funcs, { id: basic.uuid(), type, funcId }],
      },
    });
    setOpen(false);
    handleClear();
  };

  // 搜索
  const handleSearch = (value: string) => {
    setSearchText(value);
    const trimValue = value.trim().toLocaleLowerCase();
    const searchResult: SearchFunctionItem[] = [];
    FUNC_TYPES.forEach((item) => {
      const { type, children } = item;
      const typeName = i18n.text("block.query.func.type." + type);
      const filterChildren = children;
      if (typeName.toLocaleLowerCase().indexOf(trimValue) > -1) {
        filterChildren?.forEach((child) => {
          const { funcId = "", name = "" } = child;
          searchResult.push({ ...child, type, typeName, funcId, name });
        });
      } else {
        filterChildren?.forEach((child) => {
          const { funcId = "", name = "" } = child;
          if (name.toLocaleLowerCase().indexOf(trimValue) > -1) {
            searchResult.push({ ...child, type, typeName, funcId, name });
          }
        });
      }
    });
    setSearchFunction(searchResult);
  };

  const handleClear = () => {
    setSearchText("");
    setType("aggregate");
  };

  const content = (
    <div className={`${styles.addFunctionFloat}`}>
      <div className={styles.searchWrapper}>
        <Input.Search
          value={searchText}
          onChange={(e) => handleSearch(e.target.value)}
          onSearch={handleSearch}
          placeholder={i18n.text("common.search.placeholder")}
        />
      </div>
      <If condition={searchText.length > 0}>
        <Then>
          <If condition={searchFunction.length > 0}>
            <Then>
              <div className={styles.contentSearch}>
                {searchFunction.map((item) => {
                  const { type, typeName, funcId, name } = item;
                  return (
                    <div
                      key={`${type}_${funcId}`}
                      className={styles.itemWrap}
                      onClick={() => hanldeAddFunc(type, funcId)}
                    >
                      <HighLightText
                        searchText={searchText}
                        highLightColor={"#006AFF"}
                      >{`${typeName} / ${name}`}</HighLightText>
                    </div>
                  );
                })}
              </div>
            </Then>
            <Else>
              <div className={styles.noDataWrap}>
                <Empty description={i18n.text("common.data.empty.now")} />
              </div>
            </Else>
          </If>
        </Then>
        <Else>
          <div className={styles.content}>
            <div className={styles.leftType}>
              {FUNC_TYPES.map((item) => (
                <div
                  key={item.type}
                  className={`${styles.itemWrap} ${
                    item.type === type ? styles.active : ""
                  }`}
                  onClick={() => setType(item.type)}
                >
                  <span className={styles.categoryName}>
                    {i18n.text("block.query.func.type." + item.type)}
                  </span>
                  <Icon type={IconType.CHEVRON_RIGHT} size={16} />
                </div>
              ))}
            </div>
            <div className={styles.rightValue}>
              {FUNC_TYPES.find((item) => item.type === type)?.children?.map(
                (item) => (
                  <div
                    key={item.funcId}
                    className={styles.itemWrap}
                    onClick={() => hanldeAddFunc(type, item.funcId)}
                  >
                    {item.name}
                  </div>
                )
              )}
            </div>
          </div>
        </Else>
      </If>
    </div>
  );

  return (
    <Popover
      open={open}
      onOpenChange={(open) => {
        setOpen(open);
        handleClear();
      }}
      content={content}
      rootClassName={styles.addFunctionFloatWrap}
      placement={"bottomLeft"}
      trigger={"click"}
      getPopupContainer={() => document.body}
    >
      <div className={classNames(styles.container)}>
        <Space>
          <Icon size={16} type={IconType.ADD}></Icon>
          <div>{i18n.text("block.query.func.add")}</div>
        </Space>
      </div>
    </Popover>
  );
};

export default AddFuncOperation;
