import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListChatRooms, useCreateOrGetChatRoom, getListChatRoomsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { MessageSquare, Plus, AlertCircle, Search, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const ROLE_COLORS: Record<string, string> = {
  farmer: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  buyer: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  transporter: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

export default function ChatList() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [newUserId, setNewUserId] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: chatRooms, isLoading, isError, refetch } = useListChatRooms({
    query: { refetchInterval: 8000, queryKey: getListChatRoomsQueryKey() },
  });

  const createRoom = useCreateOrGetChatRoom();

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseInt(newUserId, 10);
    if (!id || isNaN(id) || id <= 0) { toast.error("Please enter a valid user ID"); return; }
    if (id === user?.id) { toast.error("You cannot chat with yourself"); return; }
    createRoom.mutate({ data: { otherUserId: id } }, {
      onSuccess: (room) => { setIsDialogOpen(false); setNewUserId(""); setLocation(`/chat/${room.id}`); },
      onError: (err: any) => { toast.error(err?.data?.error ?? "Could not start conversation"); },
    });
  };

  const filteredRooms = (chatRooms ?? []).filter((room) =>
    room.otherUser.username.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const totalUnread = (chatRooms ?? []).reduce((sum, r) => sum + r.unreadCount, 0);

  return (
    <Layout>
      <div className="container mx-auto px-4 py-5 max-w-3xl">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <MessageSquare className="h-6 w-6 text-primary" />
              Messages
            </h1>
            {totalUnread > 0 && <Badge className="bg-red-500 hover:bg-red-500 text-white">{totalUnread} unread</Badge>}
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) setNewUserId(""); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2"><Plus className="h-4 w-4" /> New Chat</Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm mx-4">
              <DialogHeader><DialogTitle>Start a conversation</DialogTitle></DialogHeader>
              <form onSubmit={handleCreateRoom} className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">User ID</label>
                  <Input type="number" placeholder="Enter the numeric user ID" value={newUserId} onChange={(e) => setNewUserId(e.target.value)} min={1} required autoFocus />
                  <p className="text-xs text-muted-foreground">You can find a user's ID on their profile or order page.</p>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createRoom.isPending || !newUserId}>{createRoom.isPending ? "Starting..." : "Start Chat"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {(chatRooms?.length ?? 0) > 3 && (
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search conversations..." className="pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
        )}

        {isError && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              Failed to load conversations.
              <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>
            </AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-xl border bg-card">
                <Skeleton className="h-12 w-12 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
              </div>
            ))}
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="text-center py-20 bg-muted/20 rounded-2xl border border-dashed">
            <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
            <h3 className="font-semibold mb-1">{searchQuery ? "No conversations match your search" : "No messages yet"}</h3>
            <p className="text-sm text-muted-foreground">{searchQuery ? "Try a different name." : "Start a conversation from a product page or by clicking New Chat."}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredRooms.map((room) => {
              const isUnread = room.unreadCount > 0;
              return (
                <Link key={room.id} href={`/chat/${room.id}`}>
                  <Card className={`hover:border-primary/50 transition-all duration-150 cursor-pointer group ${isUnread ? "border-primary/30 bg-primary/5" : ""}`}>
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="relative flex-shrink-0">
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                          {room.otherUser.username.charAt(0).toUpperCase()}
                        </div>
                        {isUnread && <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-primary border-2 border-background" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-0.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`font-semibold text-sm truncate ${isUnread ? "text-foreground" : "text-foreground/80"}`}>{room.otherUser.username}</span>
                            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 flex-shrink-0 ${ROLE_COLORS[room.otherUser.role] ?? ""}`}>{room.otherUser.role}</Badge>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                            {room.lastMessageAt && (
                              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatDistanceToNow(new Date(room.lastMessageAt), { addSuffix: true })}
                              </span>
                            )}
                            {isUnread && <Badge className="bg-primary hover:bg-primary h-5 min-w-[1.25rem] px-1.5 text-[11px] justify-center">{room.unreadCount}</Badge>}
                          </div>
                        </div>
                        <p className={`text-xs truncate ${isUnread ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                          {room.lastMessage ? (room.lastMessage.content.length > 80 ? room.lastMessage.content.slice(0, 80) + "…" : room.lastMessage.content) : "No messages yet — say hello!"}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}

