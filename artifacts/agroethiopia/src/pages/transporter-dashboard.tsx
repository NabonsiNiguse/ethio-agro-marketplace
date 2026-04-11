import {
  useGetTransportDashboard, useListOrders, useUpdateOrderStatus,
  getListOrdersQueryKey, getGetTransportDashboardQueryKey,
} from "@workspace/api-client-react";
import { useState } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Truck, Package, CheckCircle, Clock, MapPin, AlertCircle, ShieldCheck, Navigation } from "lucide-react";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { getAccessToken } from "@/lib/auth";

type TrackingStatus = "pending" | "picked_up" | "in_transit" | "delivered";

interface OrderWithFee {
  id: number;
  status: string;
  quantity: number;
  totalPrice: number;
  deliveryAddress: string | null;
  transportFee?: number | null;
  estimatedDistanceKm?: number | null;
  createdAt: string | Date;
  farmer: { username: string; location: string | null };
  buyer: { username: string; location: string | null };
  product: { name: string; unit: string; imageUrl: string | null };
}

async function postTracking(orderId: number, payload: {
  status: TrackingStatus;
  currentLocationName?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}) {
  const token = getAccessToken();
  const res = await fetch(`/api/orders/${orderId}/tracking`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as any).error ?? "Failed to update tracking");
  }
  return res.json();
}

export default function TransporterDashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading, isError: statsError } = useGetTransportDashboard();
  const { data: ordersData, isLoading: ordersLoading, isError: ordersError, refetch } = useListOrders();
  const updateStatus = useUpdateOrderStatus();

  // Tracking update dialog state
  const [trackingOrderId, setTrackingOrderId] = useState<number | null>(null);
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>("in_transit");
  const [locationName, setLocationName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [trackingNotes, setTrackingNotes] = useState("");
  const [trackingPending, setTrackingPending] = useState(false);

  const openTracking = (orderId: number, currentStatus: string) => {
    setTrackingOrderId(orderId);
    // Pre-select a sensible default based on current order status
    setTrackingStatus(currentStatus === "assigned" ? "picked_up" : "in_transit");
    setLocationName("");
    setLatitude("");
    setLongitude("");
    setTrackingNotes("");
  };

  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(7));
        setLongitude(pos.coords.longitude.toFixed(7));
        toast.success("GPS coordinates captured");
      },
      () => toast.error("Could not get GPS location — enter manually"),
    );
  };

  const handleSubmitTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingOrderId) return;
    setTrackingPending(true);
    try {
      await postTracking(trackingOrderId, {
        status: trackingStatus,
        currentLocationName: locationName || undefined,
        latitude: latitude ? parseFloat(latitude) : undefined,
        longitude: longitude ? parseFloat(longitude) : undefined,
        notes: trackingNotes || undefined,
      });
      toast.success("Tracking updated");
      setTrackingOrderId(null);
      queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetTransportDashboardQueryKey() });
      queryClient.invalidateQueries({ queryKey: ["tracking", trackingOrderId] });
    } catch (err: any) {
      toast.error(err.message ?? "Failed to update tracking");
    } finally {
      setTrackingPending(false);
    }
  };

  const handleUpdateStatus = (id: number, status: "in_transit" | "delivered") => {
    updateStatus.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          toast.success(status === "in_transit" ? "Delivery started — marked in transit" : "Delivery confirmed");
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTransportDashboardQueryKey() });
        },
        onError: (err: any) => {
          toast.error(err?.data?.error ?? "Failed to update delivery status");
        },
      },
    );
  };

  const statCards = [
    { label: "Total Assigned", value: stats?.totalAssigned, icon: Truck,        color: "text-blue-400",   bg: "bg-blue-500/10"   },
    { label: "In Transit",     value: stats?.inTransit,     icon: Clock,        color: "text-orange-400", bg: "bg-orange-500/10" },
    { label: "Delivered",      value: stats?.delivered,     icon: CheckCircle,  color: "text-green-400",  bg: "bg-green-500/10"  },
    { label: "Pending Action", value: stats?.pending,       icon: Package,      color: "text-slate-400",  bg: "bg-slate-500/10"  },
  ];

  return (
    <Layout>
      {/* ── Hero header ──────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-slate-800 to-slate-700 border-b border-slate-600">
        <div className="container mx-auto px-4 py-5 max-w-6xl">
          <div className="flex items-center gap-2 mb-1">
            <Truck className="h-4 w-4 text-orange-400" />
            <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">Transporter Portal</span>
          </div>
          <h1 className="text-xl font-bold text-white mb-4">My Deliveries</h1>

          {/* Stats — 2×2 on mobile, 4-col on md+ */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {statCards.map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className={`${bg} rounded-xl p-3 border border-white/5`}>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`h-4 w-4 ${color}`} />
                  <span className="text-slate-400 text-xs truncate">{label}</span>
                </div>
                <div className="text-2xl font-bold text-white">
                  {statsLoading ? <Skeleton className="h-7 w-8 bg-slate-600" /> : (value ?? 0)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-5 max-w-6xl">
        {statsError && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>Failed to load dashboard stats.</AlertDescription>
          </Alert>
        )}

        <h2 className="text-base font-semibold mb-4">Active Deliveries</h2>

        {ordersError && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              Failed to load deliveries.
              <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>
            </AlertDescription>
          </Alert>
        )}

        {ordersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
          </div>
        ) : !ordersData?.orders.length ? (
          <div className="text-center py-20 bg-muted/20 rounded-2xl border border-dashed">
            <Truck className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
            <h3 className="font-semibold mb-1">No active deliveries</h3>
            <p className="text-sm text-muted-foreground">Orders assigned to you will appear here.</p>
          </div>
        ) : (
          <div className="grid gap-5">
            {(ordersData.orders as OrderWithFee[]).map((order, i) => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.05 }}
              >
                <Card className="overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between py-3 px-5 bg-muted/30 border-b">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-sm font-semibold">Delivery #{order.id}</CardTitle>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(order.createdAt), "MMM d, yyyy")}
                    </span>
                  </CardHeader>

                  <CardContent className="p-4">
                    {/* Route — vertical on mobile */}
                    <div className="space-y-3 relative mb-4">
                      <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-border" />
                      <div className="flex gap-3 relative">
                        <div className="h-6 w-6 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center flex-shrink-0 z-10">
                          <span className="w-2 h-2 rounded-full bg-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium">Pickup</p>
                          <p className="font-semibold text-sm">{order.farmer.username}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{order.farmer.location || "Location not set"}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-3 relative">
                        <div className="h-6 w-6 rounded-full bg-orange-500/20 border-2 border-orange-500 flex items-center justify-center flex-shrink-0 z-10">
                          <span className="w-2 h-2 rounded-full bg-orange-500" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium">Deliver to</p>
                          <p className="font-semibold text-sm">{order.buyer.username}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{order.deliveryAddress || order.buyer.location || "Address not provided"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Package + fee row */}
                    <div className="flex items-start justify-between gap-4 mb-4 pt-3 border-t">
                      <div>
                        <p className="text-xs text-muted-foreground mb-0.5">Package</p>
                        <p className="font-semibold text-sm">{order.product.name}</p>
                        <p className="text-xs text-muted-foreground">{order.quantity} {order.product.unit}</p>
                        <p className="text-sm font-medium mt-0.5">{order.totalPrice.toLocaleString()} ETB</p>
                      </div>
                      {order.transportFee != null ? (
                        <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-2.5 text-right">
                          <div className="flex items-center gap-1 justify-end mb-0.5">
                            <ShieldCheck className="h-3 w-3 text-green-600" />
                            <span className="text-[10px] font-medium text-green-700 dark:text-green-400">Fee</span>
                          </div>
                          <p className="font-bold text-green-700 dark:text-green-400 text-sm">{order.transportFee.toLocaleString()} ETB</p>
                          {order.estimatedDistanceKm != null && (
                            <p className="text-[10px] text-muted-foreground">~{order.estimatedDistanceKm} km</p>
                          )}
                        </div>
                      ) : null}
                    </div>

                    {/* Actions */}
                    <div className="space-y-2">
                      {(order.status === "assigned" || order.status === "in_transit") && (
                        <Button variant="outline" size="sm" className="w-full gap-2 border-primary/40 text-primary hover:bg-primary/5"
                          onClick={() => openTracking(order.id, order.status)}>
                          <Navigation className="h-3.5 w-3.5" /> Update Location
                        </Button>
                      )}
                      {order.status === "assigned" && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button className="w-full" disabled={updateStatus.isPending}>Mark In Transit</Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="max-w-sm mx-4">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Start delivery?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Confirm you have picked up from {order.farmer.username} and are heading to {order.buyer.username}.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleUpdateStatus(order.id, "in_transit")}>Confirm Pickup</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      {order.status === "in_transit" && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button className="w-full bg-green-600 hover:bg-green-700 text-white" disabled={updateStatus.isPending}>
                              Confirm Delivered
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="max-w-sm mx-4">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Confirm delivery?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Confirm you delivered to {order.buyer.username}. This cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction className="bg-green-600 hover:bg-green-700" onClick={() => handleUpdateStatus(order.id, "delivered")}>
                                Confirm
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      {order.status === "delivered" && (
                        <Badge className="bg-green-100 text-green-800 border-none w-full justify-center py-2">
                          <CheckCircle className="h-3.5 w-3.5 mr-1.5" /> Delivered
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* GPS / Location Update Dialog */}
      <Dialog open={trackingOrderId !== null} onOpenChange={(open) => { if (!open) setTrackingOrderId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-primary" />
              Update Delivery Location
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitTracking} className="space-y-4 pt-2">
            {/* Status */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Delivery Status</label>
              <Select value={trackingStatus} onValueChange={(v) => setTrackingStatus(v as TrackingStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending (Assigned, not yet picked up)</SelectItem>
                  <SelectItem value="picked_up">Picked Up</SelectItem>
                  <SelectItem value="in_transit">In Transit</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Location name */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Current City / Location</label>
              <Input
                placeholder="e.g. Addis Ababa, Bole District"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
            </div>

            {/* GPS coordinates */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">GPS Coordinates</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1.5 text-xs"
                  onClick={handleGetGPS}
                >
                  <Navigation className="h-3 w-3" />
                  Share GPS Location
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Input
                    placeholder="Latitude"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                  />
                  <p className="text-[10px] text-muted-foreground mt-0.5">e.g. 9.0320</p>
                </div>
                <div>
                  <Input
                    placeholder="Longitude"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                  />
                  <p className="text-[10px] text-muted-foreground mt-0.5">e.g. 38.7469</p>
                </div>
              </div>
              {latitude && longitude && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}&zoom=14`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <MapPin className="h-3 w-3" /> Verify on map ↗
                </a>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Notes (Optional)</label>
              <Input
                placeholder="e.g. Delayed due to traffic on Bole Road"
                value={trackingNotes}
                onChange={(e) => setTrackingNotes(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setTrackingOrderId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={trackingPending} className="gap-2">
                {trackingPending ? (
                  <span className="animate-spin h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                {trackingPending ? "Updating..." : "Update"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
