import { useState } from "react";
import { useListOrders, useUpdateOrderStatus, useAssignTransporter, getListOrdersQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function FarmerOrders() {
  const queryClient = useQueryClient();
  const [assignOrderId, setAssignOrderId] = useState<number | null>(null);
  const [transporterId, setTransporterId] = useState("");

  const { data: ordersData, isLoading } = useListOrders();
  const updateStatus = useUpdateOrderStatus();
  const assignTransporter = useAssignTransporter();

  const handleConfirm = (id: number) => {
    updateStatus.mutate({ id, data: { status: "confirmed" } }, {
      onSuccess: () => {
        toast.success("Order confirmed");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      }
    });
  };

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrderId || !transporterId) return;

    assignTransporter.mutate({ id: assignOrderId, data: { transporterId: parseInt(transporterId, 10) } }, {
      onSuccess: () => {
        toast.success("Transporter assigned successfully");
        setAssignOrderId(null);
        setTransporterId("");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      }
    });
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <h1 className="text-3xl font-bold tracking-tight mb-8">Manage Orders</h1>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-40 w-full rounded-xl" />
            ))}
          </div>
        ) : !ordersData?.orders.length ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <h3 className="text-xl font-semibold mb-2">No orders received</h3>
            <p className="text-muted-foreground">When buyers order your products, they will appear here.</p>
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
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-base font-semibold">Order #{order.id}</CardTitle>
                    <OrderStatusBadge status={order.status} />
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Product</p>
                        <p className="font-medium">{order.product.name}</p>
                        <p className="text-sm">{order.quantity} {order.product.unit}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Buyer</p>
                        <p className="font-medium">{order.buyer.username}</p>
                        <p className="text-sm">{order.deliveryAddress || "No address"}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Revenue</p>
                        <p className="font-bold text-primary text-lg">{order.totalPrice.toLocaleString()} ETB</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(order.createdAt), "MMM d, yyyy")}</p>
                      </div>
                    </div>
                    
                    <div className="mt-6 pt-4 border-t flex justify-end gap-3">
                      {order.status === "pending" && (
                        <Button 
                          onClick={() => handleConfirm(order.id)}
                          disabled={updateStatus.isPending}
                        >
                          Confirm Order
                        </Button>
                      )}
                      
                      {order.status === "confirmed" && (
                        <Dialog open={assignOrderId === order.id} onOpenChange={(open) => !open && setAssignOrderId(null)}>
                          <DialogTrigger asChild>
                            <Button variant="secondary" onClick={() => setAssignOrderId(order.id)}>Assign Transporter</Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Assign Transporter</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleAssign} className="space-y-4 pt-4">
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Transporter ID</label>
                                <Input 
                                  type="number" 
                                  placeholder="Enter Transporter ID" 
                                  value={transporterId} 
                                  onChange={(e) => setTransporterId(e.target.value)}
                                  required
                                />
                              </div>
                              <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setAssignOrderId(null)}>Cancel</Button>
                                <Button type="submit" disabled={assignTransporter.isPending}>Assign</Button>
                              </DialogFooter>
                            </form>
                          </DialogContent>
                        </Dialog>
                      )}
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
