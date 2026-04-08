import {
  useGetTransportDashboard, useListOrders, useUpdateOrderStatus,
  getListOrdersQueryKey, getGetTransportDashboardQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Truck, Package, CheckCircle, Clock, MapPin, AlertCircle, ShieldCheck } from "lucide-react";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format } from "date-fns";

// Extended order type that includes transport fee fields from our schema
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

export default function TransporterDashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading, isError: statsError } = useGetTransportDashboard();
  const { data: ordersData, isLoading: ordersLoading, isError: ordersError, refetch } = useListOrders();
  const updateStatus = useUpdateOrderStatus();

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
    { label: "Total Assigned", value: stats?.totalAssigned, icon: Truck, color: "text-primary", bg: "bg-primary/10" },
    { label: "In Transit", value: stats?.inTransit, icon: Clock, color: "text-orange-600", bg: "bg-orange-500/10" },
    { label: "Delivered", value: stats?.delivered, icon: CheckCircle, color: "text-green-600", bg: "bg-green-500/10" },
    { label: "Pending Action", value: stats?.pending, icon: Package, color: "text-slate-600", bg: "bg-slate-500/10" },
  ];

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <h1 className="text-3xl font-bold tracking-tight mb-8">Transporter Dashboard</h1>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statCards.map(({ label, value, icon: Icon, color, bg }) => (
            <Card key={label}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className={`p-3 ${bg} ${color} rounded-lg flex-shrink-0`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <h3 className="text-2xl font-bold">
                    {statsLoading ? <Skeleton className="h-7 w-10 mt-0.5" /> : (value ?? 0)}
                  </h3>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {statsError && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>Failed to load dashboard stats.</AlertDescription>
          </Alert>
        )}

        <h2 className="text-xl font-semibold mb-5">Active Deliveries</h2>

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

                  <CardContent className="p-5">
                    <div className="grid md:grid-cols-3 gap-6">
                      {/* Route */}
                      <div className="space-y-3 relative md:col-span-1">
                        <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-border" />
                        <div className="flex gap-3 relative">
                          <div className="h-6 w-6 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center flex-shrink-0 z-10">
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-medium">Pickup</p>
                            <p className="font-semibold text-sm">{order.farmer.username}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {order.farmer.location || "Location not set"}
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
                              <MapPin className="h-3 w-3" />
                              {order.deliveryAddress || order.buyer.location || "Address not provided"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Package info */}
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground font-medium">Package</p>
                        <p className="font-semibold text-sm">{order.product.name}</p>
                        <p className="text-sm text-muted-foreground">{order.quantity} {order.product.unit}</p>
                        <p className="text-sm font-medium">{order.totalPrice.toLocaleString()} ETB</p>
                      </div>

                      {/* Transport fee + actions */}
                      <div className="flex flex-col justify-between gap-4">
                        {/* Transport fee — regulated, read-only */}
                        {order.transportFee != null ? (
                          <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-3">
                            <div className="flex items-center gap-1.5 mb-1">
                              <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
                              <span className="text-xs font-medium text-green-700 dark:text-green-400">Regulated Transport Fee</span>
                            </div>
                            <p className="text-lg font-bold text-green-700 dark:text-green-400">
                              {order.transportFee.toLocaleString()} ETB
                            </p>
                            {order.estimatedDistanceKm != null && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                ~{order.estimatedDistanceKm} km distance
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                            Transport fee calculated on assignment
                          </div>
                        )}

                        {/* Action buttons with confirmation */}
                        <div className="flex gap-2">
                          {order.status === "assigned" && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button className="flex-1" disabled={updateStatus.isPending}>
                                  Mark In Transit
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Start delivery?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Confirm you have picked up the package from {order.farmer.username} and are now in transit to {order.buyer.username}.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleUpdateStatus(order.id, "in_transit")}>
                                    Confirm Pickup
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          {order.status === "in_transit" && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white" disabled={updateStatus.isPending}>
                                  Confirm Delivered
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Confirm delivery?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Confirm that you have successfully delivered the package to {order.buyer.username}. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-green-600 hover:bg-green-700"
                                    onClick={() => handleUpdateStatus(order.id, "delivered")}
                                  >
                                    Confirm Delivery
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
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
