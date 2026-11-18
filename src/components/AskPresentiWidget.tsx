import React, { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Copy, Check, Loader2, FileText, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import {
  askPresentiAI,
  generateExecutiveBriefing,
  type AskPresentiMessage,
  type PresentiAIContext,
} from "../services/geminiService";
import {
  subscribeToAIChatHistory,
  saveAIChatHistory,
  clearAIChatHistory,
} from "../services/aiChatHistoryService";
import styles from "./AskPresentiWidget.module.css";

interface AskPresentiWidgetProps {
  context: PresentiAIContext;
  organizationId?: string;
  userId?: string;
  isOpenExternal?: boolean;
  onOpenExternalChange?: (open: boolean) => void;
  autoBriefingSignal?: number;
}

const QUICK_QUESTIONS = [
  "Who is late today?",
  "Department breakdown",
  "Wi-Fi vs GPS verification split",
];

function renderInlineMarkdown(line: string): React.ReactNode {
  const normalized = line.replace(/^(\s*)[*-]\s+/, "$1• ");
  const parts = normalized.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <strong key={i}>{part.slice(1, -1)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          style={{
            fontFamily: "Geist Mono, ui-monospace, monospace",
            backgroundColor: "#f2f1ee",
            padding: "1px 4px",
            borderRadius: "4px",
            fontSize: "12px",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function renderFormattedAIText(raw: string): React.ReactNode {
  const lines = raw.split(/\r?\n/);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} style={{ height: "4px" }} />;
        }
        if (/^[-*_]{3,}$/.test(trimmed)) {
          return (
            <hr
              key={idx}
              style={{ border: "none", borderTop: "1px solid #e5e7eb", margin: "6px 0" }}
            />
          );
        }
        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          return (
            <div
              key={idx}
              style={{
                fontSize: "14px",
                fontWeight: 800,
                color: "#142748",
                marginTop: idx === 0 ? "0px" : "6px",
                marginBottom: "2px",
              }}
            >
              {renderInlineMarkdown(headingMatch[1])}
            </div>
          );
        }
        return <div key={idx}>{renderInlineMarkdown(line)}</div>;
      })}
    </div>
  );
}

export const AskPresentiWidget: React.FC<AskPresentiWidgetProps> = ({
  context,
  organizationId,
  userId,
  isOpenExternal,
  onOpenExternalChange,
  autoBriefingSignal = 0,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalOpen;

  const setIsOpen = (val: boolean) => {
    if (onOpenExternalChange) {
      onOpenExternalChange(val);
    } else {
      setInternalOpen(val);
    }
  };

  const [messages, setMessages] = useState<AskPresentiMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Real-time cross-device chat history sync
  useEffect(() => {
    if (!organizationId) return;
    const unsubscribe = subscribeToAIChatHistory(organizationId, userId, (synced) => {
      setMessages(synced);
    });
    return () => unsubscribe();
  }, [organizationId, userId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, isOpen]);

  const handleClearChat = () => {
    if (messages.length === 0 || isLoading) return;
    setMessages([]);
    toast.success("Chat history cleared across devices.");
    clearAIChatHistory(organizationId, userId).catch(() => {});
  };

  const handleGenerateBriefing = async () => {
    if (isLoading) return;
    setIsOpen(true);

    const userMsg: AskPresentiMessage = {
      role: "user",
      content: "Generate today's AI Executive Briefing.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const withUser = [...messages, userMsg];
    setMessages(withUser);
    saveAIChatHistory(organizationId, userId, withUser);
    setIsLoading(true);

    try {
      const briefing = await generateExecutiveBriefing(context);
      const withReply: AskPresentiMessage[] = [
        ...withUser,
        {
          role: "assistant",
          content: briefing,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      setMessages(withReply);
      saveAIChatHistory(organizationId, userId, withReply);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to reach Presenti AI.";
      toast.error(msg);
      const withErr: AskPresentiMessage[] = [
        ...withUser,
        {
          role: "assistant",
          content: `Error: ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      setMessages(withErr);
      saveAIChatHistory(organizationId, userId, withErr);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (autoBriefingSignal > 0) {
      handleGenerateBriefing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBriefingSignal]);

  const handleSend = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? input).trim();
    if (!q || isLoading) return;

    if (!overrideQuestion) setInput("");

    const userMsg: AskPresentiMessage = {
      role: "user",
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const withUser = [...messages, userMsg];
    setMessages(withUser);
    saveAIChatHistory(organizationId, userId, withUser);
    setIsLoading(true);

    try {
      const reply = await askPresentiAI(q, context, messages);
      const withReply: AskPresentiMessage[] = [
        ...withUser,
        {
          role: "assistant",
          content: reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      setMessages(withReply);
      saveAIChatHistory(organizationId, userId, withReply);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to reach Presenti AI.";
      toast.error(msg);
      const withErr: AskPresentiMessage[] = [
        ...withUser,
        {
          role: "assistant",
          content: `Error: ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      setMessages(withErr);
      saveAIChatHistory(organizationId, userId, withErr);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      toast.success("Copied to clipboard for WhatsApp / Email!");
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      toast.error("Could not copy text.");
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        className={styles.aiFab}
        onClick={() => setIsOpen(true)}
        aria-label="Open Ask Presenti AI"
      >
        <span className={styles.aiFabPulse} />
        <Sparkles size={16} />
        <span>Ask Presenti AI</span>
      </button>
    );
  }

  return (
    <div className={styles.chatDrawer} role="dialog" aria-label="Ask Presenti AI Assistant">
      <div className={styles.drawerHeader}>
        <div className={styles.drawerTitleGroup}>
          <div className={styles.drawerBadge}>
            <Sparkles size={16} />
          </div>
          <div>
            <h3 className={styles.drawerTitle}>Ask Presenti AI</h3>
            <div className={styles.drawerSubtitle}>Presenti Intelligence</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {messages.length > 0 && (
            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleClearChat}
              disabled={isLoading}
              aria-label="Clear chat history"
              title="Clear chat history"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => setIsOpen(false)}
            aria-label="Close Ask Presenti AI"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className={styles.quickChipsRow}>
        <button
          type="button"
          className={styles.quickChip}
          onClick={handleGenerateBriefing}
          disabled={isLoading}
        >
          <FileText size={12} />
          <span>Executive Briefing</span>
        </button>
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className={styles.quickChip}
            onClick={() => handleSend(q)}
            disabled={isLoading}
          >
            {q}
          </button>
        ))}
      </div>

      <div className={styles.messagesArea}>
        {messages.filter((m) => m.content && m.content.trim().length > 0).length === 0 ? (
          <div className={styles.emptyPromptCard}>
            <h4 className={styles.emptyPromptTitle}>Workforce Intelligence Ready</h4>
            <p className={styles.emptyPromptText}>
              Ask about today&apos;s punctuality, late arrivals, department turnout, or tap{" "}
              <strong>Executive Briefing</strong> for a WhatsApp-ready leadership summary.
            </p>
          </div>
        ) : (
          messages
            .filter((m) => m.content && m.content.trim().length > 0)
            .map((msg, idx) =>
            msg.role === "user" ? (
              <div key={idx} className={styles.messageBubbleUser}>
                {msg.content}
              </div>
            ) : (
              <div key={idx} className={styles.messageBubbleAssistant}>
                <div>{renderFormattedAIText(msg.content)}</div>
                <div className={styles.assistantMetaRow}>
                  <span className={styles.assistantTime}>PRESENTI AI • {msg.timestamp}</span>
                  <button
                    type="button"
                    className={styles.copyBtn}
                    onClick={() => handleCopy(msg.content, idx)}
                  >
                    {copiedIndex === idx ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedIndex === idx ? "COPIED" : "COPY"}</span>
                  </button>
                </div>
              </div>
            )
          )
        )}

        {isLoading && (
          <div className={styles.thinkingBubble}>
            <Loader2 size={14} className="animate-spin" />
            <span>Analyzing live attendance telemetry...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        className={styles.inputBar}
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <input
          type="text"
          className={styles.textInput}
          placeholder="Ask about late arrivals, departments, trends..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLoading}
        />
        <button
          type="submit"
          className={styles.sendBtn}
          disabled={!input.trim() || isLoading}
          aria-label="Send question"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};
