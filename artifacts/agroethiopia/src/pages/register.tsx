import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Link, useLocation } from "wouter";
import { useRegister } from "@workspace/api-client-react";
import { setTokens, useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Leaf, Store, UserRound, Truck } from "lucide-react";

const formSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["farmer", "buyer", "transporter"], { required_error: "Please select a role" }),
  location: z.string().optional(),
});

export default function Register() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const registerMutation = useRegister();
  const { user } = useAuth();

  if (user) {
    if (user.role === "farmer") setLocation("/farmer/dashboard");
    else if (user.role === "transporter") setLocation("/transporter/dashboard");
    else if (user.role === "admin") setLocation("/admin/dashboard");
    else setLocation("/buyer/dashboard");
    return null;
  }

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      role: undefined,
      location: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    registerMutation.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          setTokens(data.accessToken, data.refreshToken, data.user);
          toast({
            title: "Account created!",
            description: "Welcome to AgroEthiopia.",
          });
          if (data.user.role === "farmer") setLocation("/farmer/dashboard");
          else if (data.user.role === "transporter") setLocation("/transporter/dashboard");
          else if (data.user.role === "admin") setLocation("/admin/dashboard");
          else setLocation("/buyer/dashboard");
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Registration failed",
            description: error.data?.error || "An error occurred during registration.",
          });
        },
      }
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-muted/30">
      <div className="w-full md:w-1/2 flex items-center justify-center p-4 md:p-8 relative overflow-hidden bg-primary/5 order-last md:order-first">
        <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1595806497746-8153c30dcba5?auto=format&fit=crop&q=80')] bg-cover bg-center mix-blend-multiply" />
        <div className="relative z-10 max-w-md w-full">
          <Link href="/" className="inline-flex items-center gap-2 mb-8 text-primary hover:opacity-80 transition-opacity">
            <Leaf className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight">AgroEthiopia</span>
          </Link>
          <h1 className="text-4xl font-bold text-foreground mb-4">Join the agricultural revolution.</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Whether you are growing the nation's food or sourcing the finest produce, you belong here.
          </p>
        </div>
      </div>
      
      <div className="w-full md:w-1/2 flex items-center justify-center p-4 md:p-8 py-12 overflow-y-auto">
        <Card className="w-full max-w-md border-none shadow-xl bg-card">
          <CardHeader className="space-y-2 pb-6">
            <CardTitle className="text-2xl font-bold tracking-tight">Create an account</CardTitle>
            <CardDescription className="text-base">
              Enter your details to get started on AgroEthiopia.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel className="text-base font-semibold">I want to...</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="grid grid-cols-3 gap-4"
                        >
                          <FormItem>
                            <FormControl>
                              <RadioGroupItem value="farmer" className="peer sr-only" />
                            </FormControl>
                            <FormLabel className="flex flex-col items-center justify-between rounded-xl border-2 border-muted bg-transparent p-4 hover:bg-muted/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all">
                              <Store className="mb-3 h-6 w-6" />
                              <span className="font-semibold">Sell Produce</span>
                              <span className="text-xs text-muted-foreground mt-1">I am a Farmer</span>
                            </FormLabel>
                          </FormItem>
                          <FormItem>
                            <FormControl>
                              <RadioGroupItem value="buyer" className="peer sr-only" />
                            </FormControl>
                            <FormLabel className="flex flex-col items-center justify-between rounded-xl border-2 border-muted bg-transparent p-4 hover:bg-muted/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all">
                              <UserRound className="mb-3 h-6 w-6" />
                              <span className="font-semibold">Buy Produce</span>
                              <span className="text-xs text-muted-foreground mt-1">I am a Buyer</span>
                            </FormLabel>
                          </FormItem>
                          <FormItem>
                            <FormControl>
                              <RadioGroupItem value="transporter" className="peer sr-only" />
                            </FormControl>
                            <FormLabel className="flex flex-col items-center justify-between rounded-xl border-2 border-muted bg-transparent p-4 hover:bg-muted/50 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all">
                              <Truck className="mb-3 h-6 w-6" />
                              <span className="font-semibold">Deliver</span>
                              <span className="text-xs text-muted-foreground mt-1">I am a Transporter</span>
                            </FormLabel>
                          </FormItem>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input placeholder="Abebe_Bekele" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="abebe@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Location (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Addis Ababa" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button type="submit" className="w-full h-12 text-base font-medium" disabled={registerMutation.isPending}>
                  {registerMutation.isPending ? "Creating account..." : "Create account"}
                </Button>
              </form>
            </Form>
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t px-6 py-6">
            <div className="text-sm text-center text-muted-foreground w-full">
              Already have an account?{" "}
              <Link href="/login" className="text-primary font-semibold hover:underline">
                Sign in
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
