import { Link, useLocation } from "wouter";
import { useAuth, clearTokens } from "@/lib/auth";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { LogOut, Home, User as UserIcon, LayoutDashboard, PlusCircle } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    const refreshToken = localStorage.getItem("refresh_token") || "";
    logoutMutation.mutate(
      { data: { refreshToken } },
      {
        onSettled: () => {
          clearTokens();
          setLocation("/login");
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl font-bold text-primary tracking-tight">AgroEthiopia</span>
          </Link>

          <nav className="flex items-center gap-6">
            <Link href="/" className="text-sm font-medium transition-colors hover:text-primary flex items-center gap-2">
              <Home className="h-4 w-4" />
              Marketplace
            </Link>
            
            {user ? (
              <>
                {user.role === "farmer" ? (
                  <>
                    <Link href="/farmer/dashboard" className="text-sm font-medium transition-colors hover:text-primary flex items-center gap-2">
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard
                    </Link>
                    <Link href="/farmer/products/new" className="text-sm font-medium transition-colors hover:text-primary flex items-center gap-2">
                      <PlusCircle className="h-4 w-4" />
                      New Listing
                    </Link>
                  </>
                ) : (
                  <Link href="/buyer/dashboard" className="text-sm font-medium transition-colors hover:text-primary flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </Link>
                )}
                
                <div className="flex items-center gap-4 ml-4 pl-4 border-l">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-secondary/20 flex items-center justify-center text-secondary font-semibold">
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium hidden md:block">{user.username}</span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleLogout} title="Log out">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-4 ml-4 pl-4 border-l">
                <Link href="/login">
                  <Button variant="ghost">Log in</Button>
                </Link>
                <Link href="/register">
                  <Button>Sign up</Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1 flex flex-col">
        {children}
      </main>
      <footer className="border-t py-8 md:py-12 bg-muted/30 mt-auto">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="font-semibold text-foreground">AgroEthiopia</span>
            <span>&copy; {new Date().getFullYear()}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Direct farmer-to-buyer marketplace
          </p>
        </div>
      </footer>
    </div>
  );
}
