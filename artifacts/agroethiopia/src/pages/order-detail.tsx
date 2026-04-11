import { useRoute, Link, useLocation } from "wouter";
import { useGetOrder, useCreateOrGetChatRoom } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { OsmMap } from "@/components/osm-map";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft, MessageSquare, MapPin, Truck,
  Package, User, ShieldCheck, AlertCircle, Receipt,
  Navigation, CheckCircle2, Circle,
} from "lucide-react";
import { format } from "date-fns";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/auth";

// Extend the API type with our price-integrity + tracking fields
interface OrderWithFees {
  id: number;
  buyerId: number;
  farmerId: number;
  productId: number;
  quantity: number;
  totalPrice: number;
  status: string;
  currentStatus?: string | null;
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

interface TrackingEntry {
  id: number;
  orderId: number;
  transporterId: number;
  transporterName: string;
  status: "pending" | "picked_up" | "in_transit" | "delivered";
  currentLocationName: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  updatedAt: string;
}

const TRACKING_STEPS: Array<{ key: TrackingEntry["status"]; label: string; icon: typeof Circle }> = [
  { key: "pending",    label: "Order Assigned",  icon: Circle },
  { key: "picked_up", label: "Picked Up",        icon: Package },
  { key: "in_transit", label: "In Transit",      icon: Truck },
  { key: "delivered",  label: "Delivered",       icon: CheckCircle2 },
];

const STATUS_RANK: Record<string, number> = {
  pending: 0, picked_up: 1, in_transit: 2, delivered: 3,
};

function useTrackingLogs(orderId: number) {
  return useQuery<TrackingEntry[]>({
    queryKey: ["tracking", orderId],
    queryFn: async () => {
      const token = getAccessToken();
      const res = await fetch(`/api/orders/${orderId}/tracking`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to load tracking");
      return res.json();
    },
    enabled: !!orderId,
    refetchInterval: 10000,
  });
}

export default function OrderDetail() {
  const [, params] = useRoute("/orders/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id, 10) : 0;

  const { data: rawOrder, isLoading, isError, refetch } = useGetOrder(id, {
    query: { enabled: !!id, refetchInterval: 15000, queryKey: ["order", id] },
  });

  const { data: trackingLogs = [] } = useTrackingLogs(id);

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

        <div className="grid md:grid-cols-3 gap-4 md:gap-6">
          {/* Left column — full width on mobile, 2/3 on desktop */}
          <div className="md:col-span-2 space-y-4 md:space-y-6 order-2 md:order-1">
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

            {/* Live Tracking Timeline + Map */}
            {(trackingLogs.length > 0 || order.transporterId) && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-primary" /> Live Tracking
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      Auto-refreshes every 10s
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* ── Progress bar ── */}
                  <div className="relative flex items-start justify-between">
                    {/* connecting line */}
                    <div className="absolute top-4 left-4 right-4 h-0.5 bg-border" />
                    <div
                      className="absolute top-4 left-4 h-0.5 bg-primary transition-all duration-500"
                      style={{
                        width: `${(STATUS_RANK[order.currentStatus ?? "pending"] ?? 0) / (TRACKING_STEPS.length - 1) * 100}%`,
                      }}
                    />
                    {TRACKING_STEPS.map((step, idx) => {
                      const currentRank = STATUS_RANK[order.currentStatus ?? "pending"] ?? 0;
                      const done = idx <= currentRank;
                      const active = idx === currentRank;
                      const Icon = step.icon;
                      return (
                        <div key={step.key} className="relative flex flex-col items-center flex-1 z-10">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                            done ? "bg-primary text-primary-foreground shadow-md" : "bg-muted text-muted-foreground border-2 border-border"
                          } ${active ? "ring-2 ring-primary ring-offset-2" : ""}`}>
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <span className={`mt-1.5 text-[10px] text-center leading-tight max-w-[60px] ${
                            done ? "text-primary font-semibold" : "text-muted-foreground"
                          }`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* ── Live map ── */}
                  {trackingLogs[0]?.latitude && trackingLogs[0]?.longitude ? (
                    <OsmMap
                      markers={[{
                        lat: trackingLogs[0].latitude,
                        lng: trackingLogs[0].longitude,
                        label: `${order.transporter?.username ?? "Transporter"} — ${trackingLogs[0].currentLocationName ?? "In transit"}`,
                        color: "orange",
                      }]}
                      zoom={13}
                      height="260px"
                    />
                  ) : (
                    <div className="rounded-lg bg-muted/30 border border-dashed p-4 text-center text-sm text-muted-foreground">
                      <MapPin className="h-5 w-5 mx-auto mb-1 opacity-40" />
                      Waiting for transporter to share GPS location
                    </div>
                  )}

                  {/* ── Latest location info ── */}
                  {trackingLogs[0] && (
                    <div className="rounded-lg bg-muted/40 p-3">
                      <p className="text-xs font-medium text-muted-foreground mb-1">Current Location</p>
                      <p className="text-sm font-semibold flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                        {trackingLogs[0].currentLocationName || "Location name not provided"}
                      </p>
                      {trackingLogs[0].latitude && trackingLogs[0].longitude && (
                        <p className="text-xs text-muted-foreground mt-0.5 ml-5">
                          {trackingLogs[0].latitude.toFixed(5)}, {trackingLogs[0].longitude.toFixed(5)}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1 ml-5">
                        Last updated {format(new Date(trackingLogs[0].updatedAt), "h:mm a, MMM d")}
                      </p>
                    </div>
                  )}

                  {/* ── History log ── */}
                  {trackingLogs.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">History</p>
                      <div className="space-y-2">
                        {trackingLogs.map((log, i) => (
                          <div key={log.id} className="flex gap-3 items-start">
                            <div className={`h-2 w-2 rounded-full mt-1.5 flex-shrink-0 ${i === 0 ? "bg-primary" : "bg-border"}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-medium capitalize">{log.status.replace(/_/g, " ")}</span>
                                {log.currentLocationName && (
                                  <span className="text-xs text-muted-foreground truncate">— {log.currentLocationName}</span>
                                )}
                              </div>
                              {log.notes && <p className="text-xs text-muted-foreground mt-0.5">{log.notes}</p>}
                              <p className="text-[10px] text-muted-foreground mt-0.5">
                                {format(new Date(log.updatedAt), "h:mm a, MMM d, yyyy")}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right column — shows first on mobile (summary + farmer) */}
          <div className="space-y-4 md:space-y-6 order-1 md:order-2">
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
