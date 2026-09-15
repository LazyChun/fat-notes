import React from "react";
import { Button, Space } from "antd";
import { CloudUploadOutlined, SettingOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { useMemo, useState } from "react";
import { PublishModal, RejectedReasonModal, SettingsModal } from "./components";
import { When } from "react-if";
import { Tip } from "components";
import type {
  PublishExtensionFormValues,
  PublishExtensionSuccessData,
} from "./components/PublishModal/PublishModal";

interface PublishButtonProps {
  extensionId: string;
  extensionName?: string;
  initialVersion?: string;
  initialValues?: Partial<PublishExtensionFormValues>;
  disabled?: boolean;
  size?: "small" | "middle" | "large";
  type?: "default" | "primary" | "dashed" | "link" | "text";
  onSuccess?: (result: PublishExtensionSuccessData) => void;
  lastExtensionVersion?: Extension.Version;
  extensionIcon?: string;
  extensionDescription?: string;
}

const PublishButton: React.FC<PublishButtonProps> = (props) => {
  const {
    extensionId,
    extensionName,
    initialVersion,
    initialValues,
    disabled = false,
    extensionDescription = props.extensionDescription || undefined,
    size = "small",
    type = "primary",
    onSuccess,
    lastExtensionVersion,
  } = props;
  const i18n = useI18n();
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const [publishOpen, setPublishOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rejectedOpen, setRejectedOpen] = useState(false);

  const btnDisabled = disabled || !isLoggedIn;
  const latestStatus = String(lastExtensionVersion?.status || "").toLowerCase();
  const isRejected = latestStatus === "rejected";
  const rejectReason = String(lastExtensionVersion?.reject_reason || "").trim();

  const republishInitialValues = useMemo<
    Partial<PublishExtensionFormValues> | undefined
  >(() => {
    if (!isRejected || !lastExtensionVersion) return initialValues;
    return {
      ...initialValues,
      version:
        String(lastExtensionVersion.version || "").trim() ||
        String(initialVersion || "").trim(),
      short_desc:
        String(lastExtensionVersion.extension?.short_desc || "").trim() ||
        String(initialValues?.short_desc || "").trim(),
      changelog: String(lastExtensionVersion.changelog || "").trim(),
      min_version: String(lastExtensionVersion.min_version || "").trim(),
      max_version: String(lastExtensionVersion.max_version || "").trim(),
      platform: String(lastExtensionVersion.platform || "").trim(),
      architecture: String(lastExtensionVersion.architecture || "").trim(),
      dependencies: String(lastExtensionVersion.dependencies || "").trim(),
      permissions: String(lastExtensionVersion.permissions || "").trim(),
      release_type:
        String(lastExtensionVersion.release_type || "").trim() ||
        initialValues?.release_type,
      customTags: (lastExtensionVersion.extension?.custom_tags || []).map(
        (item) => item.id,
      ),
    };
  }, [initialValues, initialVersion, isRejected, lastExtensionVersion]);

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    if (btnDisabled) return;
    if (isRejected) {
      setRejectedOpen(true);
      return;
    }
    setPublishOpen(true);
  };

  const trigger = (
    <Button
      size={size}
      type={type}
      danger={isRejected}
      icon={<CloudUploadOutlined />}
      disabled={btnDisabled}
      onClick={handleOpen}
    >
      {isRejected
        ? i18n.text("extensions.publishButton.rejected.trigger")
        : i18n.text("extensions.publishButton.trigger")}
    </Button>
  );

  return (
    <>
      <When condition={isLoggedIn}>
        <Space.Compact>
          {trigger}
          <When condition={!!lastExtensionVersion}>
            <Tip
              hideArrow
              text={i18n.text("extensions.catalog.customSkills.config.title")}
            >
              <Button
                size="small"
                icon={<SettingOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  setSettingsOpen(true);
                }}
              />
            </Tip>
          </When>
        </Space.Compact>
      </When>
      <PublishModal
        open={publishOpen}
        extensionId={extensionId}
        type={type}
        extensionIcon={props.extensionIcon}
        extensionName={extensionName}
        extensionDescription={extensionDescription}
        initialVersion={initialVersion}
        initialValues={republishInitialValues}
        onCancel={() => setPublishOpen(false)}
        onSuccess={(result) => {
          setRejectedOpen(false);
          setPublishOpen(false);
          onSuccess?.(result);
        }}
      />
      <RejectedReasonModal
        open={rejectedOpen}
        onCancel={() => setRejectedOpen(false)}
        rejectReason={rejectReason}
        onRepublish={() => {
          setRejectedOpen(false);
          setPublishOpen(true);
        }}
      />
      <SettingsModal
        open={settingsOpen}
        extensionId={extensionId}
        extensionName={extensionName}
        values={{
          description: lastExtensionVersion?.extension?.description,
          short_desc: initialValues?.short_desc || "",
          customTags: (lastExtensionVersion?.extension?.custom_tags || []).map(
            (item) => item.id,
          ),
        }}
        onCancel={() => setSettingsOpen(false)}
      />
    </>
  );
};

export default PublishButton;
