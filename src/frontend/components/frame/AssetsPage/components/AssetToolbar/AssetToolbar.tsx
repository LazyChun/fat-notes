import React from "react";
import styles from "./AssetToolbar.less";
import { Icon } from "components";
import { IconType } from "enums";
import { Tip } from "components";
import { useI18n } from "hooks";

interface AssetToolbarProps {
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onRefresh: () => void;
  currentPath: string;
  basePath: string;
  onNavigate: (path: string) => void;
  autoShowDetail: boolean;
  onToggleAutoShowDetail: () => void;
}

const AssetToolbar = (props: AssetToolbarProps) => {
  const {
    viewMode,
    onViewModeChange,
    onRefresh,
    currentPath,
    basePath,
    onNavigate,
    autoShowDetail,
    onToggleAutoShowDetail,
  } = props;
  const i18n = useI18n();

  const renderBreadcrumbs = () => {
    if (!currentPath || !basePath) return null;

    const normalizedBase = basePath.replace(/\\/g, "/");
    const normalizedCurrent = currentPath.replace(/\\/g, "/");

    const baseParts = normalizedBase.split("/").filter(Boolean);
    const baseName = baseParts[baseParts.length - 1] || normalizedBase;

    if (normalizedCurrent === normalizedBase) {
      return <span className={styles.pathText}>{baseName}</span>;
    }

    const relative = normalizedCurrent.substring(normalizedBase.length);
    const relativeParts = relative.split("/").filter(Boolean);

    const breadcrumbs = [];

    breadcrumbs.push(
      <span
        key="base"
        className={styles.pathLink}
        onClick={() => onNavigate(basePath)}
      >
        {baseName}
      </span>,
    );

    let accumPath = basePath;
    relativeParts.forEach((part, index) => {
      accumPath = accumPath + (accumPath.includes("\\") ? "\\" : "/") + part;
      breadcrumbs.push(
        <span key={`sep-${index}`} className={styles.pathSeparator}>
          /
        </span>,
      );

      if (index === relativeParts.length - 1) {
        breadcrumbs.push(
          <span key={`text-${index}`} className={styles.pathText}>
            {part}
          </span>,
        );
      } else {
        const pathToGo = accumPath;
        breadcrumbs.push(
          <span
            key={`link-${index}`}
            className={styles.pathLink}
            onClick={() => onNavigate(pathToGo)}
          >
            {part}
          </span>,
        );
      }
    });

    return <div className={styles.breadcrumbs}>{breadcrumbs}</div>;
  };

  return (
    <div className={styles.toolbar}>
      <div className={styles.left}>
        {currentPath && currentPath !== basePath && (
          <Icon
            type={IconType.ARROW_LEFT}
            size={16}
            button
            className={styles.backButton}
            onClick={() => {
              const normalizedCurrent = currentPath.replace(/\\/g, "/");
              const lastSlash = normalizedCurrent.lastIndexOf("/");
              if (lastSlash > -1) {
                const upPath = currentPath.substring(0, lastSlash);
                if (
                  upPath.replace(/\\/g, "/").length >=
                  basePath.replace(/\\/g, "/").length
                ) {
                  onNavigate(upPath);
                } else {
                  onNavigate(basePath);
                }
              } else {
                onNavigate(basePath);
              }
            }}
          />
        )}
        {currentPath && (
          <div className={styles.pathDisplay} title={currentPath}>
            <Icon
              type={IconType.FOLDER_OPEN}
              size={16}
              className={styles.pathIcon}
            />
            {renderBreadcrumbs()}
          </div>
        )}
      </div>
      <div className={styles.right}>
        <div className={styles.viewToggle}>
          <Tip
            title={
              autoShowDetail
                ? i18n.text("common.asset.autoShowDetail.on")
                : i18n.text("common.asset.autoShowDetail.off")
            }
            type="tooltip"
            placement="bottom"
          >
            <Icon
              button
              onClick={onToggleAutoShowDetail}
              size={16}
              type={autoShowDetail ? IconType.EYE : IconType.EYE_CLOSED}
            />
          </Tip>
          <Tip title={i18n.text("common.asset.refresh")} type="tooltip">
            <Icon
              button
              onClick={onRefresh}
              size={16}
              type={IconType.REFRESH}
            />
          </Tip>
          {viewMode === "grid" ? (
            <Tip title={i18n.text("common.asset.view.list")} type="tooltip">
              <Icon
                button
                onClick={() => onViewModeChange("list")}
                size={16}
                type={IconType.LIST_UNORDERED}
              />
            </Tip>
          ) : (
            <Tip title={i18n.text("common.asset.view.grid")} type="tooltip">
              <Icon
                button
                onClick={() => onViewModeChange("grid")}
                size={16}
                type={IconType.BOOK}
              />
            </Tip>
          )}
        </div>
      </div>
    </div>
  );
};

export default AssetToolbar;
