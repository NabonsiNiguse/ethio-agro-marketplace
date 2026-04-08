import { Link, useLocation } from "wouter";
import { useGetMyProducts, useDeleteProduct, getGetMyProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PlusCircle, Pencil, Trash2, Package, MapPin, Store } from "lucide-react";

export default function FarmerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  if (user && user.role !== "farmer") {
    if (user.role === "transporter") setLocation("/transporter/dashboard");
    else setLocation("/buyer/dashboard");
    return null;
  }

  const { data: productsData, isLoading } = useGetMyProducts({ limit: 100 });
  const deleteMutation = useDeleteProduct();

  const handleDelete = (id: number) => {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Product deleted successfully" });
          queryClient.invalidateQueries({ queryKey: getGetMyProductsQueryKey() });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Failed to delete product" });
        }
      }
    );
  };

  return (
    <Layout>
      <div className="bg-primary/5 border-b">
        <div className="container mx-auto px-4 py-12 max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">Farmer Dashboard</h1>
              <p className="text-muted-foreground flex items-center gap-2">
                <Store className="h-4 w-4" /> Welcome back, {user?.username}
              </p>
            </div>
            <Link href="/farmer/products/new">
              <Button className="gap-2 shadow-sm h-11 px-6">
                <PlusCircle className="h-4 w-4" />
                Add New Product
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-6xl flex-1">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Active Listings</CardDescription>
              <CardTitle className="text-4xl">{productsData?.total || 0}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Your Products</h2>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-[250px] w-full rounded-xl" />
              ))}
            </div>
          ) : !productsData?.products.length ? (
            <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed">
              <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No products yet</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                You haven't added any products to the marketplace yet. Start selling directly to buyers today.
              </p>
              <Link href="/farmer/products/new">
                <Button>Add your first product</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {productsData.products.map((product) => (
                <Card key={product.id} className="overflow-hidden flex flex-col group border-border/50 hover:shadow-md transition-all">
                  <div className="aspect-[2/1] relative bg-muted">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-secondary/10">
                        <Package className="h-8 w-8 text-secondary opacity-50" />
                      </div>
                    )}
                    <Badge className="absolute top-2 right-2 bg-background/90 text-foreground backdrop-blur-sm border-none shadow-sm">
                      {product.category}
                    </Badge>
                  </div>
                  <CardContent className="p-5 flex-1 flex flex-col">
                    <div className="mb-4">
                      <h3 className="font-semibold text-lg line-clamp-1 mb-1">{product.name}</h3>
                      <div className="text-primary font-bold">
                        {product.price.toLocaleString()} ETB <span className="text-sm text-muted-foreground font-normal">/ {product.unit}</span>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground mb-6 flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <MapPin className="h-3.5 w-3.5" />
                        <span className="line-clamp-1">{product.location}</span>
                      </div>
                      <div>Stock: {product.quantity} {product.unit}</div>
                    </div>
                    
                    <div className="flex items-center gap-2 pt-4 border-t mt-auto">
                      <Link href={`/farmer/products/${product.id}/edit`} className="flex-1">
                        <Button variant="outline" className="w-full gap-2 h-9">
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </Link>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" className="w-9 h-9 p-0 text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors border-destructive/20">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete product?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently remove {product.name} from the marketplace.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={() => handleDelete(product.id)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
