import { useState, useEffect, useRef, useCallback } from "react";
import { useRoute, Link } from "wouter";
import { useGetMessages, useSendMessage, useMarkMessagesRead, getGetMessagesQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Send, MapPin, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export default function ChatDetail() {
  const [, params] = useRoute("/chat/:id");
  const roomId = params?.id ? parseInt(params.id, 10) : 0;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [content, setContent] = useState("");

  const { data: messageData, isLoading } = useGetMessages(roomId, {}, {
    query: {
      enabled: !!roomId,
      refetchInterval: 4000,
    }
  });

  const markRead = useMarkMessagesRead();
  const markReadFnRef = useRef(markRead.mutate);
  markReadFnRef.current = markRead.mutate;

  useEffect(() => {
    if (roomId) {
      markReadFnRef.current({ roomId });
    }
  }, [roomId, messageData]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messageData?.messages]);

  const sendMessage = useSendMessage();

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    
    const messageContent = content;
    setContent("");
    
    sendMessage.mutate({ roomId, data: { content: messageContent, messageType: "text" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(roomId) });
      },
      onError: () => {
        setContent(messageContent); // restore on error
      }
    });
  };

  const messages = messageData?.messages || [];
  
  // Find the other user from the first message they sent, or we can't reliably know their name if no messages.
  // In a real app we might fetch room details, but we'll use messages for now.
  const otherUserMessage = messages.find(m => m.senderId !== user?.id);
  const otherUserName = otherUserMessage?.senderName || "Chat";
  const otherUserRole = otherUserMessage?.senderRole || "";

  return (
    <Layout>
      <div className="container mx-auto px-4 py-4 max-w-4xl h-[calc(100vh-64px-100px)] flex flex-col">
        <Link href="/chat" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to Messages
        </Link>

        <Card className="flex-1 flex flex-col overflow-hidden shadow-sm border-border/50">
          <div className="p-4 border-b bg-muted/20 flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
              {otherUserName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-semibold">{otherUserName}</h2>
              {otherUserRole && <p className="text-xs text-muted-foreground capitalize">{otherUserRole}</p>}
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-2/3 rounded-xl" />
                <Skeleton className="h-12 w-1/2 rounded-xl ml-auto" />
                <Skeleton className="h-12 w-3/4 rounded-xl" />
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                No messages yet. Send a message to start the conversation!
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === user?.id;
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                      isMine 
                        ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                        : 'bg-muted text-foreground rounded-tl-sm'
                    }`}>
                      <p className="break-words">{msg.content}</p>
                    </div>
                    <div className="flex items-center gap-1 mt-1 px-1">
                      <span className="text-[10px] text-muted-foreground">
                        {format(new Date(msg.createdAt), "h:mm a")}
                      </span>
                      {isMine && (
                        <span className="text-[10px] text-muted-foreground">
                          • {msg.isRead ? 'Read' : 'Sent'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 border-t bg-background">
            <form onSubmit={handleSend} className="flex gap-2">
              <Input
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Type a message..."
                className="flex-1"
                disabled={sendMessage.isPending || isLoading}
              />
              <Button type="submit" size="icon" disabled={!content.trim() || sendMessage.isPending}>
                {sendMessage.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </Layout>
  );
}
