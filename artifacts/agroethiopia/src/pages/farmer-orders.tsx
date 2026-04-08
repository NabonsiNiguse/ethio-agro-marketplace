import { useState } from "react";
import { useListOrders, useUpdateOrderStatus, useAssignTransporter, getListOrdersQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { getAccessToken } from "@/lib/auth";

interface Transporter {
  id: number;
  username: string;
  location: string | null;
}

function useTransporters() {
  return useQuery<Transporter[]>({
    queryKey: ["transporters"],
    queryFn: async () => {
      const token = getAccessToken();
      const res = await fetch("/api/users/transporters", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to fetch transporters");
      return res.json();
    },
  });
}

export default function FarmerOrders() {
  const queryClient = useQueryClient();
  const [assignOrderId, setAssignOrderId] = useState<number | null>(null);
  const [selectedTransporterId, setSelectedTransporterId] = useState<string>("");

  const { data: ordersData, isLoading } = useListOrders();
  const { data: transporters = [] } = useTransporters();
  const updateStatus = useUpdateOrderStatus();
  const assignTransporter = useAssignTransporter();

  const handleConfirm = (id: number) => {
    updateStatus.mutate({ id, data: { status: "confirmed" } }, {
      onSuccess: () => {
        toast.success("Order confirmed");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: (err: any) => {
        toast.error(err?.data?.error || "Failed to confirm order");
      }
    });
  };

  const handleCancel = (id: number) => {
    updateStatus.mutate({ id, data: { status: "cancelled" } }, {
      onSuccess: () => {
        toast.success("Order cancelled");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: (err: any) => {
        toast.error(err?.data?.error || "Failed to cancel order");
      }
    });
  };

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrderId || !selectedTransporterId) return;

    assignTransporter.mutate({ id: assignOrderId, data: { transporterId: parseInt(selectedTransporterId, 10) } }, {
      onSuccess: () => {
        toast.success("Transporter assigned successfully");
        setAssignOrderId(null);
        setSelectedTransporterId("");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: (err: any) => {
        toast.error(err?.data?.error || "Failed to assign transporter");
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

                    {order.transporter && (
                      <div className="mt-4 pt-4 border-t">
                        <p className="text-sm text-muted-foreground mb-1">Assigned Transporter</p>
                        <p className="font-medium">{order.transporter.username}</p>
                        {order.transporter.location && (
                          <p className="text-sm text-muted-foreground">{order.transporter.location}</p>
                        )}
                      </div>
                    )}
                    
                    <div className="mt-6 pt-4 border-t flex justify-end gap-3 flex-wrap">
                      {order.status === "pending" && (
                        <>
                          <Button
                            variant="outline"
                            onClick={() => handleCancel(order.id)}
                            disabled={updateStatus.isPending}
                            className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                          >
                            Cancel Order
                          </Button>
                          <Button 
                            onClick={() => handleConfirm(order.id)}
                            disabled={updateStatus.isPending}
                          >
                            Confirm Order
                          </Button>
                        </>
                      )}
                      
                      {order.status === "confirmed" && (
                        <Dialog open={assignOrderId === order.id} onOpenChange={(open) => {
                          if (!open) { setAssignOrderId(null); setSelectedTransporterId(""); }
                        }}>
                          <DialogTrigger asChild>
                            <Button variant="secondary" onClick={() => setAssignOrderId(order.id)}>
                              Assign Transporter
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Assign Transporter to Order #{order.id}</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleAssign} className="space-y-4 pt-4">
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Select Transporter</label>
                                {transporters.length === 0 ? (
                                  <p className="text-sm text-muted-foreground py-2">
                                    No transporters available. Transporters need to register first.
                                  </p>
                                ) : (
                                  <Select value={selectedTransporterId} onValueChange={setSelectedTransporterId} required>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Choose a transporter..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {transporters.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>
                                          {t.username}{t.location ? ` — ${t.location}` : ""}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </div>
                              <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => { setAssignOrderId(null); setSelectedTransporterId(""); }}>
                                  Cancel
                                </Button>
                                <Button type="submit" disabled={assignTransporter.isPending || !selectedTransporterId || transporters.length === 0}>
                                  {assignTransporter.isPending ? "Assigning..." : "Assign"}
                                </Button>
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
