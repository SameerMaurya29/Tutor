"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Check, Copy } from "lucide-react";
import { MermaidDiagram } from "@/components/visualizer/MermaidDiagram";
import { normalizeMarkdownForDisplay } from "./markdown-utils";

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

function extractTextFromNode(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromNode(node.props.children);
  }
  return "";
}

function CodeBlock({
  language,
  rawText,
  children,
}: {
  language: string;
  rawText: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/75 px-3 py-1.5 text-[11.5px] text-[var(--text-muted)]">
        <span
          className="font-medium uppercase tracking-wide"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Copy code"
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--accent-primary)]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className="flora-scroll overflow-x-auto px-3.5 py-3 text-[12.5px] leading-relaxed text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        {children}
      </pre>
    </div>
  );
}

export function MarkdownRenderer({
  content,
  isStreaming = false,
}: MarkdownRendererProps) {
  const normalized = normalizeMarkdownForDisplay(content, isStreaming);

  return (
    <div className="flora-markdown space-y-2.5 text-[14.5px] leading-[1.65] text-[var(--text-primary)] break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [rehypeKatex, { strict: false, throwOnError: false }],
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
        components={{
          h1: ({ children }) => (
            <h2 className="font-heading pt-1 text-[17.5px] font-semibold leading-snug text-[var(--text-primary)]">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="font-heading pt-1 text-[16px] font-semibold leading-snug text-[var(--text-primary)]">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="font-heading pt-0.5 text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="leading-[1.65] text-[var(--text-primary)]">
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[var(--text-primary)]">
              {children}
            </strong>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-[var(--text-primary)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-[var(--text-primary)]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-[1.6]">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-[var(--accent-lavender)] bg-[var(--bg-selected)]/30 py-1.5 pl-3.5 pr-2 text-[14px] text-[var(--text-muted)] rounded-r-xl">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-[var(--border-soft)]" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--accent-primary)] underline decoration-[var(--accent-lavender)] underline-offset-2 hover:opacity-80"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="flora-scroll my-3 overflow-x-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)]">
              <table className="w-full min-w-[320px] border-collapse text-left text-[13px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/75">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-semibold text-[var(--text-primary)]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-t border-[var(--border-soft)]/70 px-3 py-2 text-[var(--text-primary)]">
              {children}
            </td>
          ),
          pre: ({ children }) => {
            const child = React.Children.toArray(children)[0];
            if (
              React.isValidElement<{
                className?: string;
                children?: React.ReactNode;
              }>(child)
            ) {
              const cls = child.props.className ?? "";
              const langMatch = cls.match(/language-([\w-]+)/);
              const language = langMatch ? langMatch[1].toLowerCase() : "";
              const rawText = extractTextFromNode(child.props.children).replace(
                /\n$/,
                ""
              );

              if (language === "mermaid") {
                return <MermaidDiagram chart={rawText} />;
              }

              return (
                <CodeBlock language={language} rawText={rawText}>
                  {children}
                </CodeBlock>
              );
            }

            const rawText = extractTextFromNode(children).replace(/\n$/, "");
            return (
              <CodeBlock language="" rawText={rawText}>
                {children}
              </CodeBlock>
            );
          },
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className?.includes("language-") || className?.includes("hljs"));
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className="rounded-md bg-[var(--bg-selected)]/65 px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]"
                style={{ fontFamily: "var(--font-mono)" }}
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
