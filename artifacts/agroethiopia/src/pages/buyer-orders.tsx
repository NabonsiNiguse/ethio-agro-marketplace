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
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <h1 className="text-3xl font-bold tracking-tight mb-8 flex items-center gap-2">
          <ShoppingBag className="h-8 w-8 text-primary" />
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
                    <CardContent className="p-0 flex flex-col sm:flex-row">
                      <div className="w-full sm:w-48 h-48 sm:h-auto bg-muted relative">
                        {order.product.imageUrl ? (
                          <img 
                            src={order.product.imageUrl} 
                            alt={order.product.name} 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            No image
                          </div>
                        )}
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-semibold text-xl group-hover:text-primary transition-colors">
                              {order.product.name}
                            </h3>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <div className="text-muted-foreground text-sm space-y-1 mb-4">
                            <p>Order #{order.id} • {format(new Date(order.createdAt), "MMM d, yyyy")}</p>
                            <p>Farmer: {order.farmer.username}</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-4 pt-4 border-t">
                          <div className="font-medium">
                            <span className="text-muted-foreground mr-2">Total:</span>
                            {order.totalPrice.toLocaleString()} ETB
                          </div>
                          <div className="text-primary flex items-center gap-1 text-sm font-medium">
                            View Details <ArrowRight className="h-4 w-4" />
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
