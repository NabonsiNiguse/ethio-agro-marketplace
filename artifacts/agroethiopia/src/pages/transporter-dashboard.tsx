import { useGetTransportDashboard, useListOrders, useUpdateOrderStatus, getListOrdersQueryKey, getGetTransportDashboardQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Truck, Package, CheckCircle, Clock } from "lucide-react";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function TransporterDashboard() {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading } = useGetTransportDashboard();
  const { data: ordersData, isLoading: ordersLoading } = useListOrders();
  const updateStatus = useUpdateOrderStatus();

  const handleUpdateStatus = (id: number, status: "in_transit" | "delivered") => {
    updateStatus.mutate({ id, data: { status } }, {
      onSuccess: () => {
        toast.success(`Order marked as ${status.replace('_', ' ')}`);
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTransportDashboardQueryKey() });
      }
    });
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <h1 className="text-3xl font-bold tracking-tight mb-8">Transporter Dashboard</h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-primary/10 text-primary rounded-lg">
                <Truck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Assigned</p>
                <h3 className="text-2xl font-bold">{statsLoading ? <Skeleton className="h-8 w-12" /> : stats?.totalAssigned || 0}</h3>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-orange-500/10 text-orange-600 rounded-lg">
                <Clock className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">In Transit</p>
                <h3 className="text-2xl font-bold">{statsLoading ? <Skeleton className="h-8 w-12" /> : stats?.inTransit || 0}</h3>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-green-500/10 text-green-600 rounded-lg">
                <CheckCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Delivered</p>
                <h3 className="text-2xl font-bold">{statsLoading ? <Skeleton className="h-8 w-12" /> : stats?.delivered || 0}</h3>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-slate-500/10 text-slate-600 rounded-lg">
                <Package className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Action</p>
                <h3 className="text-2xl font-bold">{statsLoading ? <Skeleton className="h-8 w-12" /> : stats?.pending || 0}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        <h2 className="text-2xl font-semibold mb-6">Active Deliveries</h2>
        
        {ordersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : !ordersData?.orders.length ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <Truck className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No active deliveries</h3>
            <p className="text-muted-foreground">Orders assigned to you will appear here.</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {ordersData.orders.map((order, i) => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2 bg-muted/30">
                    <CardTitle className="text-base font-semibold">Delivery #{order.id}</CardTitle>
                    <OrderStatusBadge status={order.status} />
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-4 relative">
                        <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-border z-0"></div>
                        <div className="flex gap-4 relative z-10">
                          <div className="mt-0.5 h-6 w-6 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center flex-shrink-0">
                            <span className="w-2 h-2 rounded-full bg-primary"></span>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground font-medium">Pickup from Farmer</p>
                            <p className="font-semibold">{order.farmer.username}</p>
                            <p className="text-sm">{order.farmer.location || "Location not provided"}</p>
                          </div>
                        </div>
                        <div className="flex gap-4 relative z-10">
                          <div className="mt-0.5 h-6 w-6 rounded-full bg-orange-500/20 border-2 border-orange-500 flex items-center justify-center flex-shrink-0">
                            <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground font-medium">Deliver to Buyer</p>
                            <p className="font-semibold">{order.buyer.username}</p>
                            <p className="text-sm">{order.deliveryAddress || "Address not provided"}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Package Details</p>
                          <p className="font-medium">{order.product.name} ({order.quantity} {order.product.unit})</p>
                        </div>
                        
                        <div className="flex gap-3 mt-4 pt-4 border-t">
                          {order.status === "assigned" && (
                            <Button 
                              className="flex-1" 
                              onClick={() => handleUpdateStatus(order.id, "in_transit")}
                              disabled={updateStatus.isPending}
                            >
                              Mark In Transit
                            </Button>
                          )}
                          {order.status === "in_transit" && (
                            <Button 
                              className="flex-1 bg-green-600 hover:bg-green-700 text-white" 
                              onClick={() => handleUpdateStatus(order.id, "delivered")}
                              disabled={updateStatus.isPending}
                            >
                              Confirm Delivered
                            </Button>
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
