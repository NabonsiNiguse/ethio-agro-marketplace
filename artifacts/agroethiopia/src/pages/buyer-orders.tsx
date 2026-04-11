import { Link } from "wouter";
import { useListOrders } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ShoppingBag, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { motion } from "framer-motion";

export default function BuyerOrders() {
  const { data: ordersData, isLoading } = useListOrders();

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight mb-6 flex items-center gap-2">
          <ShoppingBag className="h-6 w-6 text-primary" />
          My Orders
        </h1>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : !ordersData?.orders.length ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No orders yet</h3>
            <p className="text-muted-foreground mb-6">You haven't placed any orders. Discover fresh produce from farmers.</p>
            <Link href="/" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2">
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {ordersData.orders.map((order, i) => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <Link href={`/orders/${order.id}`}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer group shadow-sm">
                    <CardContent className="p-0 flex flex-row">
                      {/* Thumbnail — fixed small size on mobile */}
                      <div className="w-24 h-24 sm:w-40 sm:h-auto flex-shrink-0 bg-muted relative">
                        {order.product.imageUrl ? (
                          <img src={order.product.imageUrl} alt={order.product.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No img</div>
                        )}
                      </div>
                      <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between min-w-0">
                        <div>
                          <div className="flex justify-between items-start gap-2 mb-1">
                            <h3 className="font-semibold text-sm sm:text-base line-clamp-1 group-hover:text-primary transition-colors">
                              {order.product.name}
                            </h3>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <div className="text-muted-foreground text-xs space-y-0.5">
                            <p>#{order.id} · {format(new Date(order.createdAt), "MMM d, yyyy")}</p>
                            <p className="line-clamp-1">Farmer: {order.farmer.username}</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-2 pt-2 border-t">
                          <span className="font-semibold text-sm">{order.totalPrice.toLocaleString()} ETB</span>
                          <div className="text-primary flex items-center gap-1 text-xs font-medium">
                            Details <ArrowRight className="h-3.5 w-3.5" />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
