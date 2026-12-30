import React, { useEffect, useState } from "react";
import { Modal, Spin, message } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onShowAbout } from "reducers/frame/aboutSlice";
import logo from "../../icons/light/images/logo.svg";
import styles from "./AboutModal.less";

interface AboutInfo {
  name: string;
  productName: string;
  appVersion: string;
  version: string;
  serverVersion: string;
  description: string;
  license?: string;
  copyrightHolder?: string;
  sourceUrl?: string;
  licenseUrl?: string;
}

const AboutModal = () => {
  const open = useAppSelector((state) => state.about.showModal);
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<AboutInfo | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const resp = await $.get<AboutInfo>("app/system/about");
        if (!cancelled && resp.isOk && resp.data) {
          setInfo(resp.data);
        }
      } catch (error) {
        console.error("Failed to load about info:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const onClose = () => {
    dispatch(onShowAbout(false));
  };

  const openAboutLink = async (path: string) => {
    try {
      const resp = await $.post(path);
      if (!resp.isOk) {
        message.error(resp.message || i18n.text("common.about.open.failed"));
      }
    } catch {
      message.error(i18n.text("common.about.open.failed"));
    }
  };

  const displayName = i18n.text("common.about.appName");
  const version = info?.appVersion || info?.version || "--";
  const year = new Date().getFullYear();

  return (
    <Modal
      title={i18n.text("common.header.menu.about")}
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
      centered
      width={460}
      className={styles.container}
    >
      <Spin spinning={loading}>
        <div className={styles.content}>
          <img src={logo} alt={displayName} className={styles.logo} />
          <div className={styles.title}>{displayName}</div>
          <div className={styles.subtitle}>
            {i18n.text("common.about.tagline")}
          </div>
          <div className={styles.meta}>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>
                {i18n.text("common.about.version")}
              </span>
              <span className={styles.metaValue}>{version}</span>
            </div>
            {info?.serverVersion && info.serverVersion !== version ? (
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>
                  {i18n.text("common.about.serverVersion")}
                </span>
                <span className={styles.metaValue}>{info.serverVersion}</span>
              </div>
            ) : null}
          </div>
          <div className={styles.copyright}>
            {i18n.text("common.about.copyright", { year: String(year) })}
          </div>
          <div className={styles.license}>{i18n.text("common.about.license")}</div>
          <div className={styles.links}>
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                void openAboutLink("app/system/openSource");
              }}
            >
              {i18n.text("common.about.source")}
            </button>
            <span className={styles.linkSep} aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                void openAboutLink("app/system/openLicense");
              }}
            >
              {i18n.text("common.about.viewLicense")}
            </button>
          </div>
        </div>
      </Spin>
    </Modal>
  );
};

export default AboutModal;
