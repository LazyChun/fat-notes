import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/atom-one-dark.css";
import styles from "./MarkdownRenderer.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface MarkdownRendererProps {
  content: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const i18n = useI18n();

  const handleCopy = async (text: string) => {
    try {
      await $.copy(text, "markdown.copied");
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const extractText = (node: any): string => {
    if (typeof node === "string") {
      return node;
    }
    if (Array.isArray(node)) {
      return node.map(extractText).join("");
    }
    if (node && typeof node === "object" && node.props && node.props.children) {
      return extractText(node.props.children);
    }
    return "";
  };

  const components = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "");
      const codeText = extractText(children).replace(/\n$/, "");
      if (!inline && match) {
        return (
          <pre className={styles.codeBlock}>
            <div className={styles.copyButton}>
              <Tip type={"tooltip"} title={i18n.text("markdown.copy")}>
                <Icon
                  type={IconType.COPY}
                  color="#999"
                  button
                  size={16}
                  hoverBgColor="rgba(255, 255, 255, 0.15)"
                  onClick={() => handleCopy(codeText)}
                />
              </Tip>
            </div>
            <code className={className} {...props}>
              {children}
            </code>
          </pre>
        );
      }
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    },
  };

  return (
    <div className={`${styles.markdownContainer} ${styles.markdown}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;
