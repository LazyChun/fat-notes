import React, { useContext, useEffect, useMemo, useRef } from "react";
import styles from "./Carousel.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { BlockContext } from "contexts";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { block } from "utils";
import { isEqual, last } from "lodash";
import { useSafeState } from "ahooks";

interface CarouselProps {
  item: Block.Item;
  inConfig?: boolean;
}

type DotPlacement = "top" | "bottom" | "start" | "end";

const DOT_PLACEMENTS: DotPlacement[] = ["top", "bottom", "start", "end"];

const toDotPlacement = (value?: string): DotPlacement => {
  if (value && DOT_PLACEMENTS.includes(value as DotPlacement)) {
    return value as DotPlacement;
  }
  return "bottom";
};

// 走马灯。页面本身按页签的方式铺开，才能接住拖进来的卡片
const Carousel = (props: CarouselProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { readonly } = useContext(BlockContext);
  const pausedRef = useRef(false);
  const currentRef = useRef(0);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const options = item.options?.carousel;
  const slides = options?.slides || [];
  const slideKey = slides.map((slide) => slide.id).join("|");
  const dotPlacement = toDotPlacement(options?.dotPlacement);
  // 编辑画布仍显示指示点，方便切到某一页再拖入卡片
  const boardEditing = !readonly && !inConfig;
  const showDots = boardEditing || options?.dots !== false;
  const draggingBlockId = useAppSelector((state) => {
    let draggingId = state.board.draggingBlockId || "";
    if (item.boardId && draggingId.startsWith(item.boardId)) {
      return last(draggingId.split("_")) || "";
    }
    return draggingId;
  }, isEqual);
  // 文件画布和配置预览都按开关播放；拖卡片时先停住，避免投放页被切走
  const playing =
    !!options?.autoplay && slides.length > 1 && !draggingBlockId;
  const canSwipe = !boardEditing && options?.draggable !== false;
  const infinite = options?.infinite !== false;
  const showArrows = !!options?.arrows && slides.length > 1;
  const fade = options?.effect === "fade";
  const speed = typeof options?.speed === "number" ? options.speed : 500;
  const selectedIndex = useMemo(() => {
    const index = slides.findIndex((slide) => slide.id === options?.selectedBox);
    return index >= 0 ? index : 0;
  }, [options?.selectedBox, slides]);
  const [current, setCurrent] = useSafeState(selectedIndex);
  currentRef.current = current;

  const boardBlocks = useAppSelector((state) => {
    return state.board.boards?.find((b) => b.id === item.boardId)?.blocks;
  }, isEqual);
  const draggingInside = useMemo(() => {
    if (!draggingBlockId || !boardBlocks) {
      return false;
    }
    return block.isChildBlock(boardBlocks, item, draggingBlockId);
  }, [boardBlocks, draggingBlockId, item]);

  useEffect(() => {
    setCurrent(selectedIndex);
  }, [selectedIndex, slideKey, setCurrent]);

  useEffect(() => {
    if (!playing) {
      return;
    }
    const intervalMs = Math.max(1, Number(options?.autoplaySpeed) || 3) * 1000;
    const timer = window.setInterval(() => {
      if (pausedRef.current && options?.pauseOnHover !== false) {
        return;
      }
      const count = slides.length;
      if (count < 2) {
        return;
      }
      const cur = currentRef.current;
      if (!infinite && cur >= count - 1) {
        return;
      }
      const next = infinite ? (cur + 1) % count : cur + 1;
      setCurrent(next);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    infinite,
    options?.autoplaySpeed,
    options?.pauseOnHover,
    playing,
    setCurrent,
    slides.length,
  ]);

  const handleUpdateBox = (slideId: string, newBox: BlockOptions.ItemsBox) => {
    const nextSlides = slides.map((page) => {
      if (page.id !== slideId) {
        const takenIds = newBox.blocks?.map((rel) => rel.id) || [];
        return {
          ...page,
          blocks: (page.blocks || []).filter((rel) => !takenIds.includes(rel.id)),
        };
      }
      return { ...page, ...newBox };
    });
    dispatch(
      onUpdateBlock({
        ...item,
        options: {
          ...item.options,
          carousel: {
            ...options,
            slides: nextSlides,
          },
        },
      }),
    );
  };

  const go = (step: number) => {
    const count = slides.length;
    if (count < 2) {
      return;
    }
    let next = current + step;
    if (infinite) {
      next = (next + count) % count;
    } else {
      next = Math.min(count - 1, Math.max(0, next));
    }
    if (next === current) {
      return;
    }
    setCurrent(next);
  };

  const dots = showDots ? (
    <div className={styles.dots}>
      {slides.map((slide, index) => {
        const name =
          slide.customName ||
          `${i18n.text("block.carousel.slideName")}${index + 1}`;
        return (
          <button
            key={slide.id}
            type="button"
            className={classNames(styles.dot, {
              [styles.dotActive]: index === current,
            })}
            aria-label={name}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setCurrent(index);
            }}
          />
        );
      })}
    </div>
  ) : null;
  const dotsFirst = dotPlacement === "top" || dotPlacement === "start";

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div
        className={classNames(styles.container, styles[dotPlacement], {
          [styles.fade]: fade,
          [styles.dragging]: draggingInside,
        })}
        style={{ ["--carousel-speed" as string]: `${speed}ms` }}
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
      >
        {dotsFirst ? dots : null}
        <div
          className={styles.stage}
          onPointerDown={(event) => {
            if (!canSwipe) {
              return;
            }
            const target = event.target as HTMLElement | null;
            if (target?.closest(".grid-stack-item")) {
              return;
            }
            swipeRef.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            const start = swipeRef.current;
            swipeRef.current = null;
            if (!start) {
              return;
            }
            const delta = event.clientX - start.x;
            if (Math.abs(delta) < 48) {
              return;
            }
            go(delta < 0 ? 1 : -1);
          }}
        >
          {slides.map((slide, index) => {
            return (
              <div
                key={slide.id}
                className={classNames(styles.slide, {
                  [styles.slideActive]: index === current,
                })}
              >
                <BlocksBox
                  cols={item.layout?.w || 24}
                  blockId={item.id}
                  boardId={item.boardId}
                  box={slide}
                  allowDrop={current === index}
                  onUpdateBox={(newBox) => handleUpdateBox(slide.id, newBox)}
                />
              </div>
            );
          })}
        </div>
        {dotsFirst ? null : dots}
        {showArrows ? (
          <>
            <button
              type="button"
              className={classNames(styles.nav, styles.prev)}
              aria-label={i18n.text("block.carousel.prev")}
              disabled={!infinite && current <= 0}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                go(-1);
              }}
            >
              <LeftOutlined />
            </button>
            <button
              type="button"
              className={classNames(styles.nav, styles.next)}
              aria-label={i18n.text("block.carousel.next")}
              disabled={!infinite && current >= slides.length - 1}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                go(1);
              }}
            >
              <RightOutlined />
            </button>
          </>
        ) : null}
      </div>
    </BlockFrame>
  );
};

export default Carousel;
