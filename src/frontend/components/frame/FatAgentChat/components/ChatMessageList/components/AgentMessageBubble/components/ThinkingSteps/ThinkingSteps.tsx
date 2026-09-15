import React, { useEffect, useMemo, useRef } from "react";
import { useSafeState } from "ahooks";
import { useI18n } from "hooks";
import styles from "./ThinkingSteps.less";
import { Icon } from "components";
import { IconType } from "enums";
import { Space } from "antd";
import {
  TermianlPanel,
  isTerminalToolName,
  parseTerminalResultContent,
} from "./components";

interface ThinkingStepsProps {
  steps: Agent.ThinkingStep[];
  // 是否正在流式生成中，流式期间默认展开思考步骤，结束后自动折叠
  isStreaming?: boolean;
}

const ThinkingSteps: React.FC<ThinkingStepsProps> = ({
  steps,
  isStreaming = false,
}) => {
  const i18n = useI18n();
  const [showThinking, setShowThinking] = useSafeState<boolean>(isStreaming);
  // 记录上一次的流式状态，仅在流式状态切换时自动调整展开/折叠，避免覆盖用户的手动操作
  const prevStreamingRef = useRef<boolean>(isStreaming);

  useEffect(() => {
    if (prevStreamingRef.current !== isStreaming) {
      prevStreamingRef.current = isStreaming;
      setShowThinking(isStreaming);
    }
  }, [isStreaming, setShowThinking]);

  // Collect toolCallIds whose tool is the built-in terminal tool, so that when
  // the matching tool_result step is rendered later we can pick the terminal UI.
  const terminalCallIds = useMemo(() => {
    const set = new Set<string>();
    for (const step of steps) {
      if (step.type !== "tool_call" || !step.toolCalls) continue;
      for (const call of step.toolCalls) {
        const name =
          (call && call.function && call.function.name) ||
          (call && call.name) ||
          "";
        if (isTerminalToolName(name)) {
          const id = (call && (call.id || call.toolCallId)) || "";
          if (id) set.add(String(id));
        }
      }
    }
    return set;
  }, [steps]);

  const parseArgs = (raw: unknown): Record<string, unknown> => {
    if (!raw) return {};
    if (typeof raw === "object") return raw as Record<string, unknown>;
    if (typeof raw === "string") {
      try {
        const v = JSON.parse(raw);
        return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
      } catch {
        return {};
      }
    }
    return {};
  };

  const renderThinkingStep = (step: Agent.ThinkingStep, index: number) => {
    return (
      <div key={index} className={styles.thinkingStep}>
        <div className={styles.stepHeader}>
          <span className={`${styles.stepType} ${styles[step.type]}`}>
            {step.type === "thinking"
              ? i18n.text("chat.thinkingStep.thinking")
              : step.type === "tool_call"
                ? i18n.text("chat.thinkingStep.toolCall")
                : i18n.text("chat.thinkingStep.toolResult")}
          </span>
          {step.iteration && (
            <span className={styles.stepIteration}>
              {i18n.text("chat.thinkingStep.iteration", { n: step.iteration })}
            </span>
          )}
        </div>
        {step.type === "thinking" && step.content && (
          <div className={styles.stepContent}>{step.content}</div>
        )}
        {step.type === "tool_call" && step.toolCalls && (
          <div className={styles.toolCalls}>
            {step.toolCalls.map((call, callIndex) => {
              const name =
                call.function?.name ||
                call.name ||
                i18n.text("chat.thinkingStep.unknownTool");
              const rawArgs =
                call.function?.arguments || call.arguments || call.args || {};
              if (isTerminalToolName(name)) {
                const args = parseArgs(rawArgs);
                // The backend tool schema exposes Chinese parameter names
                // (命令 / 工作目录 / 超时秒数) so LLMs may call us with
                // those keys. Accept both English ids and Chinese names.
                const commandVal =
                  (args.command as string) || (args["命令"] as string) || "";
                const cwdVal =
                  (args.cwd as string) || (args["工作目录"] as string) || "";
                const timeoutRaw = args.timeout ?? args["超时秒数"];
                const timeoutVal =
                  typeof timeoutRaw === "number"
                    ? timeoutRaw
                    : typeof timeoutRaw === "string" && timeoutRaw.trim()
                      ? Number(timeoutRaw)
                      : undefined;
                return (
                  <TermianlPanel
                    key={callIndex}
                    command={String(commandVal)}
                    cwd={String(cwdVal)}
                    timeout={
                      typeof timeoutVal === "number" && !isNaN(timeoutVal)
                        ? timeoutVal
                        : undefined
                    }
                  />
                );
              }
              return (
                <div key={callIndex} className={styles.toolCallItem}>
                  <div className={styles.toolName}>{name}</div>
                  <div className={styles.toolArgs}>
                    {JSON.stringify(rawArgs, null, 2)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {step.type === "tool_result" && step.toolResults && (
          <div className={styles.toolResults}>
            {step.toolResults.map((result, resultIndex) => {
              const callId = result.toolCallId ? String(result.toolCallId) : "";
              const isTerminal = callId && terminalCallIds.has(callId);
              const parsed = isTerminal
                ? parseTerminalResultContent(result.content)
                : null;
              if (isTerminal && parsed) {
                return (
                  <TermianlPanel
                    key={resultIndex}
                    result={parsed}
                    raw={
                      typeof result.content === "string"
                        ? result.content
                        : undefined
                    }
                  />
                );
              }
              return (
                <div key={resultIndex} className={styles.toolResultItem}>
                  <div className={styles.toolName}>
                    {callId
                      ? `${i18n.text("chat.thinkingStep.tool")}: ${callId}`
                      : i18n.text("chat.thinkingStep.result")}
                  </div>
                  <div className={styles.toolOutput}>
                    {typeof result.content === "string"
                      ? result.content
                      : JSON.stringify(result, null, 2)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles.thinkingContainer}>
      <div
        className={styles.thinkingToggle}
        onClick={() => setShowThinking(!showThinking)}
      >
        <span>
          <Space size={4}>
            {showThinking ? (
              <Icon
                type={IconType.CHEVRON_DOWN}
                hoverBgColor="rgba(102, 126, 234, 0.15)"
                size={14}
                onClick={() => setShowThinking(false)}
                button
              />
            ) : (
              <Icon
                type={IconType.CHEVRON_RIGHT}
                hoverBgColor="rgba(102, 126, 234, 0.15)"
                size={14}
                onClick={() => setShowThinking(true)}
                button
              />
            )}
            {i18n.text("chat.thinkingStep.title")} ({steps.length}{" "}
            {i18n.text("chat.thinkingStep.steps")})
          </Space>
        </span>
      </div>
      {showThinking && (
        <div className={styles.thinkingSteps}>
          {steps.map(renderThinkingStep)}
        </div>
      )}
    </div>
  );
};

export default ThinkingSteps;
