import { Fragment, useState, useEffect, useRef, type ReactNode } from "react";
import { MessageCircle, X, Send, Bot, User, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { usePublicRealtimeMessaging } from "@/hooks/useRealtimeMessaging";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";
import { CHAT_LAUNCH_EVENT, type ChatLaunchDetail, type PublicIntent } from "@/lib/chatBridge";

const LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/logo-holy-water_33fb85c9.png";

function getSessionId(): string {
  const key = "hw_session_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = `hw_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

function createMessageId(sessionId: string) {
  return `hw_msg_${sessionId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

type QuickReply = {
  id: string;
  title: string;
};

interface Message {
  role: "user" | "assistant";
  content: string;
  id: string;
  quickReplies?: QuickReply[] | null;
}

function inferIntent(text: string): PublicIntent {
  const normalized = text.toLowerCase();

  if (/(reserva|reservar|mesa|mesas|reservation|book|table|tables|booking)/i.test(normalized)) return "reservation";
  if (/(hor[aá]rio|funcion|abre|fecha|hours|opening|open|close|schedule)/i.test(normalized)) return "hours";
  if (/(onde fica|localiza|endereco|endereço|mapa|where is|location|address)/i.test(normalized)) return "location";
  if (/(evento|show|agenda|programa[cç][aã]o|event|events|schedule)/i.test(normalized)) return "event";
  if (/(chef|chefe|cook)/i.test(normalized)) return "chef";
  if (/(animais|animal|pet|cadeir|acessibil|pcd|deficien)/i.test(normalized)) return "faq";
  if (/(cerveja|card[aá]pio|menu|drinks?|pratos?|beer|beers|food|dish|dishes)/i.test(normalized)) return "faq";

  return "other";
}

function buildWelcomeMessage(language: "pt" | "en", welcomeText: string): Message {
  return {
    role: "assistant",
    id: language === "en" ? "welcome-en" : "welcome-pt",
    content: welcomeText,
  };
}

function isSafeHttpUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function trimTrailingUrlPunctuation(url: string) {
  return url.replace(/[.,!?;:]+$/, "");
}

function renderLinkNode(href: string, label: string, key: string) {
  return (
    <a
      key={key}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-[#F4D7A1]/35 bg-[#F4D7A1]/12 px-3 py-1 text-sm font-semibold text-[#F4D7A1] transition-all hover:border-[#F4D7A1]/60 hover:bg-[#F4D7A1]/20 hover:text-white"
    >
      <span className="leading-none">↗</span>
      <span className="truncate">{label}</span>
    </a>
  );
}

function renderPlainTextWithUrls(text: string, keyPrefix: string) {
  const nodes: ReactNode[] = [];
  const urlPattern = /(https?:\/\/[^\s<]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = urlPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const rawUrl = match[1];
    const url = trimTrailingUrlPunctuation(rawUrl);
    const suffix = rawUrl.slice(url.length);

    if (isSafeHttpUrl(url)) {
      nodes.push(renderLinkNode(url, url, `${keyPrefix}-url-${match.index}`));
    } else {
      nodes.push(rawUrl);
    }

    if (suffix) {
      nodes.push(suffix);
    }

    lastIndex = match.index + rawUrl.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function renderInlineMarkup(text: string) {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const [fullMatch, linkLabel, linkUrl, boldText, italicText] = match;
    if (linkLabel && linkUrl && isSafeHttpUrl(linkUrl)) {
      nodes.push(renderLinkNode(linkUrl, linkLabel, `${match.index}-link`));
    } else if (boldText) {
      nodes.push(
        <strong key={`${match.index}-bold`} className="font-semibold text-white">
          {boldText}
        </strong>
      );
    } else if (italicText) {
      nodes.push(
        <em key={`${match.index}-italic`} className="italic">
          {italicText}
        </em>
      );
    } else {
      nodes.push(...renderPlainTextWithUrls(fullMatch, `seg-${match.index}`));
    }

    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(...renderPlainTextWithUrls(text.slice(lastIndex), "tail"));
  }

  return nodes;
}

function renderMessageContent(text: string | null | undefined) {
  const safeText = String(text ?? "");
  const lines = safeText.split(/\n/);

  return lines.map((line, index) => (
    <Fragment key={`line-${index}`}>
      {renderInlineMarkup(line)}
      {index < lines.length - 1 ? <br /> : null}
    </Fragment>
  ));
}

export default function ChatWidget() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const welcomeText = copy.chat.welcome;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => [buildWelcomeMessage(language, welcomeText)]);
  const [input, setInput] = useState("");
  const [sessionId] = useState(getSessionId);
  const [isTyping, setIsTyping] = useState(false);
  const [unread, setUnread] = useState(0);
  const [hydratedHistory, setHydratedHistory] = useState(false);
  const siteSnapshot = usePublicSiteSnapshot();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seenMessageIdsRef = useRef<Set<string>>(new Set([messages[0].id]));
  const handleSendRef = useRef<((textOverride?: string, intentOverride?: PublicIntent, metadataOverride?: Record<string, unknown> | null) => void) | null>(null);

  const focusInput = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    });
  };

  const appendMessage = (message: Message) => {
    if (seenMessageIdsRef.current.has(message.id)) return false;
    seenMessageIdsRef.current.add(message.id);
    setMessages((prev) => [...prev, message]);
    return true;
  };

  const historyQuery = trpc.chat.getHistory.useQuery(
    { sessionId },
    {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );

  const sendMessage = trpc.chat.sendMessage.useMutation({
    onSuccess: (data: { response?: string | null; assistantMessageId?: string | null; quickReplies?: QuickReply[] | null } | undefined) => {
      setIsTyping(false);

      if (typeof data?.response !== "string" || !data.response.trim()) {
        focusInput();
        return;
      }

      const assistantMsg: Message = {
        role: "assistant",
        content: data.response.trim(),
        id: data.assistantMessageId?.trim() || `a_${Date.now()}`,
        quickReplies: data.quickReplies?.length ? data.quickReplies : null,
      };
      appendMessage(assistantMsg);
      if (!open) setUnread((prev) => prev + 1);
      focusInput();
    },
    onError: () => {
      setIsTyping(false);
      toast.error(copy.chat.errorSend);
      focusInput();
    },
  });

  useEffect(() => {
    if (hydratedHistory) return;
    if (!historyQuery.isFetched) return;

    const loadedMessages: Message[] = (historyQuery.data ?? [])
      .map((row: any, index: number): Message => ({
        role: row.role === "assistant" ? "assistant" : "user",
        content: String(row.content ?? ""),
        id: `h_${row.id ?? index}`,
      }))
      .filter((message) => message.content.trim().length > 0);

    const baseMessages = loadedMessages.length ? loadedMessages : [buildWelcomeMessage(language, welcomeText)];
    const mergedMessages = [...baseMessages];
    const seen = new Set(baseMessages.map((message) => message.id));
    for (const message of messages) {
      if (seen.has(message.id)) continue;
      seen.add(message.id);
      mergedMessages.push(message);
    }

    seenMessageIdsRef.current = seen;
    setMessages(mergedMessages);
    setHydratedHistory(true);
  }, [historyQuery.data, historyQuery.isFetched, hydratedHistory, language, messages, welcomeText]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      focusInput();
    }
  }, [open]);

  useEffect(() => {
    if (!open || isTyping) return;
    focusInput();
  }, [open, isTyping, messages.length]);

  useEffect(() => {
    const listener = (event: Event) => {
      const customEvent = event as CustomEvent<ChatLaunchDetail>;
      const detail = customEvent.detail;
      if (!detail) return;

      if (detail.open !== false) {
        setOpen(true);
      }

      if (detail.autoSend === false) return;
      const message = typeof detail.message === "string" ? detail.message.trim() : "";
      if (!message) return;

      window.requestAnimationFrame(() => {
        handleSendRef.current?.(message, detail.intent, detail.metadata ?? null);
      });
    };

    window.addEventListener(CHAT_LAUNCH_EVENT, listener as EventListener);
    return () => window.removeEventListener(CHAT_LAUNCH_EVENT, listener as EventListener);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    const nextWelcome = buildWelcomeMessage(language, welcomeText);
    if (messages.length !== 1) return;
    if (messages[0].id === nextWelcome.id) return;
    setMessages([nextWelcome]);
    seenMessageIdsRef.current = new Set([nextWelcome.id]);
  }, [language, messages, welcomeText]);

  usePublicRealtimeMessaging(siteSnapshot.realtimeUrl || null, sessionId, {
    onMessageCreated: (event) => {
      if (event.direction !== "outbound") return;
      if (!event.content.trim()) return;

      const appended = appendMessage({
        role: "assistant",
        content: event.content,
        id: event.messageId,
      });

      if (appended && !open) setUnread((prev) => prev + 1);
      if (appended) {
        setIsTyping(false);
        focusInput();
      }
    },
    onConversationUpdated: (event) => {
      if (event.status === "needs_human") {
        setIsTyping(false);
      }
    },
  });

  const handleSend = (textOverride?: string, intentOverride?: PublicIntent, metadataOverride?: Record<string, unknown> | null) => {
    const text = (textOverride ?? input).trim();
    if (!text || sendMessage.isPending) return;
    const messageId = createMessageId(sessionId);
    const intent = intentOverride ?? inferIntent(text);

    const userMsg: Message = {
      role: "user",
      content: text,
      id: `u_${Date.now()}`,
    };
    appendMessage(userMsg);
    setInput("");
    setIsTyping(true);

    sendMessage.mutate({ sessionId, messageId, message: text, intent, metadata: metadataOverride ?? null });
    focusInput();
  };

  useEffect(() => {
    handleSendRef.current = handleSend;
  }, [handleSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <div
        className={`fixed bottom-24 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] transition-all duration-500 ${
          open ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-8 pointer-events-none"
        }`}
      >
        <div
          className="bg-[#0A2F02] border border-[#B08548]/30 shadow-2xl flex flex-col overflow-hidden"
          style={{ height: "520px", boxShadow: "0 25px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(176,133,72,0.2)" }}
        >
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#B08548]/20 bg-[#060f04]">
            <img src={LOGO_URL} alt="Holy Water" className="h-10 w-auto" />
            <div className="flex-1">
              <h3 className="font-serif font-bold text-white text-sm">{copy.chat.assistantName}</h3>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-white/50 text-xs">{copy.chat.headerSubtitle}</span>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/40 hover:text-white transition-colors p-1">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                <div
                  className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    msg.role === "assistant" ? "bg-[#B08548]" : "bg-white/10"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <Bot size={14} className="text-[#0A2F02]" />
                  ) : (
                    <User size={14} className="text-white" />
                  )}
                </div>
                <div className="max-w-[80%] space-y-2">
                  <div
                    className={`px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "assistant"
                        ? "bg-white/5 border border-[#B08548]/20 text-white/90"
                        : "bg-[#B08548] text-[#0A2F02] font-medium"
                    }`}
                  >
                    {renderMessageContent(msg.content)}
                  </div>
                  {msg.role === "assistant" && msg.quickReplies?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {msg.quickReplies.map((reply) => (
                        <button
                          key={`${msg.id}-${reply.id}`}
                          type="button"
                          onClick={() => handleSend(reply.title, inferIntent(reply.title), { quickReplyId: reply.id })}
                          disabled={sendMessage.isPending}
                          className="rounded-full border border-[#B08548]/40 bg-[#B08548]/10 px-3 py-1.5 text-xs font-semibold text-[#F4D7A1] transition-all hover:border-[#F4D7A1]/70 hover:bg-[#B08548] hover:text-[#0A2F02] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {reply.title}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-3">
                <div className="shrink-0 w-8 h-8 rounded-full bg-[#B08548] flex items-center justify-center">
                  <Bot size={14} className="text-[#0A2F02]" />
                </div>
                <div className="bg-white/5 border border-[#B08548]/20 px-4 py-3 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#B08548] animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 rounded-full bg-[#B08548] animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 rounded-full bg-[#B08548] animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {messages.length === 1 && (
            <div className="px-4 pb-2 flex flex-wrap gap-2">
              {copy.chat.quickActions.map((action) => (
                <button
                  key={action.label}
                  onClick={() => {
                    handleSend(action.message, action.intent);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#B08548]/30 text-[#B08548] hover:bg-[#B08548] hover:text-[#0A2F02] transition-all duration-200"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}

          <div className="px-4 py-3 border-t border-[#B08548]/20 flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={copy.chat.placeholder}
              className="flex-1 bg-white/5 border border-[#B08548]/20 text-white text-sm px-4 py-2.5 focus:outline-none focus:border-[#B08548] transition-colors placeholder-white/30"
              disabled={sendMessage.isPending}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || sendMessage.isPending}
              className="w-10 h-10 bg-[#B08548] flex items-center justify-center text-[#0A2F02] hover:bg-[#c9a55a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              {sendMessage.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={() => setOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-50 w-16 h-16 bg-[#B08548] hover:bg-[#c9a55a] transition-all duration-300 shadow-2xl flex items-center justify-center group"
        style={{ boxShadow: "0 8px 30px rgba(176,133,72,0.4)" }}
      >
        {open ? (
          <X size={24} className="text-[#0A2F02]" />
        ) : (
          <>
            <MessageCircle size={24} className="text-[#0A2F02]" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-white text-xs flex items-center justify-center font-bold">
                {unread}
              </span>
            )}
          </>
        )}
      </button>
    </>
  );
}
