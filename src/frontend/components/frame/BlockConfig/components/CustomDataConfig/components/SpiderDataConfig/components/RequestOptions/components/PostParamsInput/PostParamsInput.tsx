import React from "react";
import { FatForm, FatJsonEditor } from "components";
import { useI18n } from "hooks";

interface PostParamsInputProps {
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
}

const PostParamsInput = (props: PostParamsInputProps) => {
  const { spiderConf, onChange } = props;
  const i18n = useI18n();
  const handleChange = (key: string, v: string | object) => {
    onChange(key, v);
  };

  return (
    <FatForm.Item label={i18n.text("block.spider.query.inParams.title")}>
      <FatJsonEditor
        collapse={true}
        rootName={i18n.text("common.params.in")}
        value={spiderConf.postParams}
        onChange={(json) => handleChange("postParams", json)}
      />
    </FatForm.Item>
  );
};

export default PostParamsInput;
