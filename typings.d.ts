declare module "*.less" {
  const content: { [className: string]: string };
  export default content;
}
declare module "*.css";
declare module "*.svg";
declare module "*.png";
declare module "*.jpg";
declare module "*.jpeg";
declare module "*.gif";
declare module "*.bmp";
declare module "*.tiff";

// Ambient module declaration for a third-party package
declare module "echarts-wordcloud";

// Bespoke plugin loader — runtime package shipped separately.
declare module "@module-federation/runtime" {
  export interface RemoteInfo {
    name: string;
    entry: string;
    alias?: string;
    shareScope?: string;
  }
  export interface InitOptions {
    name: string;
    remotes: RemoteInfo[];
    shared?: unknown;
    plugins?: unknown[];
  }
  export function init(options: InitOptions): void;
  export function registerRemotes(
    remotes: RemoteInfo[],
    options?: { force?: boolean },
  ): void;
  export function loadRemote<T = unknown>(id: string): Promise<T>;
}

// 全局简写类型（协议文件中使用）
type ReactNode = React.ReactNode;
type Key = React.Key;

interface Window {
  $: FatGlobalApi | null;
  i18n: I18nFn;
  // Actual backend port (injected into index.html by Python at startup; switches automatically if the port is taken)
  __FAT_SERVER_PORT__?: number;
  // Current pywebview window uid (injected after window load; used by window control APIs)
  __FAT_WINDOW_UID__?: string;
}

/**
 * Global API set injected onto window.$ by the host.
 * Mounted by useInit / InitFrame at startup for business modules to call directly.
 */
interface FatGlobalApi {
  /** Send a GET request */
  get: <T>(url: string, params?: { [key: string]: string }) => Promise<Resp<T>>;

  /** Build a key from arbitrary dependency values (for hook dependency comparison) */
  toKey: (...dependencies: unknown[]) => string;

  /** Send a POST request */
  post: <T>(url: string, params?: object | FormData) => Promise<Resp<T>>;

  /** Send a PUT request */
  put: <T>(url: string, params?: object) => Promise<Resp<T>>;

  /** Send a DELETE request */
  delete: <T>(url: string, params?: object) => Promise<Resp<T>>;

  /** Send a streaming POST request and return an iterable reader */
  postStream: (
    url: string,
    params?: object | FormData,
  ) => {
    next: () => Promise<{ done: boolean; value: string }>;
    cancel: () => void;
  };

  /** Write to the clipboard, optionally with a success hint */
  copy: (info?: string, successMsg?: string) => Promise<void>;

  /** Show a confirm dialog; resolves to whether the user confirmed */
  confirm: (
    title: ReactNode,
    info: ReactNode,
    buttons?: {
      okText?: string;
      cancelText?: string;
    },
  ) => Promise<boolean>;
  /** Success notification */
  success: (info: string) => void;
  /** Error notification */
  error: (info: string) => void;
  /** Warning notification */
  warn: (info: string) => void;
  /** Navigate in a new tab */
  push: (url: string) => void;

  /** Open a new window */
  open: (url: string) => void;
}

/** Unified backend response shape */
interface Resp<T> {
  code: number;
  message: string;
  data: T;
  isOk: boolean;
}

/** Return type of the i18n helper */
interface I18nFn {
  text: (id?: string, values?: Record<string, string | number>) => string;
  /** Read a locale-suffixed property from an object, e.g. field(menu, "name") → nameCn / nameEn */
  field: (record: object | undefined, fieldName: string) => string;
  locale: string;
}

declare let $: FatGlobalApi;
