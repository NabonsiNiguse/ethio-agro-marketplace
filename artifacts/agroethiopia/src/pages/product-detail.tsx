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

        <div className="grid md:grid-cols-2 gap-12 items-start">
          {/* Image */}
          <div className="aspect-[4/3] md:aspect-square bg-muted rounded-2xl overflow-hidden shadow-sm relative group">
            {product.imageUrl ? (
              <img 
                src={product.imageUrl} 
                alt={product.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-secondary/10 text-secondary">
                <Leaf className="h-24 w-24 opacity-50" />
              </div>
            )}
            <Badge className="absolute top-4 right-4 bg-background/90 text-foreground backdrop-blur-sm border-none shadow-sm text-sm px-3 py-1">
              {product.category}
            </Badge>
          </div>

          {/* Details */}
          <div className="space-y-8">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-foreground">
                {product.name}
              </h1>
              <div className="flex items-baseline gap-4 text-primary">
                <span className="text-4xl font-bold">{product.price.toLocaleString()} ETB</span>
                <span className="text-xl text-muted-foreground font-normal">/ {product.unit}</span>
              </div>
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-700 dark:text-green-400 rounded-full text-sm font-medium">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                {product.quantity} {product.unit} available
              </div>
            </div>

            <div className="h-px bg-border w-full" />

            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Description</h3>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {product.description}
              </p>
            </div>

            <Card className="bg-card border-border/50 shadow-sm">
              <CardContent className="p-6">
                <h3 className="font-semibold text-lg mb-4">Farmer Details</h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                      {product.farmerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-medium">{product.farmerName}</div>
                      <div className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Store className="h-3 w-3" />
                        Verified Farmer
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                    <div>
                      <div className="text-sm text-muted-foreground flex items-center gap-1.5 mb-1">
                        <MapPin className="h-3.5 w-3.5" />
                        Location
                      </div>
                      <div className="font-medium">{product.location}</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground flex items-center gap-1.5 mb-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Listed On
                      </div>
                      <div className="font-medium">{format(new Date(product.createdAt), "MMM d, yyyy")}</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col sm:flex-row gap-4">
              {isBuyer ? (
                <>
                  <Dialog open={isOrderOpen} onOpenChange={setIsOrderOpen}>
                    <DialogTrigger asChild>
                      <Button className="flex-1 h-14 text-lg gap-2 shadow-md" disabled={product.quantity <= 0}>
                        <ShoppingCart className="h-5 w-5" />
                        {product.quantity <= 0 ? "Out of Stock" : "Place Order"}
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Order {product.name}</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handlePlaceOrder} className="space-y-4 pt-4">
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Quantity ({product.unit})</label>
                          <Input 
                            type="number" 
                            min={1} 
                            max={product.quantity} 
                            value={quantity} 
                            onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Delivery Address</label>
                          <Input 
                            value={deliveryAddress} 
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Enter full address for delivery"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Notes for Farmer (Optional)</label>
                          <Input 
                            value={notes} 
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Any special instructions..."
                          />
                        </div>
                        <div className="pt-4 border-t flex justify-between items-center font-semibold text-lg">
                          <span>Total:</span>
                          <span className="text-primary">{(product.price * quantity).toLocaleString()} ETB</span>
                        </div>
                        <DialogFooter className="pt-4">
                          <Button type="button" variant="outline" onClick={() => setIsOrderOpen(false)}>Cancel</Button>
                          <Button type="submit" disabled={createOrder.isPending}>
                            {createOrder.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Order"}
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>

                  <Button 
                    variant="outline" 
                    className="flex-1 h-14 text-lg gap-2"
                    onClick={handleMessageFarmer}
                    disabled={createChat.isPending}
                  >
                    <MessageSquare className="h-5 w-5" />
                    Message Farmer
                  </Button>
                </>
              ) : (
                <Button 
                  className="w-full h-14 text-lg gap-2 shadow-md"
                  onClick={handleMessageFarmer}
                  disabled={createChat.isPending || isOwnProduct}
                >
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
