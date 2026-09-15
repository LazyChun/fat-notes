import React from "react";
import styles from "./RequestOptions.less";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { Radio } from "antd";
import { When } from "react-if";
import { PostParamsInput, OutParamsPicker } from "./components";

interface RequestOptionsProps {
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
}

// 请求选项配置
const RequestOptions = (props: RequestOptionsProps) => {
  const { spiderConf, onChange } = props;
  const i18n = useI18n();
  const handleChange = (key: string, v: string | object) => {
    onChange(key, v);
  };
  return (
    <>
      <FatForm.Item label={i18n.text("block.spider.queryType.title")}>
        <Radio.Group
          value={spiderConf.requestType}
          onChange={(e) => handleChange("requestType", e.target.value)}
        >
          <Radio value={"post"}>
            {i18n.text("block.spider.queryType.post")}
          </Radio>
          <Radio value={"get"}>
            {i18n.text("block.spider.queryType.get")}
          </Radio>
        </Radio.Group>
      </FatForm.Item>
      <When condition={spiderConf.requestType === "post"}>
        <PostParamsInput spiderConf={spiderConf} onChange={onChange} />
      </When>
      <OutParamsPicker spiderConf={spiderConf} onChange={onChange} />
    </>
  );
};

export default RequestOptions;
