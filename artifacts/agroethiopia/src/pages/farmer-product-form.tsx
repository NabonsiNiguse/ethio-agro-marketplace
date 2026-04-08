import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useCreateProduct, useUpdateProduct, useGetProduct,
  useListCategories, getGetMyProductsQueryKey,
  getGetProductQueryKey, getListProductsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form, FormControl, FormField, FormItem,
  FormLabel, FormMessage, FormDescription,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, Save, Loader2, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";
import { Link } from "wouter";
import { getAccessToken } from "@/lib/auth";

// Price field is intentionally excluded — the system sets it
const formSchema = z.object({
  name: z.string().min(3, "Product name must be at least 3 characters"),
  category: z.string().min(1, "Please select a category"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().min(1, "Please select a unit"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  location: z.string().min(2, "Location is required"),
  imageUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
});

type FormValues = z.infer<typeof formSchema>;

interface PricePreview {
  price: number;
  min: number;
  max: number;
  source: string;
  sourceRef: string | null;
}

function usePricePreview(category: string, unit: string, name: string) {
  return useQuery<PricePreview, Error>({
    queryKey: ["price-preview", category, unit, name],
    queryFn: async () => {
      if (!category || !unit) throw new Error("category and unit required");
      const token = getAccessToken();
      const params = new URLSearchParams({ category, unit });
      if (name) params.set("name", name);
      const res = await fetch(`/api/products/price-preview?${params}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as any).error ?? "Price unavailable");
      }
      return res.json();
    },
    enabled: !!category && !!unit,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

const STATIC_CATEGORIES = ["Grains", "Vegetables", "Fruits", "Coffee", "Livestock", "Dairy", "Other"];

export default function FarmerProductForm() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/farmer/products/:id/edit");
  const isEdit = !!params?.id;
  const productId = isEdit ? parseInt(params.id!, 10) : 0;

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: apiCategories } = useListCategories();

  const categories = Array.from(new Set([...(apiCategories ?? []), ...STATIC_CATEGORIES]));

  const { data: product, isLoading: isLoadingProduct } = useGetProduct(productId, {
    query: { enabled: isEdit, queryKey: getGetProductQueryKey(productId) },
  });

  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", category: "", quantity: undefined as any, unit: "kg", description: "", location: "", imageUrl: "" },
  });

  useEffect(() => {
    if (isEdit && product) {
      form.reset({
        name: product.name,
        category: product.category,
        quantity: product.quantity,
        unit: product.unit,
        description: product.description,
        location: product.location,
        imageUrl: product.imageUrl || "",
      });
    }
  }, [isEdit, product, form]);

  const watchedCategory = form.watch("category");
  const watchedUnit = form.watch("unit");
  const watchedName = form.watch("name");

  const { data: pricePreview, isLoading: priceLoading, error: priceError, refetch: refetchPrice } =
    usePricePreview(watchedCategory, watchedUnit, watchedName);

  const onSubmit = (values: FormValues) => {
    if (priceError) {
      toast({ variant: "destructive", title: "Cannot submit", description: "No official price available for this product." });
      return;
    }

    // Never send price — the backend enforces it
    const submitData = { ...values, imageUrl: values.imageUrl || null };

    if (isEdit) {
      updateMutation.mutate(
        { id: productId, data: submitData as any },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetMyProductsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetProductQueryKey(productId) });
            queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
            toast({ title: "Product updated" });
            setLocation("/farmer/dashboard");
          },
          onError: (error: any) => {
            toast({ variant: "destructive", title: "Failed to update product", description: error.data?.error });
          },
        },
      );
    } else {
      createMutation.mutate(
        { data: submitData as any },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetMyProductsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
            toast({ title: "Product listed successfully" });
            setLocation("/farmer/dashboard");
          },
          onError: (error: any) => {
            toast({ variant: "destructive", title: "Failed to create product", description: error.data?.error });
          },
        },
      );
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isEdit && isLoadingProduct) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-3xl flex items-center justify-center min-h-[50vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="bg-muted/30 border-b">
        <div className="container mx-auto px-4 py-8 max-w-3xl">
          <Link href="/farmer/dashboard" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{isEdit ? "Edit Product" : "Add New Product"}</h1>
          <p className="text-muted-foreground mt-1">
            {isEdit ? "Update your product details below." : "List a new product on the marketplace."}
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-3xl flex-1">
        <Card className="border-none shadow-md bg-card">
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Product Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Teff (White), Harar Coffee Beans" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Oromia Region, Jimma" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {/* Quantity + Unit */}
                  <div className="grid grid-cols-[2fr_1fr] gap-4 md:col-span-2">
                    <FormField control={form.control} name="quantity" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="unit" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="kg">kg</SelectItem>
                            <SelectItem value="quintal">quintal</SelectItem>
                            <SelectItem value="ton">ton</SelectItem>
                            <SelectItem value="liter">liter</SelectItem>
                            <SelectItem value="pieces">pieces</SelectItem>
                            <SelectItem value="head">head</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  {/* Official Price Display — read-only, system-enforced */}
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium mb-2 block">Official Price (ETB)</label>
                    {!watchedCategory || !watchedUnit ? (
                      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                        Select a category and unit to see the regulated price.
                      </div>
                    ) : priceLoading ? (
                      <div className="rounded-lg border p-4 flex items-center gap-3 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Fetching official price...
                      </div>
                    ) : priceError ? (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="flex items-center justify-between">
                          <span>{priceError.message}</span>
                          <Button type="button" variant="ghost" size="sm" onClick={() => refetchPrice()} className="ml-2 h-7 px-2">
                            <RefreshCw className="h-3 w-3 mr-1" /> Retry
                          </Button>
                        </AlertDescription>
                      </Alert>
                    ) : pricePreview ? (
                      <Alert className="border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
                        <ShieldCheck className="h-4 w-4 text-green-600" />
                        <AlertDescription>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div>
                              <span className="text-2xl font-bold text-green-700 dark:text-green-400">
                                {pricePreview.price.toLocaleString()} ETB
                              </span>
                              <span className="text-sm text-muted-foreground ml-2">/ {watchedUnit}</span>
                              <p className="text-xs text-muted-foreground mt-1">
                                Allowed range: {pricePreview.min.toLocaleString()} – {pricePreview.max.toLocaleString()} ETB
                              </p>
                            </div>
                            <div className="text-xs text-right text-muted-foreground">
                              <p className="font-medium text-green-700 dark:text-green-400">Government Regulated</p>
                              <p>Source: {pricePreview.source}</p>
                              {pricePreview.sourceRef && <p>Ref: {pricePreview.sourceRef}</p>}
                            </div>
                          </div>
                        </AlertDescription>
                      </Alert>
                    ) : null}
                    <p className="text-xs text-muted-foreground mt-2">
                      Prices are set by the government price registry. You cannot change this value.
                    </p>
                  </div>

                  <FormField control={form.control} name="imageUrl" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Image URL (Optional)</FormLabel>
                      <FormControl>
                        <Input type="url" placeholder="https://example.com/image.jpg" {...field} />
                      </FormControl>
                      <FormDescription>Provide a link to an image of your product.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe your product's quality, farming method, and any other details buyers should know..."
                          className="min-h-[120px] resize-y"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="flex justify-end gap-4 pt-4 border-t">
                  <Link href="/farmer/dashboard">
                    <Button variant="outline" type="button">Cancel</Button>
                  </Link>
                  <Button
                    type="submit"
                    disabled={isPending || !!priceError || priceLoading || !pricePreview}
                    className="gap-2 min-w-[120px]"
                  >
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {isEdit ? "Save Changes" : "List Product"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
