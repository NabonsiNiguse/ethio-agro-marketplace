import { useState } from "react";
import { Link } from "wouter";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Search, Store, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";

export default function Home() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [location, setLocation] = useState("");

  const { data: categories } = useListCategories();
  const { data: productsData, isLoading } = useListProducts({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
    location: location || undefined,
    limit: 50
  });

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary/5 py-16 md:py-24">
        <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80')] bg-cover bg-center mix-blend-multiply" />
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground">
              Direct from the <span className="text-primary">Highlands</span> to you.
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Connect directly with Ethiopian farmers. Discover fresh produce, grains, and livestock without the middlemen.
            </p>
            
            <div className="bg-card p-2 rounded-2xl shadow-lg flex flex-col md:flex-row gap-2 max-w-2xl mt-8">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input 
                  placeholder="What are you looking for?" 
                  className="pl-10 border-none bg-transparent shadow-none focus-visible:ring-0 text-base h-12"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="w-px bg-border hidden md:block" />
              <div className="relative flex-1">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input 
                  placeholder="Location (e.g. Addis Ababa)" 
                  className="pl-10 border-none bg-transparent shadow-none focus-visible:ring-0 text-base h-12"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace Section */}
      <section className="py-12 md:py-16 container mx-auto px-4 flex-1">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <h2 className="text-2xl font-bold tracking-tight">Marketplace</h2>
          <div className="flex items-center gap-3 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-[180px] bg-card">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories?.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="h-[200px] w-full rounded-xl" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : !productsData?.products.length ? (
          <div className="text-center py-24 bg-muted/20 rounded-2xl border border-dashed">
            <Store className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No products found</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              We couldn't find any products matching your search. Try adjusting your filters.
            </p>
            <Button 
              variant="outline" 
              className="mt-6"
              onClick={() => {
                setSearch("");
                setCategory("all");
                setLocation("");
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {productsData.products.map((product, i) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
              >
                <Link href={`/products/${product.id}`}>
                  <Card className="h-full overflow-hidden group hover:border-primary/50 transition-colors cursor-pointer border-border/50 shadow-sm hover:shadow-md">
                    <div className="aspect-[4/3] relative overflow-hidden bg-muted">
                      {product.imageUrl ? (
                        <img 
                          src={product.imageUrl} 
                          alt={product.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-secondary/10 text-secondary">
                          <Leaf className="h-12 w-12 opacity-50" />
                        </div>
                      )}
                      <Badge className="absolute top-3 right-3 shadow-sm bg-background/90 text-foreground hover:bg-background backdrop-blur-sm border-none">
                        {product.category}
                      </Badge>
                    </div>
                    <CardContent className="p-5">
                      <div className="flex justify-between items-start mb-2 gap-2">
                        <h3 className="font-semibold text-lg line-clamp-1 group-hover:text-primary transition-colors">
                          {product.name}
                        </h3>
                      </div>
                      <div className="text-2xl font-bold text-foreground mb-4">
                        {product.price.toLocaleString()} ETB <span className="text-sm font-normal text-muted-foreground">/ {product.unit}</span>
                      </div>
                      <div className="space-y-1.5 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Store className="h-3.5 w-3.5" />
                          <span className="line-clamp-1">{product.farmerName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5" />
                          <span className="line-clamp-1">{product.location}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}
