import React, { ReactNode, useEffect } from "react";
import { useI18n } from "hooks";
import { useIntl } from "react-intl";
import { Modal, notification } from "antd";
import { set } from "lodash";
import { setHostIntegration } from "@/pluginSdk/sdkFactory";

type CopyOptions = {
  onCopy?: (clipboardData: DataTransfer | null) => void;
};

const fallbackCopyText = (
  text: string,
  onCopy?: (clipboardData: DataTransfer | null) => void,
) => {
  return new Promise<boolean>((resolve) => {
    const handleCopy = (e: ClipboardEvent) => {
      const cd = e.clipboardData;
      if (cd) {
        cd.setData("text/plain", text);
        e.preventDefault();
      }
      onCopy?.(cd || null);
      document.removeEventListener("copy", handleCopy);
    };

    document.addEventListener("copy", handleCopy);

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "0";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();

    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    document.removeEventListener("copy", handleCopy);
    resolve(ok);
  });
};

const copyText = async (
  text: string,
  onCopy?: (clipboardData: DataTransfer | null) => void,
) => {
  const v = String(text ?? "");
  if (!v) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(v);
      onCopy?.(null);
      return true;
    }
  } catch {
    return fallbackCopyText(v, onCopy);
  }
  return fallbackCopyText(v, onCopy);
};

interface InitFrameProps {
  children: ReactNode;
}

// 出刷frame
const InitFrame = (props: InitFrameProps) => {
  const { children } = props;
  // 国际化
  const i18n = useI18n();
  // 捕获宿主的 react-intl 实例，同步到 plugin SDK 的 host integration，
  // 使插件能通过 sdk.ui.i18n.getMessages() 拿到宿主消息目录，
  // 进而正确渲染宿主远程组件（如 DataQueryCommon）的国际化文案。
  const intl = useIntl();
  // 确认弹框Modal调用方法
  const confirm = (
    title: string | ReactNode,
    content: string | ReactNode,
    okText?: string,
    cancelText?: string,
    type?: "confirm" | "info" | "error" | "success",
    icon?: ReactNode,
    style?: React.CSSProperties,
    className?: string,
  ) => {
    return new Promise<boolean>((resolve) => {
      Modal[type || "confirm"]({
        title,
        content,
        icon,
        onCancel: () => resolve(false),
        onOk: () => resolve(true),
        okText: okText || i18n.text("common.ok"),
        cancelText: cancelText || i18n.text("common.cancel"),
        style: { ...style, borderRadius: 2, padding: 8 },
        wrapStyle: { borderRadius: 3 },
        okButtonProps: { style: { borderRadius: 2 }, size: "small" },
        cancelButtonProps: { style: { borderRadius: 2 }, size: "small" },
        width: style?.width,
        closable: true,
        className,
      });
    });
  };
  // 全局通知 title:通知标题  content:通知描述 config:自定义通知配置
  const globalNotification = {
    success: (
      title: ReactNode,
      content?: ReactNode,
      config?: Record<string, unknown>,
    ) => {
      return notification.success({
        message: title,
        description: content,
        ...config,
      });
    },
    error: (
      title: ReactNode,
      content?: ReactNode,
      config?: Record<string, unknown>,
    ) => {
      return notification.error({
        message: title,
        description: content,
        ...config,
      });
    },
    info: (
      title: ReactNode,
      content?: ReactNode,
      config?: Record<string, unknown>,
    ) => {
      return notification.info({
        message: title,
        description: content,
        ...config,
      });
    },
    warning: (
      title: ReactNode,
      content?: ReactNode,
      config?: Record<string, unknown>,
    ) => {
      return notification.warning({
        message: title,
        description: content,
        ...config,
      });
    },

    destroy: () => {
      notification.destroy();
    },
  };

  // 成功提示
  function success(content?: string) {
    return globalNotification.success(content || "");
  }

  // 警告提示
  function warn(content?: string) {
    return globalNotification.warning(content || "");
  }

  // 错误提示
  function error(content?: string) {
    return globalNotification.error(content || "");
  }
  // 全局复制方法 copyInfo 复制信息 successHint 成功提示 options  复制配置
  const _copy = (
    copyInfo?: string,
    successHint?: string,
    options?: CopyOptions,
  ) => {
    if (!copyInfo) return;
    return new Promise((resolve) => {
      // 调用copy方法
      void copyText(copyInfo || "", options?.onCopy).then((ok) => {
        if (ok) {
          if (successHint) {
            globalNotification.success(
              successHint.indexOf(".") >= 0
                ? i18n.text(successHint)
                : successHint,
            );
          } else {
            globalNotification.success(i18n.text("common.copySuccess"));
          }
        }
        resolve(ok);
      });
    });
  };
  // 同步 react-intl 实例到 plugin SDK integration。
  // intl 实例会在 locale 切换或宿主动态 i18n 文案加载后发生变化，
  // 因此单独依赖 intl，确保插件始终能拿到最新的消息目录。
  useEffect(() => {
    setHostIntegration({ intl });
  }, [intl]);

  useEffect(() => {
    set(window, "$.confirm", confirm);
    set(window, "$.copy", _copy);
    set(window, "$.error", error);
    set(window, "$.success", success);
    set(window, "$.warn", warn);
    setHostIntegration({
      // 插件 sdk.ui.toast 接入宿主全局通知（此前未注入导致插件 toast 全部静默） - AgentCode
      toast: {
        success: (msg: string) => void success(msg),
        warn: (msg: string) => void warn(msg),
        error: (msg: string) => void error(msg),
        info: (msg: string) => void globalNotification.info(msg || ""),
      },
      confirm: (opts) =>
        confirm(opts.title, opts.content, opts.okText, opts.cancelText),
    });
  }, [i18n.locale]);
  return <>{children}</>;
};

export default InitFrame;
