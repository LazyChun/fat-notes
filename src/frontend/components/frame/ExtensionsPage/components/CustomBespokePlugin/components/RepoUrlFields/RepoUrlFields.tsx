import React from "react";
import { Form, Input } from "antd";
import { useI18n } from "hooks";

const GITHUB_PAGE =
  /^https?:\/\/(www\.)?github\.com\/[^\s/?#]+\/[^\s/?#]+(?:\.git)?(?:\/(?:tree|blob)\/[^\s?#]+)?\/?$/;
const GITEE_PAGE =
  /^https?:\/\/(www\.)?gitee\.com\/[^\s/?#]+\/[^\s/?#]+(?:\.git)?(?:\/(?:tree|blob)\/[^\s?#]+)?\/?$/;

const RepoUrlFields: React.FC = () => {
  const i18n = useI18n();
  return (
    <>
      <Form.Item
        name="githubUrl"
        label="GitHub"
        extra={i18n.text("bespokePlugin.field.githubUrl.hint")}
        rules={[
          {
            pattern: GITHUB_PAGE,
            message: i18n.text("bespokePlugin.field.githubUrl.invalid"),
          },
        ]}
      >
        <Input
          placeholder="https://github.com/owner/repo"
          maxLength={300}
          allowClear
        />
      </Form.Item>
      <Form.Item
        name="giteeUrl"
        label="Gitee"
        extra={i18n.text("bespokePlugin.field.giteeUrl.hint")}
        rules={[
          {
            pattern: GITEE_PAGE,
            message: i18n.text("bespokePlugin.field.giteeUrl.invalid"),
          },
        ]}
      >
        <Input
          placeholder="https://gitee.com/owner/repo"
          maxLength={300}
          allowClear
        />
      </Form.Item>
    </>
  );
};

export default RepoUrlFields;
