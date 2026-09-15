import React from "react";
import styles from "./UrlParams.less";
import { useI18n } from "hooks";
import { ParamItem as UrlParamItem } from "@/utils/urlPath";
import { UrlParam } from "./components";
import { urlPath } from "utils";

interface UrlParamsProps {
  paramsList: UrlParamItem[];
  onUpdateUrl: (url: string) => void;
  onAddParam: (index: number) => void;
  url: string;
  paramsOptions: Action.ParamsItem[];
}

// 跳转参数
const UrlParams = (props: UrlParamsProps) => {
  const { paramsList, onUpdateUrl, onAddParam, url, paramsOptions } = props;
  const i18n = useI18n();
  const handleUpdateUrl = (
    key: "key" | "value",
    value: string,
    index: number
  ) => {
    const list = [...paramsList];
    if (list.length > index) {
      list[index][key] = value;
    }
    const newUrl = urlPath.paramsListToUrl(list, url);
    onUpdateUrl(newUrl);
  };
  const handleDelete = (index: number) => {
    const list = [...paramsList];
    list.splice(index, 1);
    const newUrl = urlPath.paramsListToUrl(list, url);
    onUpdateUrl(newUrl);
  };
  return (
    <div className={styles.container}>
      <div>{i18n.text("action.link.params.urlTitle")}</div>
      {paramsList.map((item, index) => {
        return (
          <UrlParam
            key={index}
            onDelete={handleDelete}
            onUpdateUrl={handleUpdateUrl}
            onAddParam={onAddParam}
            item={item}
            paramsOptions={paramsOptions}
          />
        );
      })}
    </div>
  );
};

export default UrlParams;
