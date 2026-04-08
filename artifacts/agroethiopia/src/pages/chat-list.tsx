import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListChatRooms, useCreateOrGetChatRoom } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, Plus, User as UserIcon } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function ChatList() {
  const [, setLocation] = useLocation();
  const [newUserId, setNewUserId] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: chatRooms, isLoading } = useListChatRooms({
    query: { refetchInterval: 10000 }
  });
  
  const createRoom = useCreateOrGetChatRoom();

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseInt(newUserId, 10);
    if (!id || isNaN(id)) return;
    
    createRoom.mutate({ data: { otherUserId: id } }, {
      onSuccess: (room) => {
        setIsDialogOpen(false);
        setLocation(`/chat/${room.id}`);
      }
    });
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <MessageSquare className="h-8 w-8 text-primary" />
            Messages
          </h1>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Conversation
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Start a conversation</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateRoom} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">User ID</label>
                  <Input 
                    type="number" 
                    placeholder="Enter the ID of the user" 
                    value={newUserId} 
                    onChange={(e) => setNewUserId(e.target.value)}
                    required
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createRoom.isPending}>
                    {createRoom.isPending ? "Starting..." : "Start Chat"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : !chatRooms?.length ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No messages yet</h3>
            <p className="text-muted-foreground">Start a conversation with a farmer or buyer to see it here.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {chatRooms.map((room) => (
              <Link key={room.id} href={`/chat/${room.id}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
                  <CardContent className="p-4 sm:p-6 flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold flex-shrink-0">
                      {room.otherUser.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-base truncate">{room.otherUser.username}</h3>
                          <Badge variant="secondary" className="text-xs">{room.otherUser.role}</Badge>
                        </div>
                        {room.lastMessageAt && (
                          <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                            {formatDistanceToNow(new Date(room.lastMessageAt), { addSuffix: true })}
                          </span>
                        )}
                      </div>
                      <div className="flex justify-between items-center gap-4">
                        <p className="text-sm text-muted-foreground truncate">
                          {room.lastMessage ? room.lastMessage.content : "No messages yet"}
                        </p>
                        {room.unreadCount > 0 && (
                          <Badge className="bg-primary hover:bg-primary px-2 min-w-[1.5rem] justify-center flex-shrink-0">
                            {room.unreadCount}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
