import React, { useCallback, useContext, useEffect, useState } from "react";
import classNames from "classnames";
import { Image as AntImage } from "antd";
import { ZoomInOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { BlockContext } from "contexts";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onSaveBoard, onUpdateBlock } from "reducers/board/boardSlice";
import { describePicSource, resolvePicSrc } from "@/utils/picCard";
import { BlockFrame } from "../";
import ImageDecorate from "./components/ImageDecorate";
import styles from "./Image.less";

interface ImageProps {
  item: Block.Item;
  inConfig?: boolean;
}

const fitOf = (fit?: BlockOptions.ImageFit): BlockOptions.ImageFit => {
  if (fit === "cover" || fit === "fill") {
    return fit;
  }
  return "contain";
};

const ImageCard = (props: ImageProps) => {
  const { item, inConfig } = props;
  const { readonly } = useContext(BlockContext);
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const pic = item.options?.pic;
  const src = resolvePicSrc(pic);
  const editSrc = resolvePicSrc(pic, true);
  const fit = fitOf(pic?.fit);
  const opacity = pic?.opacity ?? 1;
  const mode = pic?.mode === "decorate" ? "decorate" : "preview";
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setLoadFailed(false);
  }, [src]);
  const sourceLabel = describePicSource(pic);
  const canDecorate = mode === "decorate" && !readonly;

  const commitPic = useCallback(
    async (patch: Partial<BlockOptions.Image>) => {
      const nextPic: BlockOptions.Image = {
        mode: "preview",
        fit: "contain",
        opacity: 1,
        ...pic,
        ...patch,
      };
      if (inConfig) {
        dispatch(onUpdateEditBlock({ path: "options.pic", value: nextPic }));
        return;
      }
      const nextItem: Block.Item = {
        ...item,
        options: {
          ...item.options,
          pic: nextPic,
        },
      };
      dispatch(onUpdateBlock(nextItem));
      const saved = await dispatch(onSaveBoard({ id: item.boardId }));
      if (onSaveBoard.rejected.match(saved)) {
        throw new Error("save failed");
      }
    },
    [dispatch, inConfig, item, pic],
  );

  const openPreview = () => {
    if (!src) {
      return;
    }
    setPreviewOpen(true);
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={styles.container}>
        {!src ? (
          <div className={styles.empty}>
            <div className={styles.emptyTitle}>
              {i18n.text("block.pic.empty")}
            </div>
            <div className={styles.emptyHint}>
              {i18n.text("block.pic.empty.hint")}
            </div>
          </div>
        ) : canDecorate ? (
          <ImageDecorate
            src={src}
            editSrc={editSrc || src}
            fit={fit}
            opacity={opacity}
            sourceLabel={sourceLabel}
            onCommit={commitPic}
            onZoom={openPreview}
          />
        ) : (
          <div
            className={classNames(styles.stage, styles.clickable)}
            onClick={openPreview}
          >
            <img
              src={src}
              alt={sourceLabel || "image"}
              draggable={false}
              className={styles.image}
              style={{ objectFit: fit, opacity }}
              onLoad={() => setLoadFailed(false)}
              onError={() => setLoadFailed(true)}
            />
            <button
              type="button"
              className={styles.zoomBtn}
              title={i18n.text("block.pic.preview.zoom")}
              onClick={(event) => {
                event.stopPropagation();
                openPreview();
              }}
            >
              <ZoomInOutlined />
            </button>
            {loadFailed ? (
              <div className={styles.loadFailed}>
                {i18n.text("block.pic.loadFailed")}
              </div>
            ) : null}
          </div>
        )}
        {src ? (
          <AntImage
            src={src}
            alt={sourceLabel || "image"}
            className={styles.hiddenPreview}
            styles={{ root: { display: "none" } }}
            preview={{
              open: previewOpen,
              onOpenChange: setPreviewOpen,
            }}
          />
        ) : null}
      </div>
    </BlockFrame>
  );
};

export default ImageCard;
