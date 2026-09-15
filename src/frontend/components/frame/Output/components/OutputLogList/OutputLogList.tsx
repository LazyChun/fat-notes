/*
 * OutputLogList — renders the entries of the active channel.
 *
 * Layout mirrors VSCode's OUTPUT view: each line has a timestamp prefix,
 * a `[level]` tag and the message body. The list auto-scrolls to the
 * bottom whenever new entries arrive and the user is already pinned to
 * the bottom (so browsing older logs isn't disturbed by new arrivals).
 *
 * A right-click context menu exposes three actions: "Add to AI chat"
 * (inserts the current selection as a ref chip into the chat input),
 * "Copy" (copies the selection to the clipboard), and "Clear Output"
 * (empties the active channel).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import classnames from "classnames";
import { message as antMessage } from "antd";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  onClearOutputChannel,
  OutputChannel,
  OutputLogEntry,
  OutputLogLevel,
} from "reducers/frame/outputSlice";
import {
  CHAT_INPUT_ADD_REF_EVENT,
  type ChatRef,
} from "@/components/frame/FatAgentChat/types";
import styles from "./OutputLogList.less";

interface OutputLogListProps {
  channel: OutputChannel | null;
  filter: string;
  minLevel: OutputLogLevel;
}

const LEVEL_WEIGHT: Record<OutputLogLevel, number> = {
  trace: 0,
  debug: 1,
  info: 2,
  warning: 3,
  error: 4,
};

const pad2 = (n: number): string => (n < 10 ? `0${n}` : String(n));
const pad3 = (n: number): string =>
  n < 10 ? `00${n}` : n < 100 ? `0${n}` : String(n);

const formatTimestamp = (ms: number): string => {
  const d = new Date(ms);
  return (
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` +
    `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.` +
    pad3(d.getMilliseconds())
  );
};

// Supports comma-separated include/exclude tokens like "foo,!bar".
// An entry is shown iff every include token is present AND no `!`-prefixed
// token is present.
const matchesFilter = (message: string, filter: string): boolean => {
  const trimmed = filter.trim();
  if (!trimmed) return true;
  const tokens = trimmed
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const lower = message.toLowerCase();
  for (const tok of tokens) {
    if (tok.startsWith("!")) {
      const excl = tok.slice(1).toLowerCase();
      if (excl && lower.includes(excl)) return false;
    } else if (!lower.includes(tok.toLowerCase())) {
      return false;
    }
  }
  return true;
};

// Extract positive (include) tokens from a filter string. These are the
// tokens whose occurrences should be highlighted in the message body.
const getHighlightTokens = (filter: string): string[] => {
  const trimmed = filter.trim();
  if (!trimmed) return [];
  return trimmed
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && !t.startsWith("!"));
};

const escapeRegExp = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Render the message with case-insensitive highlights for any of the given
// tokens. Returns the original string when there are no tokens.
const renderHighlightedMessage = (
  message: string,
  tokens: string[],
  highlightClass: string,
): React.ReactNode => {
  if (tokens.length === 0) return message;
  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join("|")})`, "gi");
  const parts = message.split(pattern);
  if (parts.length === 1) return message;
  const lowered = new Set(tokens.map((t) => t.toLowerCase()));
  return parts.map((part, idx) =>
    lowered.has(part.toLowerCase()) ? (
      <mark key={idx} className={highlightClass}>
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
};

const OutputLogList: React.FC<OutputLogListProps> = ({
  channel,
  filter,
  minLevel,
}) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinnedToBottomRef = useRef<boolean>(true);
  // Selection captured at right-mouse-down time, before the context menu
  // steals focus and drops the live DOM selection.
  const selectedTextRef = useRef<string>("");
  // 1-based line range within the visible entries list covered by the
  // current selection. null when the selection can't be mapped to lines
  // (e.g. empty selection).
  const selectedRangeRef = useRef<[number, number] | null>(null);
  const [hasSelection, setHasSelection] = useState<boolean>(false);

  const entries = channel?.entries || [];
  const minWeight = LEVEL_WEIGHT[minLevel];

  const visibleEntries = useMemo<OutputLogEntry[]>(() => {
    return entries.filter(
      (e) =>
        LEVEL_WEIGHT[e.level] >= minWeight && matchesFilter(e.message, filter),
    );
  }, [entries, filter, minWeight]);

  const highlightTokens = useMemo<string[]>(
    () => getHighlightTokens(filter),
    [filter],
  );

  // Track whether the user is pinned to the bottom so we only auto-scroll
  // when following live logs, not when they're browsing the history.
  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinnedToBottomRef.current = distanceFromBottom < 12;
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (pinnedToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleEntries.length]);

  // Walk up from a text/element node to find the enclosing log line's
  // 1-based index (stored via `data-log-index` on each `.line` div).
  const findLineIndex = (node: Node | null): number => {
    let cur: Node | null = node;
    while (cur) {
      if (cur.nodeType === 1) {
        const el = cur as HTMLElement;
        const raw = el.getAttribute?.("data-log-index");
        if (raw != null) {
          const n = Number(raw);
          if (!Number.isNaN(n)) return n;
        }
      }
      cur = cur.parentNode;
    }
    return -1;
  };

  // Capture the current selection just before the browser opens the
  // context menu. Using mousedown (button 2) runs earlier than the
  // contextmenu event and reliably preserves the selection text.
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 2) return;
    const sel = window.getSelection();
    const text = sel ? sel.toString() : "";
    selectedTextRef.current = text;
    let range: [number, number] | null = null;
    if (sel && sel.rangeCount > 0 && text) {
      const r = sel.getRangeAt(0);
      const startIdx = findLineIndex(r.startContainer);
      const endIdx = findLineIndex(r.endContainer);
      if (startIdx > 0 && endIdx > 0) {
        range = [Math.min(startIdx, endIdx), Math.max(startIdx, endIdx)];
      }
    }
    selectedRangeRef.current = range;
    setHasSelection(text.length > 0);
  };

  const handleAddToChat = () => {
    const text = selectedTextRef.current;
    if (!text) return;
    const channelLabel = channel?.name || channel?.id || "output";
    const outputWord = i18n.text("panel.output.title");
    const r = selectedRangeRef.current;
    const rangeText = r ? (r[0] === r[1] ? `${r[0]}` : `${r[0]}-${r[1]}`) : "";
    const label = rangeText
      ? `[${channelLabel}]${outputWord}${rangeText}`
      : `[${channelLabel}]${outputWord}`;
    const ref: ChatRef = {
      id: `outputLog:${channel?.id || "host"}:${Date.now()}`,
      type: "outputLog",
      label,
      content: text,
      lineRange: r ?? undefined,
    };
    window.dispatchEvent(
      new CustomEvent(CHAT_INPUT_ADD_REF_EVENT, { detail: ref }),
    );
  };

  const handleCopy = async () => {
    const text = selectedTextRef.current;
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      // fall through to legacy copy
    }
    // Legacy fallback for environments without async clipboard access.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "true");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      antMessage.error(`${i18n.text("common.copy")} failed`);
    }
    document.body.removeChild(ta);
  };

  const handleClear = () => {
    if (channel?.id) dispatch(onClearOutputChannel(channel.id));
  };

  const rightMenuItems = useMemo<UI.RightMenuItem[]>(
    () => [
      {
        id: "addToChat",
        title: i18n.text("chat.context.addToChat"),
        disabled: !hasSelection,
        onClick: handleAddToChat,
      },
      {
        id: "copy",
        title: i18n.text("common.copy"),
        disabled: !hasSelection,
        bottomLine: true,
        onClick: handleCopy,
      },
      {
        id: "clear",
        title: i18n.text("panel.output.clear"),
        disabled: !channel,
        onClick: handleClear,
      },
    ],
    // handlers capture fresh state each render via closures, so we only
    // need to re-build when the visible disabled flags change.
    [hasSelection, channel?.id, channel?.name, i18n],
  );

  if (!channel) {
    return (
      <div className={styles.empty}>
        <span>No output channel selected</span>
      </div>
    );
  }

  if (visibleEntries.length === 0) {
    return (
      <RightMenu items={rightMenuItems}>
        <div
          className={styles.scroller}
          ref={containerRef}
          onScroll={handleScroll}
          onMouseDown={handleMouseDown}
        >
          <div className={styles.empty}>
            <span>No output yet</span>
          </div>
        </div>
      </RightMenu>
    );
  }

  return (
    <RightMenu items={rightMenuItems}>
      <div
        className={styles.scroller}
        ref={containerRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
      >
        {visibleEntries.map((entry, index) => (
          <div
            key={entry.id}
            data-log-index={index + 1}
            className={classnames(styles.line, styles[`level_${entry.level}`])}
          >
            <span className={styles.time}>
              {formatTimestamp(entry.timestamp)}
            </span>
            <span className={styles.levelTag}>[{entry.level}]</span>
            <span className={styles.message}>
              {renderHighlightedMessage(
                entry.message,
                highlightTokens,
                styles.highlight,
              )}
            </span>
          </div>
        ))}
      </div>
    </RightMenu>
  );
};

export default OutputLogList;
