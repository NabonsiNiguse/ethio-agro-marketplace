import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth, clearTokens } from "@/lib/auth";
import { useLogout, useGetUnreadCount } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LogOut, Home, LayoutDashboard, PlusCircle, ShoppingBag,
  MessageSquare, Truck, Map, Menu, X, Leaf, Shield,
} from "lucide-react";

// ── Nav items per role ────────────────────────────────────────────────────────
function useNavItems(role: string | undefined, unread: number) {
  if (!role) return [];
  if (role === "admin") return [
    { href: "/",                icon: Home,          label: "Market"     },
    { href: "/admin/dashboard", icon: Shield,        label: "Dashboard"  },
    { href: "/admin/deliveries",icon: Map,           label: "Deliveries" },
    { href: "/chat",            icon: MessageSquare, label: "Chat", badge: unread },
  ];
  if (role === "farmer") return [
    { href: "/",                    icon: Home,          label: "Market"    },
    { href: "/farmer/dashboard",    icon: LayoutDashboard,label: "Dashboard" },
    { href: "/farmer/orders",       icon: ShoppingBag,   label: "Orders"    },
    { href: "/chat",                icon: MessageSquare, label: "Chat", badge: unread },
    { href: "/farmer/products/new", icon: PlusCircle,    label: "New"       },
  ];
  if (role === "transporter") return [
    { href: "/",                    icon: Home,          label: "Market"     },
    { href: "/transporter/dashboard",icon: Truck,        label: "Deliveries" },
    { href: "/admin/deliveries",    icon: Map,           label: "Map"        },
    { href: "/chat",                icon: MessageSquare, label: "Chat", badge: unread },
  ];
  return [
    { href: "/",               icon: Home,          label: "Market"    },
    { href: "/buyer/dashboard",icon: LayoutDashboard,label: "Dashboard" },
    { href: "/orders",         icon: ShoppingBag,   label: "Orders"    },
    { href: "/chat",           icon: MessageSquare, label: "Chat", badge: unread },
  ];
}

// Role accent colours for the header pill
const ROLE_PILL: Record<string, string> = {
  admin:       "bg-red-500/15 text-red-600 dark:text-red-400",
  farmer:      "bg-green-500/15 text-green-700 dark:text-green-400",
  buyer:       "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  transporter: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const logoutMutation = useLogout();

  const { data: unreadData } = useGetUnreadCount({
    query: { enabled: !!user, refetchInterval: 30_000, queryKey: ["unread-count"] },
  });

  const unread = unreadData?.unreadCount ?? 0;
  const navItems = useNavItems(user?.role, unread);

  const handleLogout = () => {
    const refreshToken = localStorage.getItem("refresh_token") || "";
    logoutMutation.mutate(
      { data: { refreshToken } },
      { onSettled: () => { clearTokens(); setLocation("/login"); } },
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ── Top header ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <Leaf className="h-5 w-5 text-primary" />
            <span className="text-lg font-bold text-primary tracking-tight">AgroEthiopia</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-4">
            <Link href="/" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
              <Home className="h-4 w-4" /> Marketplace
            </Link>

            {user ? (
              <>
                {(user.role as string) === "farmer" && <>
                  <Link href="/farmer/dashboard" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                  </Link>
                  <Link href="/farmer/orders" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <ShoppingBag className="h-4 w-4" /> Orders
                  </Link>
                  <Link href="/farmer/products/new" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <PlusCircle className="h-4 w-4" /> New Listing
                  </Link>
                </>}

                {(user.role as string) === "transporter" && <>
                  <Link href="/transporter/dashboard" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <Truck className="h-4 w-4" /> My Deliveries
                  </Link>
                  <Link href="/admin/deliveries" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <Map className="h-4 w-4" /> Deliveries Map
                  </Link>
                </>}

                {(user.role as string) === "admin" && <>
                  <Link href="/admin/dashboard" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <Shield className="h-4 w-4" /> Admin Dashboard
                  </Link>
                  <Link href="/admin/deliveries" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <Map className="h-4 w-4" /> Deliveries Map
                  </Link>
                </>}

                {(user.role as string) === "buyer" && <>
                  <Link href="/buyer/dashboard" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                  </Link>
                  <Link href="/orders" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors">
                    <ShoppingBag className="h-4 w-4" /> Orders
                  </Link>
                </>}

                <Link href="/chat" className="text-sm font-medium hover:text-primary flex items-center gap-1.5 transition-colors relative">
                  <MessageSquare className="h-4 w-4" /> Messages
                  {unread > 0 && (
                    <Badge className="absolute -top-2 -right-3 h-4 w-4 p-0 flex items-center justify-center text-[10px] bg-red-500 hover:bg-red-500">
                      {unread}
                    </Badge>
                  )}
                </Link>

                {/* User pill */}
                <div className="flex items-center gap-2 ml-1 pl-3 border-l">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm flex-shrink-0">
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col leading-none">
                      <span className="text-sm font-medium max-w-[90px] truncate">{user.username}</span>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full mt-0.5 w-fit ${ROLE_PILL[user.role as string] ?? ""}`}>
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleLogout} title="Log out">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3 ml-2 pl-3 border-l">
                <Link href="/login"><Button variant="ghost" size="sm">Log in</Button></Link>
                <Link href="/register"><Button size="sm">Sign up</Button></Link>
              </div>
            )}
          </nav>

          {/* Mobile right side */}
          <div className="flex md:hidden items-center gap-1.5">
            {user ? (
              <>
                {unread > 0 && (
                  <Link href="/chat">
                    <Button variant="ghost" size="icon" className="relative h-9 w-9">
                      <MessageSquare className="h-5 w-5" />
                      <Badge className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[10px] bg-red-500 hover:bg-red-500">
                        {unread > 9 ? "9+" : unread}
                      </Badge>
                    </Button>
                  </Link>
                )}
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setMenuOpen(!menuOpen)}>
                  {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login"><Button variant="ghost" size="sm">Log in</Button></Link>
                <Link href="/register"><Button size="sm">Sign up</Button></Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile slide-down menu */}
        {menuOpen && user && (
          <div className="md:hidden border-t bg-background/98 backdrop-blur px-4 py-3 space-y-1">
            {/* User info row */}
            <div className="flex items-center gap-3 px-3 py-2.5 mb-1 bg-muted/40 rounded-xl">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{user.username}</div>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${ROLE_PILL[user.role as string] ?? ""}`}>
                  {user.role}
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => { setMenuOpen(false); handleLogout(); }}
                className="gap-1.5 text-destructive hover:text-destructive flex-shrink-0 h-8 px-2">
                <LogOut className="h-3.5 w-3.5" /> Out
              </Button>
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location === item.href;
              return (
                <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active ? "bg-primary/10 text-primary" : "hover:bg-muted text-foreground"
                  }`}>
                  <Icon className="h-4 w-4 flex-shrink-0" />
                  {item.label}
                  {"badge" in item && (item.badge as number) > 0 && (
                    <Badge className="ml-auto bg-red-500 hover:bg-red-500 text-white h-5 min-w-[1.25rem] px-1.5 text-[10px]">
                      {item.badge as number}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* ── Main content ───────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col pb-16 md:pb-0">
        {children}
      </main>

      {/* ── Mobile bottom tab bar ──────────────────────────────────────────── */}
      {user && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t safe-area-pb">
          <div className="flex items-center justify-around h-14 px-1">
            {navItems.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link key={item.href} href={item.href}
                  className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full relative transition-colors ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}>
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {"badge" in item && (item.badge as number) > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center font-bold">
                        {(item.badge as number) > 9 ? "9+" : item.badge as number}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-medium leading-none">{item.label}</span>
                  {active && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-primary rounded-full" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* ── Footer (desktop only) ──────────────────────────────────────────── */}
      <footer className="hidden md:block border-t py-8 bg-muted/30">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Leaf className="h-4 w-4 text-primary" />
            <span className="font-semibold text-foreground">AgroEthiopia</span>
            <span>&copy; {new Date().getFullYear()}</span>
          </div>
          <p className="text-sm text-muted-foreground">Direct farmer-to-buyer marketplace</p>
        </div>
      </footer>
    </div>
  );
}
