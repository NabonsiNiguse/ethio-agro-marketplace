import { useLocation, Link } from "wouter";
import { useGetProductStats, getGetProductStatsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, TrendingUp, Store, Search, Package, ArrowRight, Activity } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function BuyerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  if (user && user.role !== "buyer") {
    if (user.role === "farmer") setLocation("/farmer/dashboard");
    else if (user.role === "transporter") setLocation("/transporter/dashboard");
    else setLocation("/");
    return null;
  }

  const { data: stats, isLoading } = useGetProductStats({
    query: {
      queryKey: getGetProductStatsQueryKey()
    }
  });

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const q = formData.get("q")?.toString();
    if (q) {
      setLocation(`/?search=${encodeURIComponent(q)}`);
    } else {
      setLocation(`/`);
    }
  };

  return (
    <Layout>
      {/* Header */}
      <div className="bg-primary/5 border-b pb-12">
        <div className="container mx-auto px-4 pt-12 pb-6 max-w-6xl">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Welcome, {user?.username}</h1>
          <p className="text-muted-foreground mb-8">Discover fresh produce directly from Ethiopian farmers.</p>
          
          <form onSubmit={handleSearch} className="max-w-2xl">
            <div className="relative flex items-center bg-card rounded-xl shadow-md border-border/50 border overflow-hidden p-1 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
              <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
              <Input 
                name="q"
                placeholder="Search for teff, coffee, vegetables..." 
                className="border-none bg-transparent shadow-none focus-visible:ring-0 pl-12 h-12 text-base"
              />
              <Button type="submit" className="h-10 px-6 rounded-lg ml-2">Find</Button>
            </div>
          </form>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12 max-w-6xl -mt-8 relative z-10 flex-1">
        
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12">
          <Card className="shadow-sm">
            <CardContent className="p-6 flex flex-col items-center text-center justify-center h-full">
              <Activity className="h-8 w-8 text-primary mb-3 opacity-80" />
              {isLoading ? (
                <Skeleton className="h-8 w-16 mb-1" />
              ) : (
                <div className="text-3xl font-bold text-foreground mb-1">{stats?.totalProducts || 0}</div>
              )}
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Active Listings</p>
            </CardContent>
          </Card>
          
          <Card className="shadow-sm">
            <CardContent className="p-6 flex flex-col items-center text-center justify-center h-full">
              <Store className="h-8 w-8 text-secondary mb-3 opacity-80" />
              {isLoading ? (
                <Skeleton className="h-8 w-16 mb-1" />
              ) : (
                <div className="text-3xl font-bold text-foreground mb-1">{stats?.totalFarmers || 0}</div>
              )}
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Verified Farmers</p>
            </CardContent>
          </Card>

          <Card className="shadow-sm md:col-span-2 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="p-6 h-full flex flex-col justify-center">
              <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" /> Popular Categories
              </h3>
              {isLoading ? (
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-24 rounded-full" />
                  <Skeleton className="h-8 w-24 rounded-full" />
                  <Skeleton className="h-8 w-24 rounded-full" />
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {stats?.categoryBreakdown.slice(0, 5).map(cat => (
                    <Link key={cat.category} href={`/?category=${encodeURIComponent(cat.category)}`}>
                      <Badge variant="secondary" className="px-3 py-1.5 text-sm hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer bg-background">
                        {cat.category} <span className="opacity-50 ml-1.5 text-xs">({cat.count})</span>
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Products */}
        <div className="mb-8 flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Newly Listed</h2>
          <Link href="/">
            <Button variant="ghost" className="text-primary hover:text-primary/80 gap-2">
              View all <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="h-[180px] w-full rounded-xl" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : !stats?.recentProducts?.length ? (
          <div className="text-center py-12 bg-muted/20 rounded-xl border border-dashed">
            <Package className="mx-auto h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No recent products available.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.recentProducts.map((product) => (
              <Link key={product.id} href={`/products/${product.id}`}>
                <Card className="h-full overflow-hidden group hover:border-primary/50 transition-colors cursor-pointer shadow-sm hover:shadow-md border-border/50">
                  <div className="aspect-[4/3] relative bg-muted">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-secondary/10">
                        <Package className="h-8 w-8 text-secondary opacity-50" />
                      </div>
                    )}
                    <Badge className="absolute top-2 right-2 bg-background/90 text-foreground backdrop-blur-sm border-none shadow-sm text-xs">
                      {product.category}
                    </Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold line-clamp-1 mb-1 group-hover:text-primary transition-colors">{product.name}</h3>
                    <div className="font-bold mb-3">
                      {product.price.toLocaleString()} ETB <span className="text-xs text-muted-foreground font-normal">/ {product.unit}</span>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Store className="h-3 w-3" /> <span className="line-clamp-1">{product.farmerName}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3 w-3" /> <span className="line-clamp-1">{product.location}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
