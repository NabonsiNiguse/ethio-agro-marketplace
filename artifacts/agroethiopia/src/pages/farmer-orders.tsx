import { useState } from "react";
import { useListOrders, useUpdateOrderStatus, useAssignTransporter, getListOrdersQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { ShoppingBag, MapPin, Truck } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { getAccessToken } from "@/lib/auth";

interface Transporter { id: number; username: string; location: string | null; }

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
      onSuccess: () => { toast.success("Order confirmed"); queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() }); },
      onError: (err: any) => toast.error(err?.data?.error || "Failed to confirm order"),
    });
  };

  const handleCancel = (id: number) => {
    updateStatus.mutate({ id, data: { status: "cancelled" } }, {
      onSuccess: () => { toast.success("Order cancelled"); queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() }); },
      onError: (err: any) => toast.error(err?.data?.error || "Failed to cancel order"),
    });
  };

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrderId || !selectedTransporterId) return;
    assignTransporter.mutate({ id: assignOrderId, data: { transporterId: parseInt(selectedTransporterId, 10) } }, {
      onSuccess: () => {
        toast.success("Transporter assigned");
        setAssignOrderId(null); setSelectedTransporterId("");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: (err: any) => toast.error(err?.data?.error || "Failed to assign transporter"),
    });
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight mb-6 flex items-center gap-2">
          <ShoppingBag className="h-6 w-6 text-primary" /> Manage Orders
        </h1>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}
          </div>
        ) : !ordersData?.orders.length ? (
          <div className="text-center py-16 bg-muted/20 rounded-2xl border border-dashed">
            <ShoppingBag className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
            <h3 className="font-semibold mb-1">No orders received</h3>
            <p className="text-sm text-muted-foreground">When buyers order your products, they will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {ordersData.orders.map((order, i) => (
              <motion.div key={order.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: i * 0.04 }}>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between py-3 px-4 bg-muted/20 border-b">
                    <CardTitle className="text-sm font-semibold">Order #{order.id}</CardTitle>
                    <OrderStatusBadge status={order.status} />
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    {/* Product + buyer row */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground mb-0.5">Product</p>
                        <p className="font-medium text-sm line-clamp-1">{order.product.name}</p>
                        <p className="text-xs text-muted-foreground">{order.quantity} {order.product.unit}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-0.5">Buyer</p>
                        <p className="font-medium text-sm line-clamp-1">{order.buyer.username}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1">{order.deliveryAddress || "No address"}</p>
                      </div>
                    </div>

                    {/* Revenue + date */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div>
                        <p className="text-xs text-muted-foreground">Revenue</p>
                        <p className="font-bold text-primary">{order.totalPrice.toLocaleString()} ETB</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{format(new Date(order.createdAt), "MMM d, yyyy")}</p>
                    </div>

                    {/* Transporter info */}
                    {order.transporter && (
                      <div className="flex items-center gap-2 pt-2 border-t text-xs text-muted-foreground">
                        <Truck className="h-3.5 w-3.5 flex-shrink-0" />
                        <span>{order.transporter.username}</span>
                        {order.transporter.location && (
                          <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" />{order.transporter.location}</span>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-1 flex-wrap">
                      {order.status === "pending" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => handleCancel(order.id)} disabled={updateStatus.isPending}
                            className="flex-1 text-destructive hover:bg-destructive hover:text-destructive-foreground">
                            Cancel
                          </Button>
                          <Button size="sm" onClick={() => handleConfirm(order.id)} disabled={updateStatus.isPending} className="flex-1">
                            Confirm
                          </Button>
                        </>
                      )}
                      {order.status === "confirmed" && (
                        <Dialog open={assignOrderId === order.id} onOpenChange={(open) => { if (!open) { setAssignOrderId(null); setSelectedTransporterId(""); } }}>
                          <DialogTrigger asChild>
                            <Button size="sm" variant="secondary" className="w-full" onClick={() => setAssignOrderId(order.id)}>
                              Assign Transporter
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-sm mx-4">
                            <DialogHeader><DialogTitle>Assign Transporter — Order #{order.id}</DialogTitle></DialogHeader>
                            <form onSubmit={handleAssign} className="space-y-4 pt-2">
                              {transporters.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No transporters registered yet.</p>
                              ) : (
                                <Select value={selectedTransporterId} onValueChange={setSelectedTransporterId}>
                                  <SelectTrigger><SelectValue placeholder="Choose a transporter..." /></SelectTrigger>
                                  <SelectContent>
                                    {transporters.map((t) => (
                                      <SelectItem key={t.id} value={String(t.id)}>
                                        {t.username}{t.location ? ` — ${t.location}` : ""}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                              <DialogFooter className="flex-row gap-2">
                                <Button type="button" variant="outline" className="flex-1" onClick={() => { setAssignOrderId(null); setSelectedTransporterId(""); }}>Cancel</Button>
                                <Button type="submit" className="flex-1" disabled={assignTransporter.isPending || !selectedTransporterId || transporters.length === 0}>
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
