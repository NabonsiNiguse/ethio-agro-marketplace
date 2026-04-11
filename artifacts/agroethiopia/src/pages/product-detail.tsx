import { useState } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useGetProduct, useCreateOrder, useCreateOrGetChatRoom } from "@workspace/api-client-react";
import { getGetProductQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { MapPin, Store, Leaf, Calendar, ArrowLeft, MessageSquare, ShoppingCart, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export default function ProductDetail() {
  const [, params] = useRoute("/products/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id, 10) : 0;
  const { user } = useAuth();

  const [isOrderOpen, setIsOrderOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  const { data: product, isLoading, isError } = useGetProduct(id, {
    query: {
      enabled: !!id,
      queryKey: getGetProductQueryKey(id)
    }
  });

  const createOrder = useCreateOrder();
  const createChat = useCreateOrGetChatRoom();

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || quantity < 1 || quantity > product.quantity) return;

    createOrder.mutate({
      data: {
        productId: product.id,
        quantity,
        deliveryAddress: deliveryAddress || undefined,
        notes: notes || undefined
      }
    }, {
      onSuccess: (order) => {
        toast.success("Order placed successfully");
        setIsOrderOpen(false);
        setLocation(`/orders/${order.id}`);
      }
    });
  };

  const handleMessageFarmer = () => {
    if (!product) return;
    createChat.mutate({ data: { otherUserId: product.farmerId } }, {
      onSuccess: (room) => {
        setLocation(`/chat/${room.id}`);
      }
    });
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          <Skeleton className="h-8 w-32 mb-8" />
          <div className="grid md:grid-cols-2 gap-12">
            <Skeleton className="aspect-square rounded-2xl w-full" />
            <div className="space-y-6">
              <Skeleton className="h-12 w-3/4" />
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (isError || !product) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-24 text-center max-w-md">
          <h2 className="text-2xl font-bold mb-4">Product not found</h2>
          <p className="text-muted-foreground mb-8">The product you are looking for does not exist or has been removed.</p>
          <Link href="/">
            <Button>Back to Marketplace</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const isBuyer = user?.role === "buyer";
  const isOwnProduct = user?.id === product.farmerId;

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <Link href="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-8 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to Marketplace
        </Link>

        <div className="grid md:grid-cols-2 gap-6 md:gap-12 items-start">
          {/* Image — shorter on mobile */}
          <div className="aspect-[4/3] md:aspect-square bg-muted rounded-xl md:rounded-2xl overflow-hidden shadow-sm relative group">
            {product.imageUrl ? (
              <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-secondary/10 text-secondary">
                <Leaf className="h-16 w-16 md:h-24 md:w-24 opacity-50" />
              </div>
            )}
            <Badge className="absolute top-3 right-3 bg-background/90 text-foreground backdrop-blur-sm border-none shadow-sm">
              {product.category}
            </Badge>
          </div>

          {/* Details */}
          <div className="space-y-5 md:space-y-8">
            <div>
              <h1 className="text-2xl md:text-4xl font-bold tracking-tight mb-3 text-foreground">
                {product.name}
              </h1>
              <div className="flex items-baseline gap-3 text-primary">
                <span className="text-3xl md:text-4xl font-bold">{product.price.toLocaleString()} ETB</span>
                <span className="text-base text-muted-foreground font-normal">/ {product.unit}</span>
              </div>
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-700 dark:text-green-400 rounded-full text-sm font-medium">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                {product.quantity} {product.unit} available
              </div>
            </div>

            <div className="h-px bg-border w-full" />

            <div className="space-y-2">
              <h3 className="font-semibold">Description</h3>
              <p className="text-muted-foreground leading-relaxed text-sm whitespace-pre-wrap">
                {product.description}
              </p>
            </div>

            <Card className="bg-card border-border/50 shadow-sm">
              <CardContent className="p-4">
                <h3 className="font-semibold mb-3">Farmer Details</h3>
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold flex-shrink-0">
                    {product.farmerName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{product.farmerName}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Store className="h-3 w-3" /> Verified Farmer
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-3 border-t text-sm">
                  <div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                      <MapPin className="h-3 w-3" /> Location
                    </div>
                    <div className="font-medium text-sm">{product.location}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                      <Calendar className="h-3 w-3" /> Listed
                    </div>
                    <div className="font-medium text-sm">{format(new Date(product.createdAt), "MMM d, yyyy")}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* CTA buttons — full width on mobile */}
            <div className="flex flex-col gap-3">
              {isBuyer ? (
                <>
                  <Dialog open={isOrderOpen} onOpenChange={setIsOrderOpen}>
                    <DialogTrigger asChild>
                      <Button className="w-full h-12 text-base gap-2 shadow-md" disabled={product.quantity <= 0}>
                        <ShoppingCart className="h-5 w-5" />
                        {product.quantity <= 0 ? "Out of Stock" : "Place Order"}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-sm mx-4">
                      <DialogHeader>
                        <DialogTitle>Order {product.name}</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handlePlaceOrder} className="space-y-4 pt-3">
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium">Quantity ({product.unit})</label>
                          <Input type="number" min={1} max={product.quantity} value={quantity}
                            onChange={(e) => setQuantity(parseInt(e.target.value) || 1)} required />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium">Delivery Address</label>
                          <Input value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Enter full address" required />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium">Notes (Optional)</label>
                          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Special instructions..." />
                        </div>
                        <div className="pt-3 border-t flex justify-between items-center font-semibold">
                          <span>Total:</span>
                          <span className="text-primary">{(product.price * quantity).toLocaleString()} ETB</span>
                        </div>
                        <DialogFooter className="flex-row gap-2 pt-2">
                          <Button type="button" variant="outline" className="flex-1" onClick={() => setIsOrderOpen(false)}>Cancel</Button>
                          <Button type="submit" className="flex-1" disabled={createOrder.isPending}>
                            {createOrder.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Order"}
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>
                  <Button variant="outline" className="w-full h-12 text-base gap-2" onClick={handleMessageFarmer} disabled={createChat.isPending}>
                    <MessageSquare className="h-5 w-5" /> Message Farmer
                  </Button>
                </>
              ) : (
                <Button className="w-full h-12 text-base gap-2 shadow-md" onClick={handleMessageFarmer} disabled={createChat.isPending || isOwnProduct}>
                  <MessageSquare className="h-5 w-5" />
                  {isOwnProduct ? "Your Product" : "Message Farmer"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
