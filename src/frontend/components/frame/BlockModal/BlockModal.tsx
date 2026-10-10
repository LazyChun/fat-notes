import React, { useCallback, useEffect, useMemo, useState } from "react";
import { shallowEqual } from "react-redux";
import { omit } from "lodash";
import {
  Button,
  Drawer,
  Modal,
  message,
  notification as antNotification,
} from "antd";
import type { DrawerProps, ModalProps } from "antd";
import { useI18n, useTime } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onClearBlockMessage,
  onClearBlockNotification,
  onHideBlockDrawer,
  onHideBlockModal,
  type BlockModalTimeSnapshot,
} from "reducers/blockModal/blockModalSlice";
import BlocksBox from "../../blocks/BlocksBox/BlocksBox";
import { onUpdateBlock } from "reducers/board/boardSlice";
import * as AntIcons from "@ant-design/icons";
import { Icon } from "components";
import { IconType } from "enums";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import { ActionExecContext, BlockContext, TimeContext } from "contexts";

const ICON_PREFIX = "[icon]";
const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

type DrawerRuntimeExtraProps = {
  resizable?: DrawerProps["resizable"];
  maxSize?: number;
};

const AntDrawer = Drawer as unknown as React.ComponentType<
  DrawerProps & DrawerRuntimeExtraProps
>;

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 18,
          height: 18,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{ __html: item.icon }}
      />
    );
  }
  if (item.iconType === "builtin") {
    const C = antIconMap[item.name];
    if (!C) return undefined;
    return <C style={{ fontSize: 16 }} />;
  }
  return undefined;
};

const renderIconByRaw = (icons: IconItem[] | undefined, raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return undefined;
  if (!v.startsWith(ICON_PREFIX)) return undefined;
  const iconName = v.slice(ICON_PREFIX.length).trim();
  if (!iconName) return undefined;
  const hitByName = (icons || []).find((it) => it.name === iconName);
  if (hitByName) return renderIconItem(hitByName);
  const hitById = (icons || []).find((it) => it.id === iconName);
  if (hitById) return renderIconItem(hitById);
  if (iconTypeValues.includes(iconName)) {
    return <Icon type={iconName as IconType} size={16} />;
  }
  return undefined;
};

interface BlockTimeProviderProps {
  time?: BlockModalTimeSnapshot;
  children: React.ReactNode;
}

// 全局弹层挂在画布 TimeContext 之外，没有时间时 useQuery 不发请求，卡片会一直 loading。
// 优先用打开时画布的时间快照；在弹层内改过时间或没有快照时，改用本地时间 - AgentCode
const BlockTimeProvider = ({ time, children }: BlockTimeProviderProps) => {
  const localTime = useTime({});
  const useSnapshot =
    !!time?.startTime && !!time?.endTime && !localTime.refreshTime;
  const value = useSnapshot
    ? { ...time, onUpdateTime: localTime.onUpdateTime }
    : localTime;
  return <TimeContext.Provider value={value}>{children}</TimeContext.Provider>;
};

const BlockModal = () => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const [messageApi, messageContextHolder] = message.useMessage();
  const [notificationApi, notificationContextHolder] =
    antNotification.useNotification();
  const {
    boards,
    modals,
    drawers,
    messages,
    notifications,
    icons,
    didLoadIcons,
    loadingIcons,
  } = useAppSelector((state) => {
    return {
      boards: state.board.boards,
      modals: state.blockModal.modals,
      drawers: state.blockModal.drawers,
      messages: state.blockModal.messages,
      notifications: state.blockModal.notifications,
      icons: state.componentConf.icons,
      didLoadIcons: state.componentConf.didLoadIcons,
      loadingIcons: state.componentConf.loadingIcons,
    };
  }, shallowEqual);

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  // 打开动画已结束的弹框。动画期间弹框带 transform 缩放，内部图表会量到缩小后的尺寸，
  // 所以弹框内容等动画结束后再渲染 - AgentCode
  const [openedModalIds, setOpenedModalIds] = useState<
    Record<string, boolean>
  >({});

  // 弹框关闭后清除标记，下次打开重新等待动画结束 - AgentCode
  useEffect(() => {
    setOpenedModalIds((prev) => {
      const closedIds = Object.keys(prev).filter((id) => !modals[id]?.open);
      return closedIds.length ? omit(prev, closedIds) : prev;
    });
  }, [modals]);

  const handleModalAfterOpenChange = useCallback(
    (id: string, open: boolean) => {
      if (!open) return;
      setOpenedModalIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    },
    [],
  );

  const handleCloseModal = useCallback(
    (id: string) => {
      dispatch(onHideBlockModal({ id }));
    },
    [dispatch],
  );

  const handleCloseDrawer = useCallback(
    (id: string) => {
      dispatch(onHideBlockDrawer({ id }));
    },
    [dispatch],
  );

  const handleUpdateBlockModalBox = useCallback(
    (item: Block.Item, box: BlockOptions.ItemsBox) => {
      const newItem: Block.Item = {
        ...item,
        options: {
          ...item?.options,
          modal: { ...item?.options?.modal, box },
        },
      };
      dispatch(onUpdateBlock(newItem));
    },
    [dispatch],
  );

  const handleUpdateBlockDrawerBox = useCallback(
    (item: Block.Item, box: BlockOptions.ItemsBox) => {
      const newItem: Block.Item = {
        ...item,
        options: {
          ...item?.options,
          drawer: { ...item?.options?.drawer, box },
        },
      };
      dispatch(onUpdateBlock(newItem));
    },
    [dispatch],
  );

  const handleUpdateBlockMessageBox = useCallback(
    (item: Block.Item, box: BlockOptions.ItemsBox) => {
      const newItem: Block.Item = {
        ...item,
        options: {
          ...item?.options,
          message: { ...item?.options?.message, contentItemsBox: box },
        },
      };
      dispatch(onUpdateBlock(newItem));
    },
    [dispatch],
  );

  const handleUpdateBlockNotificationBox = useCallback(
    (item: Block.Item, box: BlockOptions.ItemsBox) => {
      const newItem: Block.Item = {
        ...item,
        options: {
          ...item?.options,
          notification: {
            ...item?.options?.notification,
            descriptionItemsBox: box,
          },
        },
      };
      dispatch(onUpdateBlock(newItem));
    },
    [dispatch],
  );

  useEffect(() => {
    const entries = Object.entries(messages);
    if (entries.length === 0) return;

    entries.forEach(([instId, inst]) => {
      if (!inst) {
        dispatch(onClearBlockMessage({ id: instId }));
        return;
      }
      if (!inst.open) {
        messageApi.destroy(instId);
        dispatch(onClearBlockMessage({ id: instId }));
        return;
      }
      const config = inst.config;
      if (config.kind === "custom") {
        const extraProps =
          (config.props as Record<string, unknown> | undefined) || undefined;
        const args: Parameters<typeof messageApi.open>[0] = {
          ...(extraProps as unknown as Parameters<typeof messageApi.open>[0]),
        };
        (args as unknown as { key?: string }).key = instId;
        (args as unknown as { content?: React.ReactNode }).content =
          config.content ||
          (extraProps as unknown as { content?: React.ReactNode })?.content;
        (args as unknown as { onClose?: () => void }).onClose = () => {
          dispatch(onClearBlockMessage({ id: instId }));
        };
        messageApi.open(args);
        return;
      }

      const blockItem =
        config.blockItem ||
        boards
          .find((x) => x.id === config.boardId)
          ?.blocks.find((x) => x.id === config.blockId);
      if (!blockItem) {
        dispatch(onClearBlockMessage({ id: instId }));
        return;
      }

      const blocksOverride = config.blocksOverride;
      const boardPath = config.boardPath;
      const renderedBlockIds = config.renderedBlockIds;

      const msgConf = blockItem.options?.message;
      const type = msgConf?.type || "info";
      const contentType = msgConf?.contentType || "text";
      const contentText = String(msgConf?.content || "").trim();
      const contentItemsBox = msgConf?.contentItemsBox;
      const pauseOnHover = msgConf?.pauseOnHover !== false;

      const durationMs = msgConf?.duration;
      const durationSec = (() => {
        if (typeof durationMs !== "number") return undefined;
        if (durationMs <= 0) return 0;
        return durationMs / 1000;
      })();

      const contentNode: React.ReactNode = (() => {
        if (contentType === "itemsBox" && contentItemsBox) {
          const wrapId = `msg_box_${blockItem.id}_${instId}`;
          return (
            <BlockTimeProvider time={config.time}>
              <ActionExecContext.Provider
                value={{ boardPath, renderedBlockIds, blocksOverride }}
              >
                <div
                  id={wrapId}
                  style={{
                    minWidth: 240,
                    minHeight: 80,
                    maxWidth: 520,
                    position: "relative",
                  }}
                >
                  <BlockContext.Provider
                    value={{
                      inConfig: false,
                      wrapId,
                      rowHeight: 8,
                      boardId: blockItem.boardId,
                      draggableField: "noDrag",
                    }}
                  >
                    <BlocksBox
                      cols={24}
                      boardId={blockItem.boardId}
                      blockId={blockItem.id}
                      box={contentItemsBox}
                      readonly={true}
                      blocksOverride={blocksOverride}
                      onUpdateBox={(box) =>
                        handleUpdateBlockMessageBox(blockItem, box)
                      }
                    />
                  </BlockContext.Provider>
                </div>
              </ActionExecContext.Provider>
            </BlockTimeProvider>
          );
        }
        return contentText || i18n.text("block.name.message");
      })();

      const extraProps =
        (config.props as Record<string, unknown> | undefined) || undefined;

      const args: Parameters<typeof messageApi.open>[0] = {
        ...(extraProps as unknown as Parameters<typeof messageApi.open>[0]),
        type,
        content: contentNode,
        duration: durationSec,
        icon: renderIconByRaw(icons || undefined, msgConf?.icon),
      };
      (args as unknown as { key?: string }).key = instId;
      (args as unknown as { pauseOnHover?: boolean }).pauseOnHover =
        pauseOnHover;
      (args as unknown as { onClose?: () => void }).onClose = () => {
        dispatch(onClearBlockMessage({ id: instId }));
      };
      messageApi.open(args);
    });
  }, [
    boards,
    dispatch,
    handleUpdateBlockMessageBox,
    i18n,
    icons,
    messageApi,
    messages,
  ]);

  useEffect(() => {
    const entries = Object.entries(notifications);
    if (entries.length === 0) return;

    entries.forEach(([instId, inst]) => {
      if (!inst) {
        dispatch(onClearBlockNotification({ id: instId }));
        return;
      }
      if (!inst.open) {
        notificationApi.destroy(instId);
        dispatch(onClearBlockNotification({ id: instId }));
        return;
      }
      const config = inst.config;
      if (config.kind === "custom") {
        const extraProps =
          (config.props as Record<string, unknown> | undefined) || undefined;
        const args: Parameters<typeof notificationApi.open>[0] = {
          ...(extraProps as unknown as Parameters<
            typeof notificationApi.open
          >[0]),
        };
        (args as unknown as { key?: string }).key = instId;
        (args as unknown as { description?: React.ReactNode }).description =
          config.content ||
          (extraProps as unknown as { description?: React.ReactNode })
            ?.description;

        const openFn = (notificationApi as unknown as Record<string, unknown>)[
          "open"
        ];
        if (typeof openFn === "function") {
          (openFn as (a: Parameters<typeof notificationApi.open>[0]) => void)(
            args,
          );
        }
        return;
      }

      const blockItem =
        config.blockItem ||
        boards
          .find((x) => x.id === config.boardId)
          ?.blocks.find((x) => x.id === config.blockId);
      if (!blockItem) {
        dispatch(onClearBlockNotification({ id: instId }));
        return;
      }

      const blocksOverride = config.blocksOverride;
      const boardPath = config.boardPath;
      const renderedBlockIds = config.renderedBlockIds;

      const nConf = blockItem.options?.notification;
      const type = nConf?.type || "info";
      const titleText =
        String(nConf?.title || "").trim() ||
        i18n.text("block.name.notification");
      const descriptionType = nConf?.descriptionType || "text";
      const descriptionText = String(nConf?.description || "").trim();
      const placement = nConf?.placement || "topRight";
      const closable = nConf?.closable !== false;
      const showProgress = !!nConf?.showProgress;
      const pauseOnHover = nConf?.pauseOnHover !== false;

      const durationMs = nConf?.duration;
      const durationSec = (() => {
        if (durationMs === false) return 0;
        if (typeof durationMs === "number") {
          if (durationMs <= 0) return 0;
          return durationMs / 1000;
        }
        return undefined;
      })();

      const role =
        nConf?.role === "alert" || nConf?.role === "status"
          ? nConf.role
          : undefined;

      const descriptionNode: React.ReactNode = (() => {
        const descriptionItemsBox = nConf?.descriptionItemsBox;
        if (descriptionType === "itemsBox" && descriptionItemsBox) {
          const wrapId = `notification_box_${blockItem.id}_${instId}`;
          return (
            <BlockTimeProvider time={config.time}>
              <ActionExecContext.Provider
                value={{ boardPath, renderedBlockIds, blocksOverride }}
              >
                <div
                  id={wrapId}
                  style={{
                    minWidth: 280,
                    minHeight: 100,
                    maxWidth: 560,
                    position: "relative",
                  }}
                >
                  <BlockContext.Provider
                    value={{
                      inConfig: false,
                      wrapId,
                      rowHeight: 8,
                      boardId: blockItem.boardId,
                      draggableField: "noDrag",
                    }}
                  >
                    <BlocksBox
                      cols={24}
                      boardId={blockItem.boardId}
                      blockId={blockItem.id}
                      readonly={true}
                      box={descriptionItemsBox}
                      blocksOverride={blocksOverride}
                      onUpdateBox={(box) =>
                        handleUpdateBlockNotificationBox(blockItem, box)
                      }
                    />
                  </BlockContext.Provider>
                </div>
              </ActionExecContext.Provider>
            </BlockTimeProvider>
          );
        }
        return descriptionText || undefined;
      })();

      const extraProps =
        (config.props as Record<string, unknown> | undefined) || undefined;

      const args: Parameters<typeof notificationApi.open>[0] = {
        ...(extraProps as unknown as Parameters<
          typeof notificationApi.open
        >[0]),
        message: titleText,
        description: descriptionNode,
        placement: placement as Parameters<
          typeof notificationApi.open
        >[0]["placement"],
        duration: durationSec,
        closable,
        showProgress,
        pauseOnHover,
        icon: renderIconByRaw(icons || undefined, nConf?.icon),
        closeIcon: renderIconByRaw(icons || undefined, nConf?.closeIcon),
        role,
      };
      (args as unknown as { key?: string }).key = instId;
      (args as unknown as { onClose?: () => void }).onClose = () => {
        dispatch(onClearBlockNotification({ id: instId }));
      };

      const fn = (notificationApi as unknown as Record<string, unknown>)[type];
      if (typeof fn === "function") {
        (fn as (a: Parameters<typeof notificationApi.open>[0]) => void)(args);
      } else {
        notificationApi.open(args);
      }
    });
  }, [
    boards,
    dispatch,
    handleUpdateBlockNotificationBox,
    i18n,
    icons,
    notificationApi,
    notifications,
  ]);

  const modalNodes = useMemo(() => {
    return Object.entries(modals)
      .map(([id, inst]) => {
        if (!inst?.open) {
          return null;
        }
        const config = inst.config;
        if (config.kind === "custom") {
          const extraProps = config.props as Partial<ModalProps> | undefined;
          const onCancel: ModalProps["onCancel"] = (e) => {
            if (typeof extraProps?.onCancel === "function") {
              extraProps.onCancel(e);
            }
            handleCloseModal(id);
          };
          return (
            <Modal
              key={id}
              {...(extraProps || {})}
              open={inst.open}
              onCancel={onCancel}
            >
              {config.content}
            </Modal>
          );
        }

        const b = boards.find((x) => x.id === config.boardId);
        const blockItem =
          b?.blocks.find((x) => x.id === config.blockId) ||
          (
            config as {
              blockItem?: Block.Item;
            }
          ).blockItem;
        if (!blockItem) {
          return null;
        }

        const modalConf = blockItem.options?.modal;
        const footerConf = modalConf?.footer;
        const baseTitle =
          blockItem.title ||
          blockItem.defaultTitle ||
          i18n.text("block.name.modal") ||
          i18n.text("common.title");
        const titleText = String(modalConf?.title || "").trim() || baseTitle;
        const title: React.ReactNode = modalConf?.titleColor ? (
          <span style={{ color: modalConf.titleColor }}>{titleText}</span>
        ) : (
          titleText
        );
        const bodyHeight = modalConf?.height ?? "60vh";
        const width = modalConf?.width ?? 800;
        const closeIcon = renderIconByRaw(
          icons || undefined,
          modalConf?.closeIcon,
        );
        const maskClosable =
          modalConf?.mask === false ? false : modalConf?.maskClosable;

        const footer = (() => {
          if (!footerConf) {
            return null;
          }
          const showFooter = footerConf?.show !== false;
          if (!showFooter) {
            return null;
          }
          const showOkButton = footerConf?.showOkButton !== false;
          const showCancelButton = footerConf?.showCancelButton !== false;
          const okType = footerConf?.okType || "primary";
          const okButtonType = okType === "link" ? "link" : "primary";
          const okButtonDanger = okType === "danger";
          return [
            !showCancelButton ? null : (
              <Button key="cancel" onClick={() => handleCloseModal(id)}>
                {footerConf?.cancelButtonText || i18n.text("common.cancel")}
              </Button>
            ),
            !showOkButton ? null : (
              <Button
                key="ok"
                type={okButtonType}
                danger={okButtonDanger}
                onClick={() => handleCloseModal(id)}
              >
                {footerConf?.okButtonText || i18n.text("common.ok")}
              </Button>
            ),
          ].filter(Boolean) as React.ReactNode[];
        })();

        const extraProps =
          (config.props as Omit<ModalProps, "open" | "children">) || undefined;
        const blocksOverride = (config as { blocksOverride?: Block.Item[] })
          .blocksOverride;
        const boardPath = (config as { boardPath?: string }).boardPath;
        const renderedBlockIds = (config as { renderedBlockIds?: string[] })
          .renderedBlockIds;
        const modalWrapId = `modal_box_${blockItem.id}_${id}`;

        const onCancel: ModalProps["onCancel"] = (e) => {
          if (
            typeof (extraProps as Partial<ModalProps>)?.onCancel === "function"
          ) {
            (extraProps as Partial<ModalProps>).onCancel?.(e);
          }
          handleCloseModal(id);
        };

        const afterOpenChange: ModalProps["afterOpenChange"] = (open) => {
          (extraProps as Partial<ModalProps>)?.afterOpenChange?.(open);
          handleModalAfterOpenChange(id, open);
        };

        return (
          <Modal
            key={id}
            title={title}
            width={width}
            centered={modalConf?.centered}
            closable={modalConf?.closable}
            closeIcon={closeIcon}
            keyboard={modalConf?.keyboard}
            mask={modalConf?.mask}
            maskClosable={maskClosable}
            footer={footer}
            styles={{
              body: { height: bodyHeight, overflow: "auto" },
            }}
            destroyOnClose={false}
            {...(extraProps || {})}
            open={inst.open}
            onCancel={onCancel}
            afterOpenChange={afterOpenChange}
          >
            <div
              id={modalWrapId}
              style={{ height: "100%", position: "relative" }}
            >
              {openedModalIds[id] ? (
                <BlockTimeProvider time={config.time}>
                  <ActionExecContext.Provider
                    value={{ boardPath, renderedBlockIds, blocksOverride }}
                  >
                    <BlockContext.Provider
                      value={{
                        inConfig: false,
                        wrapId: modalWrapId,
                        rowHeight: 8,
                        boardId: blockItem.boardId,
                        draggableField: "noDrag",
                        readonly: true,
                      }}
                    >
                      <BlocksBox
                        cols={blockItem.layout?.w || 24}
                        boardId={blockItem.boardId}
                        blockId={blockItem.id}
                        readonly={true}
                        box={modalConf?.box}
                        blocksOverride={blocksOverride}
                        onUpdateBox={(box) =>
                          handleUpdateBlockModalBox(blockItem, box)
                        }
                      />
                    </BlockContext.Provider>
                  </ActionExecContext.Provider>
                </BlockTimeProvider>
              ) : null}
            </div>
          </Modal>
        );
      })
      .filter((x) => x);
  }, [
    modals,
    boards,
    i18n,
    openedModalIds,
    handleCloseModal,
    handleModalAfterOpenChange,
    handleUpdateBlockModalBox,
  ]);

  const drawerNodes = useMemo(() => {
    return Object.entries(drawers)
      .map(([id, inst]) => {
        if (!inst?.open) {
          return null;
        }
        const config = inst.config;
        if (config.kind === "custom") {
          const extraProps = config.props as Partial<DrawerProps> | undefined;
          const onClose: DrawerProps["onClose"] = (e) => {
            if (typeof extraProps?.onClose === "function") {
              extraProps.onClose(e);
            }
            handleCloseDrawer(id);
          };
          return (
            <AntDrawer
              key={id}
              {...(extraProps || {})}
              open={inst.open}
              onClose={onClose}
            >
              {config.content}
            </AntDrawer>
          );
        }

        const blockItem =
          config.blockItem ||
          boards
            .find((x) => x.id === config.boardId)
            ?.blocks.find((x) => x.id === config.blockId);
        if (!blockItem) {
          return null;
        }

        const blocksOverride = config.blocksOverride;
        const boardPath = config.boardPath;
        const renderedBlockIds = config.renderedBlockIds;

        const extraProps =
          (config.props as Omit<DrawerProps, "open" | "children">) || undefined;

        const onClose: DrawerProps["onClose"] = (e) => {
          if (
            typeof (extraProps as Partial<DrawerProps>)?.onClose === "function"
          ) {
            (extraProps as Partial<DrawerProps>).onClose?.(e);
          }
          handleCloseDrawer(id);
        };

        const drawerConf = blockItem.options?.drawer;
        const footerConf = drawerConf?.footer;
        const baseTitle =
          blockItem.title ||
          blockItem.defaultTitle ||
          i18n.text("block.name.drawer") ||
          i18n.text("common.title");
        const titleText = String(drawerConf?.title || "").trim() || baseTitle;
        const title: React.ReactNode = drawerConf?.titleColor ? (
          <span style={{ color: drawerConf.titleColor }}>{titleText}</span>
        ) : (
          titleText
        );
        const closeIcon = renderIconByRaw(
          icons || undefined,
          drawerConf?.closeIcon,
        );
        const maskClosable =
          drawerConf?.mask === false ? false : drawerConf?.maskClosable;

        const confSize = drawerConf?.size;

        const footer = (() => {
          if (!footerConf) {
            return null;
          }
          const showFooter = footerConf?.show !== false;
          if (!showFooter) {
            return null;
          }
          const showOkButton = footerConf?.showOkButton !== false;
          const showCancelButton = footerConf?.showCancelButton !== false;
          const okType = footerConf?.okType || "primary";
          const okButtonType = okType === "link" ? "link" : "primary";
          const okButtonDanger = okType === "danger";
          return [
            !showCancelButton ? null : (
              <Button key="cancel" onClick={() => handleCloseDrawer(id)}>
                {footerConf?.cancelButtonText || i18n.text("common.cancel")}
              </Button>
            ),
            !showOkButton ? null : (
              <Button
                key="ok"
                type={okButtonType}
                danger={okButtonDanger}
                onClick={() => handleCloseDrawer(id)}
              >
                {footerConf?.okButtonText || i18n.text("common.ok")}
              </Button>
            ),
          ].filter(Boolean) as React.ReactNode[];
        })();

        return (
          <AntDrawer
            key={id}
            title={title}
            destroyOnClose={false}
            closeIcon={closeIcon}
            keyboard={drawerConf?.keyboard}
            mask={drawerConf?.mask}
            maskClosable={maskClosable}
            placement={drawerConf?.placement}
            size={confSize}
            resizable={drawerConf?.resizable}
            maxSize={drawerConf?.maxSize}
            push={
              typeof drawerConf?.pushDistance === "number"
                ? { distance: drawerConf.pushDistance }
                : undefined
            }
            footer={footer}
            {...(extraProps || {})}
            open={inst.open}
            onClose={onClose}
          >
            <div style={{ height: "100%" }}>
              <BlockTimeProvider time={config.time}>
                <ActionExecContext.Provider
                  value={{ boardPath, renderedBlockIds, blocksOverride }}
                >
                  <BlocksBox
                    cols={blockItem.layout?.w || 24}
                    boardId={blockItem.boardId}
                    blockId={blockItem.id}
                    box={drawerConf?.box}
                    readonly={true}
                    blocksOverride={blocksOverride}
                    onUpdateBox={(box) =>
                      handleUpdateBlockDrawerBox(blockItem, box)
                    }
                  />
                </ActionExecContext.Provider>
              </BlockTimeProvider>
            </div>
          </AntDrawer>
        );
      })
      .filter((x) => x);
  }, [
    drawers,
    boards,
    icons,
    i18n,
    handleCloseDrawer,
    handleUpdateBlockDrawerBox,
  ]);

  return (
    <>
      {messageContextHolder}
      {notificationContextHolder}
      {modalNodes}
      {drawerNodes}
    </>
  );
};

export default BlockModal;
