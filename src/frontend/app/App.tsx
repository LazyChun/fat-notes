/*
 * @Author: lazychun
 * @Date: 2026-09-13 19:05:53
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-16 00:22:00
 */
import React, { useEffect, useMemo, useRef } from "react";
import axios from "axios";
import styles from "./App.less";
import { createRoot } from "react-dom/client";
import "../index.css";
import { Providers } from "./Providers";
import { ConfigProvider } from "antd";
import { IntlProvider } from "react-intl";
import {
  Header,
  Footer,
  Workbench,
  InitFrame,
  AddBlockSidebar,
  BigScreenStage,
} from "components";
import { useInit } from "hooks";
import cn from "../locales/zh_CN";
import en from "../locales/en_US";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { MsgContext } from "contexts";
import zh_CN from "antd/locale/zh_CN";
import en_US from "antd/locale/en_US";
import dayjs from "dayjs";
// 注册 dayjs 中文 locale：antd DatePicker/Calendar 的星期表头与月份名称
// 由 @rc-component/picker 通过 dayjs().locale("zh-cn") 按需生成，
// 未注册时 dayjs 会静默回退到默认英文（如 TimeSelector 日历模式显示英文
import "dayjs/locale/zh-cn";
import { get } from "lodash";
import { GlobalModals, AppLoading } from "./components";
import { fetchSystemDataConf } from "reducers/settings/systemDataSlice";
import { getServerBase } from "@/utils/serverInfo";

// 本机 UI 与 API 使用不同端口，统一允许 axios 携带 HttpOnly 鉴权 Cookie - By AICode
axios.defaults.withCredentials = true;

type LocaleMessages = typeof cn;

// 内置文案语言包映射 
const LANG_MAP: Record<string, LocaleMessages> = {
  ["zh_CN"]: cn,
  ["en_US"]: en,
};

const ANT_LANG = {
  ["zh_CN"]: zh_CN,
  ["en_US"]: en_US,
};

/**
 * 应用主体：国际化、主题、布局与消息通道 
 */
const _App = (props: { ready: boolean }) => {
  const { ready } = props;
  const { sendMsg, clientId } = useInit({ enabled: ready });
  const dispatch = useAppDispatch();
  const locale = useAppSelector((state) => state.settings.locale || "zh_CN");
  const {
    i18nTexts,
    didLoad: didLoadSystemData,
    loading: loadingSystemData,
  } = useAppSelector((state) => state.systemData);
  const layoutInited = useAppSelector((state) => state.frame.layoutInited);
  const bigScreenMode = useAppSelector(
    (state) => state.settings.bigScreenMode,
  );
  const antLocale = get(ANT_LANG, locale);
  const didTryFetchSystemDataRef = useRef(false);

  // 同步 dayjs 全局 locale：中文下一周从周一开始，否则回退默认英文（周日开始）。
  // parseShortcutValue 的 "/w"（本周）等 startOf('w') 依赖全局 locale，
  // 未设置时周日当天"本周"会被解析成"今天 0 点起"，与中文直觉不符 
  useEffect(() => {
    dayjs.locale(locale === "zh_CN" ? "zh-cn" : "en");
  }, [locale]);

  // 后端就绪后拉取系统数据，供国际化文案和 $ 变量提示使用
  useEffect(() => {
    if (!ready) return;
    if (didLoadSystemData) return;
    if (loadingSystemData) return;
    if (didTryFetchSystemDataRef.current) return;
    didTryFetchSystemDataRef.current = true;
    dispatch(fetchSystemDataConf());
  }, [ready, didLoadSystemData, dispatch, loadingSystemData]);

  // 合并内置语言包与系统动态文案 
  const messages = useMemo(() => {
    const localeMessages: Record<string, string> = {
      ...(LANG_MAP[locale] as Record<string, string>),
    };
    (i18nTexts || []).forEach((item) => {
      const prefix = String(item.prefix || "").trim();
      const id = String(item.id || "").trim();
      if (!prefix || !id) return;
      const key = `${prefix}.${id}`;
      const primaryText =
        locale === "en_US"
          ? String(item.text?.en_US || "")
          : String(item.text?.zh_CN || "");
      const fallbackText =
        locale === "en_US"
          ? String(item.text?.zh_CN || "")
          : String(item.text?.en_US || "");
      const text = (primaryText || fallbackText).trim();
      if (!text) return;
      localeMessages[key] = text;
    });
    return localeMessages;
  }, [i18nTexts, locale]);

  const antTheme = {
        components: {
          Dropdown: {
            motion: false,
            algorithm: true,
            borderRadius: 2,
          },
          Splitter: {
            splitBarDraggableSize: 0,
            splitBarSize: 4,
            controlItemBgHover: "rgb(243, 243, 243)",
            colorFill: "rgb(243, 243, 243)",
            controlItemBgActiveHover: "rgb(0,122,294)",
            controlItemBgActive: "rgb(0,122,294)",
          },
          Button: {
            borderRadius: 2,
            borderRadiusSM: 2,
            fontSizeSM: 12,
            borderRadiusLG: 2,
          },
          Input: {
            borderRadiusXS: 2,
            borderRadius: 2,
            borderRadiusSM: 2,
            controlOutline: "none",
          },
          Mentions: {
            borderRadius: 2,
            borderRadiusLG: 2,
            borderRadiusOuter: 2,
            borderRadiusXS: 2,
            borderRadiusSM: 2,
            controlOutline: "none",
          },
          InputNumber: {
            borderRadiusXS: 2,
            borderRadius: 2,
            borderRadiusSM: 2,
            controlOutline: "none",
          },
          DatePicker: {
            borderRadius: 2,
            borderRadiusSM: 2,
            borderRadiusOuter: 2,
            controlOutline: "none",
            borderRadiusLG: 2,
            borderRadiusXS: 2,
          },
          Select: {
            borderRadius: 2,
            borderRadiusLG: 2,
            borderRadiusSM: 2,
            optionSelectedBg: "#1677ff",
            optionSelectedColor: "white",
            controlOutline: "none",
          },
          Radio: {
            borderRadius: 2,
          },
          Form: {
            itemMarginBottom: 16,
          },
          Table: {
            borderRadius: 2,
            headerBorderRadius: 2,
          },
          Pagination: {
            borderRadius: 2,
            borderRadiusSM: 2,
            controlOutline: "none",
          },
          Modal: {
            borderRadiusLG: 2,
            titleFontSize: 12,
            titleLineHeight: 0,
            padding: 8,
            paddingContentHorizontalLG: 8,
            paddingContentVerticalLG: 16,
          },
          Space: {
            borderRadius: 2,
          },
          Slider: {
            handleActiveColor: "#1677ff",
            dotBorderColor: "#1677ff",
            handleActiveOutlineColor: "transparent",
            handleColor: "#1677ff",
            trackBg: "#1677ff",
            trackHoverBg: "#1677ff",
          },
          Menu: {
            borderRadius: 2,
            borderRadiusLG: 2,
            borderRadiusSM: 2,
            borderRadiusOuter: 2,
            borderRadiusXS: 2,
          },
          Popover: {
            borderRadius: 2,
            borderRadiusOuter: 2,
            borderRadiusLG: 2,
          },
          Checkbox: {
            borderRadius: 2,
            borderRadiusXS: 2,
            borderRadiusOuter: 2,
            borderRadiusLG: 2,
            borderRadiusSM: 2,
          },
          Cascader: {
            optionSelectedBg: "#1677ff",
            optionSelectedColor: "white",
            borderRadius: 2,
            menuPadding: 0,
            optionPadding: "2px 4px",
            borderRadiusSM: 0,
          },
        },
  };

  // 静态 message / modal / notification 渲染在独立节点上，
  // 通过 holderRender 套上同一套主题和语言，避免 antd 静态方法警告。
  ConfigProvider.config({
    holderRender: (children) => (
      <ConfigProvider
        locale={antLocale}
        theme={antTheme}
        wave={{ disabled: true }}
      >
        {children}
      </ConfigProvider>
    ),
  });

  return (
    <ConfigProvider
      locale={antLocale}
      wave={{ disabled: true }}
      theme={antTheme}
    >
      <IntlProvider locale={locale.replace("_", "-")} messages={messages}>
        <MsgContext.Provider value={{ onSendMsg: sendMsg, clientId }}>
          <InitFrame>
            <div className={styles.container}>
              {bigScreenMode === "off" ? (
                <>
                  <AddBlockSidebar />
                  <Header />
                  {layoutInited ? (
                    <>
                      <Workbench />
                      <Footer />
                    </>
                  ) : null}
                </>
              ) : (
                <BigScreenStage />
              )}
              <GlobalModals />
            </div>
          </InitFrame>
        </MsgContext.Provider>
      </IntlProvider>
    </ConfigProvider>
  );
};


const App = () => {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const checkServer = async () => {
      try {
        const response = await fetch(`${getServerBase()}/`);
        if (response.ok) {
          setReady(true);
        } else {
          setTimeout(checkServer, 200);
        }
      } catch (e) {
        setTimeout(checkServer, 200);
      }
    };
    checkServer();
  }, []);

  return (
    <Providers>
      <_App ready={ready} />
      {!ready ? (
        <div
          style={
            {
              position: "fixed",
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              zIndex: 999999,
              WebkitAppRegion: "drag",
            } as React.CSSProperties
          }
        >
          <AppLoading />
        </div>
      ) : null}
    </Providers>
  );
};

const rootElement = document.getElementById("root") as HTMLElement;
const root = createRoot(rootElement);
root.render(<App />);
