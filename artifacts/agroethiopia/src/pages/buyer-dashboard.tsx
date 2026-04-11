import { useLocation, Link } from "wouter";
import { useGetProductStats, useListOrders, getGetProductStatsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Store, Search, Package, ArrowRight, ShoppingBag, Leaf, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";

export default function BuyerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  if (user && user.role !== "buyer") {
    if ((user.role as string) === "farmer") setLocation("/farmer/dashboard");
    else if ((user.role as string) === "transporter") setLocation("/transporter/dashboard");
    else if ((user.role as string) === "admin") setLocation("/admin/dashboard");
    else setLocation("/");
    return null;
  }

  const { data: stats, isLoading: statsLoading } = useGetProductStats({
    query: { queryKey: getGetProductStatsQueryKey() },
  });
  const { data: ordersData } = useListOrders();

  const activeOrders = ordersData?.orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length ?? 0;

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get("q")?.toString();
    setLocation(q ? `/?search=${encodeURIComponent(q)}` : "/");
  };

  return (
    <Layout>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&q=80')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-transparent" />
        <div className="relative container mx-auto px-4 py-10 max-w-6xl">
          <div className="flex items-center gap-2 mb-2">
            <Leaf className="h-4 w-4 text-green-400" />
            <span className="text-white/70 text-sm">AgroEthiopia Marketplace</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">
            Hello, {user?.username} 👋
          </h1>
          <p className="text-white/70 text-sm mb-5">Fresh produce, direct from Ethiopian farmers.</p>

          {/* Search */}
          <form onSubmit={handleSearch} className="max-w-lg">
            <div className="flex gap-2 bg-white/10 backdrop-blur-sm rounded-xl p-1.5 border border-white/20">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
                <Input
                  name="q"
                  placeholder="Search teff, coffee, vegetables..."
                  className="pl-9 border-none bg-transparent text-white placeholder:text-white/40 shadow-none focus-visible:ring-0 h-10"
                />
              </div>
              <Button type="submit" size="sm" className="h-10 px-5 bg-primary hover:bg-primary/90 font-semibold">
                Search
              </Button>
            </div>
          </form>

          {/* Quick stats */}
          <div className="flex flex-wrap gap-3 mt-5">
            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 border border-white/20 flex items-center gap-2">
              <Package className="h-4 w-4 text-green-400" />
              <span className="text-white text-sm font-semibold">{statsLoading ? "—" : stats?.totalProducts ?? 0}</span>
              <span className="text-white/60 text-xs">listings</span>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 border border-white/20 flex items-center gap-2">
              <Store className="h-4 w-4 text-sky-400" />
              <span className="text-white text-sm font-semibold">{statsLoading ? "—" : stats?.totalFarmers ?? 0}</span>
              <span className="text-white/60 text-xs">farmers</span>
            </div>
            {activeOrders > 0 && (
              <div className="bg-amber-500/20 backdrop-blur-sm rounded-lg px-3 py-2 border border-amber-400/30 flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-amber-400" />
                <span className="text-white text-sm font-semibold">{activeOrders}</span>
                <span className="text-white/60 text-xs">active order{activeOrders !== 1 ? "s" : ""}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-6xl flex-1 space-y-8">

        {/* ── Category pills ──────────────────────────────────────────────── */}
        {(stats?.categoryBreakdown?.length ?? 0) > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" /> Browse by Category
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {(stats?.categoryBreakdown ?? []).map((cat) => (
                <Link key={cat.category} href={`/?category=${encodeURIComponent(cat.category)}`}>
                  <Badge
                    variant="outline"
                    className="px-3 py-1.5 text-sm cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                  >
                    {cat.category}
                    <span className="ml-1.5 text-xs opacity-50">({cat.count})</span>
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* ── Active orders shortcut ──────────────────────────────────────── */}
        {activeOrders > 0 && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <ShoppingBag className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-sm">You have {activeOrders} active order{activeOrders !== 1 ? "s" : ""}</p>
                <p className="text-xs text-muted-foreground">Track your deliveries in real time</p>
              </div>
            </div>
            <Link href="/orders">
              <Button size="sm" variant="outline" className="gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-100 whitespace-nowrap">
                View Orders <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        )}

        {/* ── Newly listed products ───────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg">Newly Listed</h2>
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-primary gap-1.5">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {statsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
            </div>
          ) : !stats?.recentProducts?.length ? (
            <div className="text-center py-12 bg-muted/20 rounded-xl border border-dashed">
              <Package className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No products listed yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {stats.recentProducts.map((product, i) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.05 }}
                >
                  <Link href={`/products/${product.id}`}>
                    <Card className="h-full overflow-hidden group hover:border-primary/50 hover:shadow-md transition-all cursor-pointer">
                      <div className="aspect-[4/3] relative bg-muted overflow-hidden">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-secondary/10">
                            <Package className="h-8 w-8 text-secondary/40" />
                          </div>
                        )}
                        <Badge className="absolute top-2 left-2 bg-black/60 text-white border-none text-[10px] backdrop-blur-sm">
                          {product.category}
                        </Badge>
                      </div>
                      <CardContent className="p-3">
                        <h3 className="font-semibold text-sm line-clamp-1 mb-0.5 group-hover:text-primary transition-colors">{product.name}</h3>
                        <div className="font-bold text-primary text-sm mb-2">
                          {product.price.toLocaleString()} <span className="text-xs text-muted-foreground font-normal">ETB/{product.unit}</span>
                        </div>
                        <div className="space-y-0.5 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1"><Store className="h-3 w-3" /><span className="line-clamp-1">{product.farmerName}</span></div>
                          <div className="flex items-center gap-1"><MapPin className="h-3 w-3" /><span className="line-clamp-1">{product.location}</span></div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
