import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Link, useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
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
import { Leaf } from "lucide-react";

const formSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const loginMutation = useLogin();
  const { user } = useAuth();

  // Redirect if already logged in
  if (user) {
    if (user.role === "farmer") setLocation("/farmer/dashboard");
    else if (user.role === "transporter") setLocation("/transporter/dashboard");
    else setLocation("/buyer/dashboard");
    return null;
  }

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    loginMutation.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          setTokens(data.accessToken, data.refreshToken, data.user);
          toast({
            title: "Welcome back!",
            description: "You have successfully logged in.",
          });
          if (data.user.role === "farmer") setLocation("/farmer/dashboard");
          else if (data.user.role === "transporter") setLocation("/transporter/dashboard");
          else setLocation("/buyer/dashboard");
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Login failed",
            description: error.data?.error || "An error occurred during login.",
          });
        },
      }
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-muted/30">
      <div className="w-full md:w-1/2 flex items-center justify-center p-4 md:p-8 relative overflow-hidden bg-primary/5">
        <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80')] bg-cover bg-center mix-blend-multiply" />
        <div className="relative z-10 max-w-md w-full">
          <Link href="/" className="inline-flex items-center gap-2 mb-8 text-primary hover:opacity-80 transition-opacity">
            <Leaf className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight">AgroEthiopia</span>
          </Link>
          <h1 className="text-4xl font-bold text-foreground mb-4">Welcome back to the marketplace.</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Connect directly, trade fairly, and grow together.
          </p>
        </div>
      </div>
      
      <div className="w-full md:w-1/2 flex items-center justify-center p-4 md:p-8">
        <Card className="w-full max-w-md border-none shadow-xl bg-card">
          <CardHeader className="space-y-2 pb-6">
            <CardTitle className="text-2xl font-bold tracking-tight">Sign in</CardTitle>
            <CardDescription className="text-base">
              Enter your email and password to access your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="you@example.com" {...field} />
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
                <Button type="submit" className="w-full h-12 text-base font-medium" disabled={loginMutation.isPending}>
                  {loginMutation.isPending ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            </Form>
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t px-6 py-6">
            <div className="text-sm text-center text-muted-foreground w-full">
              Don't have an account?{" "}
              <Link href="/register" className="text-primary font-semibold hover:underline">
                Sign up
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
