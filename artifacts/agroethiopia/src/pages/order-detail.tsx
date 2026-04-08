import { useRoute, Link, useLocation } from "wouter";
import { useGetOrder, useCreateOrGetChatRoom } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, MapPin, Calendar, Truck, Package, User } from "lucide-react";
import { format } from "date-fns";
import { OrderStatusBadge } from "@/components/order-status-badge";

export default function OrderDetail() {
  const [, params] = useRoute("/orders/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id, 10) : 0;

  const { data: order, isLoading } = useGetOrder(id, {
    query: { enabled: !!id }
  });

  const createChat = useCreateOrGetChatRoom();

  const handleMessageFarmer = () => {
    if (!order) return;
    createChat.mutate({ data: { otherUserId: order.farmerId } }, {
      onSuccess: (room) => {
        setLocation(`/chat/${room.id}`);
      }
    });
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <Skeleton className="h-8 w-32 mb-8" />
          <Skeleton className="h-12 w-1/2 mb-8" />
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!order) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-24 text-center">
          <h2 className="text-2xl font-bold mb-4">Order not found</h2>
          <Link href="/orders"><Button>Back to Orders</Button></Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Link href="/orders" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">Order #{order.id}</h1>
            <p className="text-muted-foreground">
              Placed on {format(new Date(order.createdAt), "MMMM d, yyyy 'at' h:mm a")}
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Package className="h-5 w-5" /> Product Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 items-center">
                  <div className="w-24 h-24 bg-muted rounded-md overflow-hidden flex-shrink-0">
                    {order.product.imageUrl ? (
                      <img src={order.product.imageUrl} alt={order.product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">No image</div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg">{order.product.name}</h3>
                    <p className="text-muted-foreground">Quantity: {order.quantity} {order.product.unit}</p>
                    <p className="font-medium mt-2">{order.totalPrice.toLocaleString()} ETB</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Truck className="h-5 w-5" /> Delivery Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Delivery Address</h4>
                  <p>{order.deliveryAddress || "No address provided"}</p>
                </div>
                {order.notes && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Order Notes</h4>
                    <p className="text-sm">{order.notes}</p>
                  </div>
                )}
                {order.transporter && (
                  <div className="pt-4 border-t mt-4">
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Assigned Transporter</h4>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary font-bold">
                        {order.transporter.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{order.transporter.username}</p>
                        {order.transporter.location && <p className="text-xs text-muted-foreground">{order.transporter.location}</p>}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="h-5 w-5" /> Farmer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                    {order.farmer.username.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium">{order.farmer.username}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {order.farmer.location || "Location unverified"}
                    </p>
                  </div>
                </div>
                <Button 
                  className="w-full gap-2" 
                  variant="outline" 
                  onClick={handleMessageFarmer}
                  disabled={createChat.isPending}
                >
                  <MessageSquare className="h-4 w-4" />
                  Chat with Farmer
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{order.totalPrice.toLocaleString()} ETB</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
                  <span>Calculated later</span>
                </div>
                <div className="pt-2 border-t mt-2 flex justify-between font-bold">
                  <span>Total</span>
                  <span className="text-primary">{order.totalPrice.toLocaleString()} ETB</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
