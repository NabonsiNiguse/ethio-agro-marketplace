import { useState, useCallback } from "react";
import { Link } from "wouter";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Search, Store, Leaf, SlidersHorizontal, X } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";

// Reliable fallback images per category
const CATEGORY_IMAGES: Record<string, string> = {
  Grains: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&q=80",
  Coffee: "https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=400&q=80",
  Vegetables: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80",
  Fruits: "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400&q=80",
  Livestock: "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=400&q=80",
  Dairy: "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=400&q=80",
  Other: "https://images.unsplash.com/photo-1595806497746-8153c30dcba5?w=400&q=80",
};

function ProductImage({ imageUrl, name, category }: { imageUrl: string | null; name: string; category: string }) {
  const fallback = CATEGORY_IMAGES[category] ?? CATEGORY_IMAGES.Other;
  const [src, setSrc] = useState(imageUrl || fallback);
  const [errored, setErrored] = useState(false);

  return (
    <img
      src={src}
      alt={name}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      onError={() => {
        if (!errored) {
          setErrored(true);
          setSrc(fallback);
        }
      }}
      loading="lazy"
    />
  );
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [location, setLocation] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const { data: categories } = useListCategories();
  const { data: productsData, isLoading } = useListProducts({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
    location: location || undefined,
    limit: 48,
  });

  const hasActiveFilters = search || category !== "all" || location;

  const clearFilters = useCallback(() => {
    setSearch("");
    setCategory("all");
    setLocation("");
  }, []);

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden py-20 md:py-28">
        {/* Background image — full opacity, darkened with overlay */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=80')" }}
        />
        {/* Dark gradient overlay for text legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/20" />

        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-2xl space-y-6">
            <Badge className="bg-primary/90 text-primary-foreground border-none px-3 py-1 text-sm">
              🌾 Ethiopia's Agricultural Marketplace
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white leading-tight">
              Direct from the <span className="text-green-400">Highlands</span> to you.
            </h1>
            <p className="text-lg text-white/80 leading-relaxed">
              Connect directly with Ethiopian farmers. Fresh produce, grains, and livestock — no middlemen, fair prices.
            </p>

            {/* Search bar */}
            <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl p-2 flex flex-col sm:flex-row gap-2 mt-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search teff, coffee, vegetables..."
                  className="pl-9 border-none bg-transparent shadow-none focus-visible:ring-0 h-11"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="w-px bg-border hidden sm:block self-stretch my-1" />
              <div className="relative flex-1">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Region (e.g. Oromia, Addis Ababa)"
                  className="pl-9 border-none bg-transparent shadow-none focus-visible:ring-0 h-11"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace */}
      <section className="py-10 md:py-14 container mx-auto px-4 flex-1">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight">Marketplace</h2>
            {productsData && (
              <span className="text-sm text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                {productsData.total} listings
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground h-9">
                <X className="h-3.5 w-3.5" /> Clear filters
              </Button>
            )}
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-[160px] bg-card h-9">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
  <SelectItem value="all">All Categories</SelectItem>
  {/* categories ዝርዝር መሆኑን አረጋግጠን ካልሆነ ግን ባዶ ዝርዝር [] እንሰጠዋለን */}
  {(Array.isArray(categories) ? categories : []).map((cat) => (
    <SelectItem key={cat} value={cat}>
      {cat}
    </SelectItem>
  ))}
</SelectContent>
            </Select>
          </div>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-2 mb-6">
            {search && (
              <Badge variant="secondary" className="gap-1 pr-1">
                Search: {search}
                <button onClick={() => setSearch("")} className="ml-1 hover:text-destructive"><X className="h-3 w-3" /></button>
              </Badge>
            )}
            {category !== "all" && (
              <Badge variant="secondary" className="gap-1 pr-1">
                {category}
                <button onClick={() => setCategory("all")} className="ml-1 hover:text-destructive"><X className="h-3 w-3" /></button>
              </Badge>
            )}
            {location && (
              <Badge variant="secondary" className="gap-1 pr-1">
                <MapPin className="h-3 w-3" /> {location}
                <button onClick={() => setLocation("")} className="ml-1 hover:text-destructive"><X className="h-3 w-3" /></button>
              </Badge>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="h-[200px] w-full rounded-xl" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : (productsData?.products?.length ?? 0) === 0 ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <Store className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No products found</h3>
            <p className="text-muted-foreground max-w-sm mx-auto mb-6">
              {hasActiveFilters
                ? "No products match your current filters. Try adjusting your search."
                : "No products are listed yet. Check back soon."}
            </p>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters}>Clear all filters</Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            <AnimatePresence mode="popLayout">
  {/* productsData?.products || [] በማለት ዳታው ገና ካልመጣ ባዶ ዝርዝር እንዲጠቀም እናደርጋለን */}
  {(productsData?.products || []).map((product, i) => (
    <motion.div
      key={product.id}
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: Math.min(i * 0.04, 0.3) }}
    >
                  <Link href={`/products/${product.id}`}>
                    <Card className="h-full overflow-hidden group hover:border-primary/60 hover:shadow-lg transition-all duration-200 cursor-pointer border-border/50 shadow-sm">
                      {/* Image — fixed height, always visible */}
                      <div className="h-48 relative overflow-hidden bg-muted">
                        <ProductImage
                          imageUrl={product.imageUrl ?? null}
                          name={product.name}
                          category={product.category}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <Badge className="absolute top-3 left-3 bg-black/60 text-white border-none text-xs backdrop-blur-sm">
                          {product.category}
                        </Badge>
                        {product.quantity <= 0 && (
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                            <span className="text-white font-semibold text-sm bg-red-600 px-3 py-1 rounded-full">Out of Stock</span>
                          </div>
                        )}
                      </div>

                      <CardContent className="p-4">
                        <h3 className="font-semibold text-base line-clamp-1 group-hover:text-primary transition-colors mb-1">
                          {product.name}
                        </h3>
                        <div className="text-xl font-bold text-primary mb-3">
                          {product.price.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">ETB / {product.unit}</span>
                        </div>
                        <div className="space-y-1 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Store className="h-3 w-3 flex-shrink-0" />
                            <span className="line-clamp-1">{product.farmerName}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="line-clamp-1">{product.location}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-green-600 font-medium">
                              {product.quantity > 0 ? `${product.quantity} ${product.unit} available` : "Out of stock"}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </Layout>
  );
}
