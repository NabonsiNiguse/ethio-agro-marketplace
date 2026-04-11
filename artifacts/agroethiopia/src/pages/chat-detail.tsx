import { useState, useEffect, useRef, useCallback, KeyboardEvent } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetMessages, useSendMessage, useMarkMessagesRead,
  useListChatRooms, getGetMessagesQueryKey, getListChatRoomsQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, Send, Loader2, AlertCircle, CheckCheck, Check, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { format, isToday, isYesterday, isSameDay } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const MAX_CHARS = 1000;

const ROLE_COLORS: Record<string, string> = {
  farmer: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  buyer: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  transporter: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

function formatDateDivider(date: Date): string {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "MMMM d, yyyy");
}

export default function ChatDetail() {
  const [, params] = useRoute("/chat/:id");
  const roomId = params?.id ? parseInt(params.id, 10) : 0;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [content, setContent] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Fetch messages with polling
  const {
    data: messageData,
    isLoading,
    isError,
    refetch,
  } = useGetMessages(roomId, {}, {
    query: {
      enabled: !!roomId,
      refetchInterval: 3000,
    queryKey: getGetMessagesQueryKey(roomId),
    },
  });

  // Get room info from the rooms list (for header — name, role)
  const { data: chatRooms } = useListChatRooms({
    query: { enabled: !!roomId, queryKey: getListChatRoomsQueryKey() },
  });
  const currentRoom = chatRooms?.find((r) => r.id === roomId);

  // Mark messages as read whenever new messages arrive
  const markRead = useMarkMessagesRead();
  const markReadRef = useRef(markRead.mutate);
  markReadRef.current = markRead.mutate;

  useEffect(() => {
    if (roomId && messageData?.messages.length) {
      markReadRef.current(
        { roomId },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListChatRoomsQueryKey() });
          },
        },
      );
    }
  }, [roomId, messageData?.messages.length, queryClient]);

  // Auto-scroll to bottom on new messages
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messageData?.messages, scrollToBottom]);

  // Initial scroll without animation
  useEffect(() => {
    if (!isLoading) scrollToBottom("instant");
  }, [isLoading, scrollToBottom]);

  const sendMessage = useSendMessage();

  const handleSend = useCallback(() => {
    const trimmed = content.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    const saved = content;
    setContent("");

    sendMessage.mutate(
      { roomId, data: { content: trimmed, messageType: "text" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(roomId) });
          queryClient.invalidateQueries({ queryKey: getListChatRoomsQueryKey() });
          setIsSending(false);
          setTimeout(() => scrollToBottom(), 50);
        },
        onError: (err: any) => {
          setContent(saved);
          setIsSending(false);
          toast.error(err?.data?.error ?? "Failed to send message");
        },
      },
    );
  }, [content, isSending, roomId, sendMessage, queryClient, scrollToBottom]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const messages = messageData?.messages ?? [];

  // Derive header info: prefer room data, fall back to messages
  const otherUserFromMsg = messages.find((m) => m.senderId !== user?.id);
  const otherUserName = currentRoom?.otherUser.username ?? otherUserFromMsg?.senderName ?? "Chat";
  const otherUserRole = currentRoom?.otherUser.role ?? otherUserFromMsg?.senderRole ?? "";

  const charsLeft = MAX_CHARS - content.length;
  const isOverLimit = charsLeft < 0;

  return (
    <Layout>
      <div className="container mx-auto px-2 sm:px-4 py-3 max-w-3xl flex flex-col" style={{ height: "calc(100dvh - 56px - 56px)" }}>
        <div className="flex flex-col h-full gap-3">
          {/* Back link */}
          <Link href="/chat" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit">
            <ArrowLeft className="h-4 w-4" />
            Back to Messages
          </Link>

          <Card className="flex-1 flex flex-col overflow-hidden shadow-sm min-h-0">
            {/* Header */}
            <div className="px-4 py-3 border-b bg-muted/20 flex items-center gap-3 flex-shrink-0">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold flex-shrink-0">
                {otherUserName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-sm truncate">{otherUserName}</h2>
                  {otherUserRole && (
                    <Badge
                      variant="secondary"
                      className={`text-[10px] px-1.5 py-0 flex-shrink-0 ${ROLE_COLORS[otherUserRole] ?? ""}`}
                    >
                      {otherUserRole}
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {messageData ? `${messageData.total} message${messageData.total !== 1 ? "s" : ""}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={() => refetch()} title="Refresh">
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1 min-h-0">
              {isError && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="flex items-center justify-between">
                    Failed to load messages.
                    <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>
                  </AlertDescription>
                </Alert>
              )}

              {isLoading ? (
                <div className="space-y-4 pt-2">
                  <div className="flex gap-3">
                    <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                    <Skeleton className="h-12 w-2/3 rounded-2xl" />
                  </div>
                  <div className="flex gap-3 justify-end">
                    <Skeleton className="h-10 w-1/2 rounded-2xl" />
                  </div>
                  <div className="flex gap-3">
                    <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                    <Skeleton className="h-16 w-3/4 rounded-2xl" />
                  </div>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-2xl">
                    {otherUserName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold">{otherUserName}</p>
                    {otherUserRole && <p className="text-xs text-muted-foreground capitalize">{otherUserRole}</p>}
                  </div>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    This is the beginning of your conversation. Send a message to get started.
                  </p>
                </div>
              ) : (
                <>
                  {messages.map((msg, idx) => {
                    const isMine = msg.senderId === user?.id;
                    const msgDate = new Date(msg.createdAt);
                    const prevMsg = messages[idx - 1];
                    const prevDate = prevMsg ? new Date(prevMsg.createdAt) : null;
                    const showDateDivider = !prevDate || !isSameDay(msgDate, prevDate);
                    const showSender = !isMine && (!prevMsg || prevMsg.senderId !== msg.senderId || showDateDivider);

                    return (
                      <div key={msg.id}>
                        {/* Date divider */}
                        {showDateDivider && (
                          <div className="flex items-center gap-3 my-4">
                            <div className="flex-1 h-px bg-border" />
                            <span className="text-[11px] text-muted-foreground font-medium px-2">
                              {formatDateDivider(msgDate)}
                            </span>
                            <div className="flex-1 h-px bg-border" />
                          </div>
                        )}

                        <div className={`flex ${isMine ? "justify-end" : "justify-start"} mb-1`}>
                          {/* Other user avatar — only on first message in a group */}
                          {!isMine && (
                            <div className="w-7 flex-shrink-0 mr-2 mt-auto">
                              {showSender && (
                                <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                                  {msg.senderName.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                          )}

                          <div className={`flex flex-col max-w-[75%] ${isMine ? "items-end" : "items-start"}`}>
                            {showSender && !isMine && (
                              <span className="text-[11px] text-muted-foreground mb-1 ml-1">{msg.senderName}</span>
                            )}
                            <div
                              className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                                isMine
                                  ? "bg-primary text-primary-foreground rounded-tr-sm"
                                  : "bg-muted text-foreground rounded-tl-sm"
                              }`}
                            >
                              {msg.content}
                            </div>
                            <div className={`flex items-center gap-1 mt-0.5 px-1 ${isMine ? "flex-row-reverse" : ""}`}>
                              <span className="text-[10px] text-muted-foreground">
                                {format(msgDate, "h:mm a")}
                              </span>
                              {isMine && (
                                msg.isRead
                                  ? <CheckCheck className="h-3 w-3 text-primary" />
                                  : <Check className="h-3 w-3 text-muted-foreground" />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Input area */}
            <div className="p-3 border-t bg-background flex-shrink-0">
              <div className="flex gap-2 items-end">
                <div className="flex-1 relative">
                  <Textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value.slice(0, MAX_CHARS + 10))}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
                    className={`resize-none min-h-[44px] max-h-[120px] pr-12 text-sm ${isOverLimit ? "border-destructive focus-visible:ring-destructive" : ""}`}
                    rows={1}
                    disabled={isSending || isLoading}
                  />
                  {content.length > MAX_CHARS * 0.8 && (
                    <span className={`absolute bottom-2 right-2 text-[10px] ${isOverLimit ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                      {charsLeft}
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="icon"
                  className="h-11 w-11 flex-shrink-0"
                  onClick={handleSend}
                  disabled={!content.trim() || isSending || isOverLimit}
                  title="Send message (Enter)"
                >
                  {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1.5 ml-1">
                Enter to send · Shift+Enter for new line
              </p>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
