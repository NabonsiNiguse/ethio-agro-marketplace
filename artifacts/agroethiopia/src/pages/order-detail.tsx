import { useRoute, Link, useLocation } from "wouter";
import { useGetOrder, useCreateOrGetChatRoom } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft, MessageSquare, MapPin, Truck,
  Package, User, ShieldCheck, AlertCircle, Receipt,
} from "lucide-react";
import { format } from "date-fns";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { toast } from "sonner";

// Extend the API type with our price-integrity fields
interface OrderWithFees {
  id: number;
  buyerId: number;
  farmerId: number;
  productId: number;
  quantity: number;
  totalPrice: number;
  status: string;
  notes?: string | null;
  deliveryAddress?: string | null;
  transporterId?: number | null;
  transportFee?: number | null;
  transportRateId?: number | null;
  estimatedDistanceKm?: number | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  buyer: { id: number; username: string; location: string | null };
  farmer: { id: number; username: string; location: string | null };
  product: { id: number; name: string; imageUrl: string | null; unit: string };
  transporter?: { id: number; username: string; location: string | null } | null;
}

export default function OrderDetail() {
  const [, params] = useRoute("/orders/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id, 10) : 0;

  const { data: rawOrder, isLoading, isError, refetch } = useGetOrder(id, {
    query: { enabled: !!id, refetchInterval: 15000, queryKey: ["order", id] },
  });

  const order = rawOrder as OrderWithFees | undefined;

  const createChat = useCreateOrGetChatRoom();

  const handleMessageFarmer = () => {
    if (!order) return;
    createChat.mutate(
      { data: { otherUserId: order.farmerId } },
      {
        onSuccess: (room) => setLocation(`/chat/${room.id}`),
        onError: (err: any) => toast.error(err?.data?.error ?? "Could not open chat"),
      },
    );
  };

  const grandTotal = (order?.totalPrice ?? 0) + (order?.transportFee ?? 0);

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          <Skeleton className="h-6 w-28 mb-8" />
          <Skeleton className="h-10 w-1/2 mb-2" />
          <Skeleton className="h-4 w-1/3 mb-8" />
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
            <div className="space-y-6">
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (isError || !order) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              {isError ? "Failed to load order." : "Order not found."}
              {isError && <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>}
            </AlertDescription>
          </Alert>
          <Link href="/orders"><Button variant="outline">Back to Orders</Button></Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Link href="/orders" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight mb-1">Order #{order.id}</h1>
            <p className="text-sm text-muted-foreground">
              Placed on {format(new Date(order.createdAt), "MMMM d, yyyy 'at' h:mm a")}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="md:col-span-2 space-y-6">
            {/* Product */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4" /> Product Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 items-start">
                  <div className="w-20 h-20 bg-muted rounded-lg overflow-hidden flex-shrink-0">
                    {order.product.imageUrl ? (
                      <img src={order.product.imageUrl} alt={order.product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">No image</div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold">{order.product.name}</h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {order.quantity} {order.product.unit}
                    </p>
                    <p className="font-bold text-primary mt-2">{order.totalPrice.toLocaleString()} ETB</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Delivery */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-4 w-4" /> Delivery Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Delivery Address</p>
                  <p className="text-sm">{order.deliveryAddress || "No address provided"}</p>
                </div>
                {order.notes && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Order Notes</p>
                    <p className="text-sm">{order.notes}</p>
                  </div>
                )}
                {order.pickedUpAt && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Picked Up</p>
                    <p className="text-sm">{format(new Date(order.pickedUpAt), "MMM d, yyyy h:mm a")}</p>
                  </div>
                )}
                {order.deliveredAt && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Delivered</p>
                    <p className="text-sm">{format(new Date(order.deliveredAt), "MMM d, yyyy h:mm a")}</p>
                  </div>
                )}
                {order.transporter && (
                  <div className="pt-3 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Assigned Transporter</p>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-orange-500/10 flex items-center justify-center text-orange-600 font-bold text-sm">
                        {order.transporter.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{order.transporter.username}</p>
                        {order.transporter.location && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {order.transporter.location}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {/* Farmer card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" /> Farmer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                    {order.farmer.username.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{order.farmer.username}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {order.farmer.location || "Location not set"}
                    </p>
                  </div>
                </div>
                <Button
                  className="w-full gap-2"
                  variant="outline"
                  size="sm"
                  onClick={handleMessageFarmer}
                  disabled={createChat.isPending}
                >
                  <MessageSquare className="h-4 w-4" />
                  {createChat.isPending ? "Opening chat..." : "Chat with Farmer"}
                </Button>
              </CardContent>
            </Card>

            {/* Order summary with tax/fee breakdown */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Receipt className="h-4 w-4" /> Order Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Product subtotal</span>
                  <span className="font-medium">{order.totalPrice.toLocaleString()} ETB</span>
                </div>

                {/* Transport fee row */}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    Transport fee
                    {order.estimatedDistanceKm != null && (
                      <span className="text-xs">({order.estimatedDistanceKm} km)</span>
                    )}
                  </span>
                  {order.transportFee != null ? (
                    <span className="font-medium flex items-center gap-1">
                      {order.transportFee.toLocaleString()} ETB
                      <ShieldCheck className="h-3.5 w-3.5 text-green-600" aria-label="Government regulated" />
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Pending assignment</span>
                  )}
                </div>

                <div className="pt-2 border-t flex justify-between font-bold">
                  <span>Grand Total</span>
                  <span className="text-primary">{grandTotal.toLocaleString()} ETB</span>
                </div>

                {order.transportFee != null && (
                  <div className="pt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>Transport fee is government-regulated and cannot be changed.</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
