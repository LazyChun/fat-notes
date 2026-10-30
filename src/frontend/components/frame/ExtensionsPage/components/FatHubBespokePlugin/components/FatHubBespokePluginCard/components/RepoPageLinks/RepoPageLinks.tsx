import React from "react";
import classnames from "classnames";
import { Tooltip, message } from "antd";
import { GithubOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import requests from "@/utils/requests";
import styles from "./RepoPageLinks.less";

interface RepoPageLinksProps {
  className?: string;
  githubUrl?: string;
  giteeUrl?: string;
}

const GiteeMark: React.FC = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
    <path
      fill="currentColor"
      d="M11.984 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.016 0zm6.09 5.333c.328 0 .593.266.592.593v1.482a.594.594 0 0 1-.593.592H9.777c-.982 0-1.778.796-1.778 1.778v5.63c0 .327.266.592.593.592h5.63c.982 0 1.778-.796 1.778-1.778v-.296a.593.593 0 0 0-.592-.593h-4.15a.592.592 0 0 1-.592-.592v-1.482a.593.593 0 0 1 .593-.592h6.815c.327 0 .593.265.593.592v3.408a4 4 0 0 1-4 4H5.926a.593.593 0 0 1-.593-.593V9.778a4.444 4.444 0 0 1 4.445-4.444h8.296z"
    />
  </svg>
);

const RepoPageLinks: React.FC<RepoPageLinksProps> = ({
  className,
  githubUrl,
  giteeUrl,
}) => {
  const i18n = useI18n();
  const github = String(githubUrl || "").trim();
  const gitee = String(giteeUrl || "").trim();
  if (!github && !gitee) return null;

  const openPage = async (url: string) => {
    try {
      const resp = await requests.post<{ url?: string }>(
        "app/system/openExternalUrl",
        { url },
      );
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("bespokePlugin.repo.open.failed"),
        );
      }
    } catch {
      message.error(i18n.text("bespokePlugin.repo.open.failed"));
    }
  };

  return (
    <span
      className={classnames(styles.links, className)}
      onClick={(event) => event.stopPropagation()}
    >
      {github ? (
        <Tooltip title={i18n.text("bespokePlugin.repo.github.open")}>
          <button
            type="button"
            className={styles.link}
            aria-label={i18n.text("bespokePlugin.repo.github.open")}
            onClick={() => {
              void openPage(github);
            }}
          >
            <GithubOutlined />
          </button>
        </Tooltip>
      ) : null}
      {gitee ? (
        <Tooltip title={i18n.text("bespokePlugin.repo.gitee.open")}>
          <button
            type="button"
            className={styles.link}
            aria-label={i18n.text("bespokePlugin.repo.gitee.open")}
            onClick={() => {
              void openPage(gitee);
            }}
          >
            <GiteeMark />
          </button>
        </Tooltip>
      ) : null}
    </span>
  );
};

export default RepoPageLinks;
