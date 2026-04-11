import { Link, useLocation } from "wouter";
import { useGetMyProducts, useDeleteProduct, getGetMyProductsQueryKey, useListOrders } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  PlusCircle, Pencil, Trash2, Package, MapPin,
  ShoppingBag, TrendingUp, Leaf, ArrowRight,
} from "lucide-react";
import { motion } from "framer-motion";

export default function FarmerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  if (user && user.role !== "farmer") {
    if ((user.role as string) === "transporter") setLocation("/transporter/dashboard");
    else if ((user.role as string) === "admin") setLocation("/admin/dashboard");
    else setLocation("/buyer/dashboard");
    return null;
  }

  const { data: productsData, isLoading } = useGetMyProducts({ limit: 100 });
  const { data: ordersData } = useListOrders();
  const deleteMutation = useDeleteProduct();

  const handleDelete = (id: number) => {
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Product deleted" });
        queryClient.invalidateQueries({ queryKey: getGetMyProductsQueryKey() });
      },
      onError: () => toast({ variant: "destructive", title: "Failed to delete product" }),
    });
  };

  const totalRevenue = ordersData?.orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalPrice, 0) ?? 0;

  const pendingOrders = ordersData?.orders.filter((o) => o.status === "pending").length ?? 0;

  return (
    <Layout>
      {/* ── Hero banner ─────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary/90 to-primary/60">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-10"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1595806497746-8153c30dcba5?w=1200&q=80')" }}
        />
        <div className="relative container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Leaf className="h-5 w-5 text-white/80" />
                <span className="text-white/70 text-sm font-medium">Farmer Portal</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">
                Welcome back, {user?.username} 👋
              </h1>
              <p className="text-white/70 text-sm">Manage your listings and track your sales</p>
            </div>
            <Link href="/farmer/products/new">
              <Button className="bg-white text-primary hover:bg-white/90 gap-2 font-semibold shadow-lg w-full sm:w-auto">
                <PlusCircle className="h-4 w-4" /> Add New Product
              </Button>
            </Link>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mt-6">
            {[
              { label: "Listings", value: productsData?.total ?? 0, icon: Package, color: "text-emerald-300" },
              { label: "Orders", value: ordersData?.total ?? 0, icon: ShoppingBag, color: "text-sky-300" },
              { label: "Pending", value: pendingOrders, icon: TrendingUp, color: "text-amber-300" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-3 text-center border border-white/20">
                <Icon className={`h-5 w-5 mx-auto mb-1 ${color}`} />
                <div className="text-2xl font-bold text-white">{isLoading ? "—" : value}</div>
                <div className="text-xs text-white/60">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Quick actions ────────────────────────────────────────────────── */}
      <div className="bg-muted/30 border-b">
        <div className="container mx-auto px-4 py-3 max-w-6xl flex items-center gap-3 overflow-x-auto">
          <Link href="/farmer/products/new">
            <Button variant="outline" size="sm" className="gap-1.5 whitespace-nowrap">
              <PlusCircle className="h-3.5 w-3.5" /> New Listing
            </Button>
          </Link>
          <Link href="/farmer/orders">
            <Button variant="outline" size="sm" className="gap-1.5 whitespace-nowrap">
              <ShoppingBag className="h-3.5 w-3.5" /> View Orders
              {pendingOrders > 0 && (
                <Badge className="bg-primary text-primary-foreground h-4 min-w-[1rem] px-1 text-[10px]">{pendingOrders}</Badge>
              )}
            </Button>
          </Link>
          <Link href="/chat">
            <Button variant="outline" size="sm" className="gap-1.5 whitespace-nowrap">
              Messages
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Products grid ────────────────────────────────────────────────── */}
      <div className="container mx-auto px-4 py-6 max-w-6xl flex-1">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold tracking-tight">Your Products</h2>
          {(productsData?.total ?? 0) > 0 && (
            <span className="text-sm text-muted-foreground">{productsData?.total} listing{productsData?.total !== 1 ? "s" : ""}</span>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
          </div>
        ) : !productsData?.products.length ? (
          <div className="text-center py-20 bg-muted/20 rounded-2xl border-2 border-dashed border-muted">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Package className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No products yet</h3>
            <p className="text-muted-foreground mb-6 max-w-xs mx-auto text-sm">
              Start selling directly to buyers across Ethiopia.
            </p>
            <Link href="/farmer/products/new">
              <Button className="gap-2"><PlusCircle className="h-4 w-4" /> Add your first product</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {productsData.products.map((product, i) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
              >
                <Card className="overflow-hidden flex flex-col group hover:shadow-lg hover:border-primary/40 transition-all duration-200">
                  {/* Image */}
                  <div className="aspect-[4/3] relative bg-muted overflow-hidden">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/5 to-primary/10">
                        <Package className="h-8 w-8 text-primary/30" />
                      </div>
                    )}
                    <Badge className="absolute top-2 left-2 bg-black/60 text-white border-none text-[10px] backdrop-blur-sm">
                      {product.category}
                    </Badge>
                    {product.quantity <= 0 && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="text-white text-xs font-semibold bg-red-600 px-2 py-0.5 rounded-full">Out of Stock</span>
                      </div>
                    )}
                  </div>

                  <CardContent className="p-3 flex-1 flex flex-col">
                    <h3 className="font-semibold text-sm line-clamp-1 mb-0.5 group-hover:text-primary transition-colors">{product.name}</h3>
                    <div className="text-primary font-bold text-sm mb-1">
                      {product.price.toLocaleString()} <span className="text-xs text-muted-foreground font-normal">ETB/{product.unit}</span>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-3">
                      <MapPin className="h-3 w-3 flex-shrink-0" />
                      <span className="line-clamp-1">{product.location}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mb-3">
                      Stock: <span className="font-medium text-foreground">{product.quantity} {product.unit}</span>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 mt-auto pt-2 border-t">
                      <Link href={`/farmer/products/${product.id}/edit`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full gap-1 h-8 text-xs">
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      </Link>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="h-8 w-8 p-0 text-destructive hover:bg-destructive hover:text-white border-destructive/20">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="max-w-sm mx-4">
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete "{product.name}"?</AlertDialogTitle>
                            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={() => handleDelete(product.id)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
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
