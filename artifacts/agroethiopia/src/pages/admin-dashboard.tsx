import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useAuth, getAccessToken } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Users, ShoppingBag, Package, TrendingUp, Search, Trash2,
  Shield, RefreshCw, CreditCard, BarChart3, Truck, Store,
  UserRound, ChevronLeft, ChevronRight, MapPin,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

// ── API helpers ───────────────────────────────────────────────────────────────
async function adminFetch(path: string) {
  const token = getAccessToken();
  const res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as any).error ?? "Request failed"); }
  return res.json();
}
async function adminPatch(path: string, body: unknown) {
  const token = getAccessToken();
  const res = await fetch(path, { method: "PATCH", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as any).error ?? "Request failed"); }
  return res.json();
}
async function adminDelete(path: string) {
  const token = getAccessToken();
  const res = await fetch(path, { method: "DELETE", headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as any).error ?? "Request failed"); }
  return res.json();
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Stats {
  totalUsers: number; totalOrders: number; totalProducts: number; totalRevenue: number;
  newUsers30d: number; newOrders30d: number;
  roleBreakdown: { role: string; count: number }[];
  orderStatusBreakdown: { status: string; count: number }[];
  paymentStatusBreakdown: { status: string; count: number }[];
}
interface UserRow {
  id: number; username: string; email: string; role: string;
  location: string | null; isVerified: boolean; createdAt: string;
}
interface PaymentLog {
  id: number; orderId: number; type: string; txRef: string;
  status: string; amount: number; currency: string;
  errorMessage: string | null; createdAt: string;
}

// ── Shared UI helpers ─────────────────────────────────────────────────────────
const ROLE_COLORS: Record<string, string> = {
  admin: "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800",
  farmer: "bg-green-100 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800",
  buyer: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800",
  transporter: "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-800",
};
const ROLE_ICONS: Record<string, React.ReactNode> = {
  admin: <Shield className="h-3 w-3" />,
  farmer: <Store className="h-3 w-3" />,
  buyer: <UserRound className="h-3 w-3" />,
  transporter: <Truck className="h-3 w-3" />,
};
function RoleBadge({ role }: { role: string }) {
  return (
    <Badge variant="outline" className={`gap-1 text-[11px] ${ROLE_COLORS[role] ?? ""}`}>
      {ROLE_ICONS[role]}{role}
    </Badge>
  );
}
const STATUS_COLORS: Record<string, string> = {
  success: "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400",
  pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-400",
  failed: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
};

function Pagination({ page, totalPages, total, label, onPage }: {
  page: number; totalPages: number; total: number; label: string;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between text-sm text-muted-foreground pt-1">
      <span>{total} {label}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-xs">{page} / {totalPages}</span>
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === totalPages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ── Stats panel ───────────────────────────────────────────────────────────────
function StatsPanel() {
  const { data, isLoading } = useQuery<Stats>({
    queryKey: ["admin-stats"],
    queryFn: () => adminFetch("/api/admin/stats"),
    staleTime: 60_000,
  });

  const statCards = [
    { label: "Total Users", value: data?.totalUsers, sub: `+${data?.newUsers30d ?? 0} this month`, icon: Users, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30" },
    { label: "Total Orders", value: data?.totalOrders, sub: `+${data?.newOrders30d ?? 0} this month`, icon: ShoppingBag, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950/30" },
    { label: "Products", value: data?.totalProducts, sub: "active listings", icon: Package, color: "text-green-500", bg: "bg-green-50 dark:bg-green-950/30" },
    { label: "Revenue", value: data ? `${data.totalRevenue.toLocaleString()} ETB` : undefined, sub: "successful payouts", icon: TrendingUp, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/30" },
  ];

  return (
    <div className="space-y-4">
      {/* Stat cards — 2 cols on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map(({ label, value, sub, icon: Icon, color, bg }) => (
          <Card key={label} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground leading-tight">{label}</span>
                <div className={`h-8 w-8 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
              </div>
              {isLoading ? <Skeleton className="h-7 w-16 mb-1" /> : (
                <div className="text-xl sm:text-2xl font-bold truncate">{value ?? 0}</div>
              )}
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Breakdown cards — stack on mobile, 3-col on md+ */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" /> Users by Role
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {data.roleBreakdown.map((r) => (
                <div key={r.role} className="flex items-center justify-between">
                  <RoleBadge role={r.role} />
                  <span className="font-semibold text-sm">{r.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-muted-foreground" /> Orders by Status
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {data.orderStatusBreakdown.map((s) => (
                <div key={s.status} className="flex items-center justify-between text-sm">
                  <span className="capitalize text-muted-foreground text-xs">{s.status.replace(/_/g, " ")}</span>
                  <span className="font-semibold">{s.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-muted-foreground" /> Payments by Status
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {data.paymentStatusBreakdown.map((s) => (
                <div key={s.status} className="flex items-center justify-between text-sm">
                  <Badge variant="outline" className={`text-[11px] ${STATUS_COLORS[s.status] ?? ""}`}>{s.status}</Badge>
                  <span className="font-semibold">{s.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ── Users panel ───────────────────────────────────────────────────────────────
function UsersPanel({ currentUserId }: { currentUserId: number }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), limit: "12" });
  if (search) params.set("search", search);
  if (roleFilter !== "all") params.set("role", roleFilter);

  const { data, isLoading } = useQuery<{ users: UserRow[]; total: number; totalPages: number }>({
    queryKey: ["admin-users", search, roleFilter, page],
    queryFn: () => adminFetch(`/api/admin/users?${params}`),
    staleTime: 30_000,
  });

  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) => adminPatch(`/api/admin/users/${id}/role`, { role }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-stats"] }); toast({ title: "Role updated" }); },
    onError: (e: Error) => toast({ variant: "destructive", title: e.message }),
  });

  const deleteUser = useMutation({
    mutationFn: (id: number) => adminDelete(`/api/admin/users/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-stats"] }); toast({ title: "User deleted" }); },
    onError: (e: Error) => toast({ variant: "destructive", title: e.message }),
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search name or email..." className="pl-9" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setPage(1); }}>
          <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="farmer">Farmer</SelectItem>
            <SelectItem value="buyer">Buyer</SelectItem>
            <SelectItem value="transporter">Transporter</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Change Role</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? [...Array(5)].map((_, i) => (
                <TableRow key={i}>{[...Array(6)].map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
              )) : data?.users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-medium text-sm">{u.username}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </TableCell>
                  <TableCell><RoleBadge role={u.role} /></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.location ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(u.createdAt), { addSuffix: true })}</TableCell>
                  <TableCell>
                    <Select value={u.role} onValueChange={(role) => changeRole.mutate({ id: u.id, role })} disabled={u.id === currentUserId}>
                      <SelectTrigger className="h-7 text-xs w-[120px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="farmer">Farmer</SelectItem>
                        <SelectItem value="buyer">Buyer</SelectItem>
                        <SelectItem value="transporter">Transporter</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      disabled={u.id === currentUserId}
                      onClick={() => { if (confirm(`Delete "${u.username}"?`)) deleteUser.mutate(u.id); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {isLoading ? [...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />) :
          data?.users.map((u) => (
            <Card key={u.id} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                      {u.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{u.username}</div>
                      <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                      {u.location && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 flex-shrink-0" />{u.location}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 flex-shrink-0"
                    disabled={u.id === currentUserId}
                    onClick={() => { if (confirm(`Delete "${u.username}"?`)) deleteUser.mutate(u.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <RoleBadge role={u.role} />
                  <Select value={u.role} onValueChange={(role) => changeRole.mutate({ id: u.id, role })} disabled={u.id === currentUserId}>
                    <SelectTrigger className="h-7 text-xs flex-1 min-w-[120px] max-w-[160px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="farmer">Farmer</SelectItem>
                      <SelectItem value="buyer">Buyer</SelectItem>
                      <SelectItem value="transporter">Transporter</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-[11px] text-muted-foreground ml-auto">{formatDistanceToNow(new Date(u.createdAt), { addSuffix: true })}</span>
                </div>
              </CardContent>
            </Card>
          ))}
      </div>

      <Pagination page={page} totalPages={data?.totalPages ?? 1} total={data?.total ?? 0} label="users" onPage={setPage} />
    </div>
  );
}

// ── Payment logs panel ────────────────────────────────────────────────────────
function PaymentLogsPanel() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), limit: "12" });
  if (statusFilter !== "all") params.set("status", statusFilter);

  const { data, isLoading } = useQuery<{ logs: PaymentLog[]; total: number; totalPages: number }>({
    queryKey: ["admin-payment-logs", statusFilter, page],
    queryFn: () => adminFetch(`/api/admin/payment-logs?${params}`),
    staleTime: 30_000,
  });

  const TYPE_LABELS: Record<string, string> = {
    initialize: "Checkout", webhook: "Webhook",
    transfer_farmer: "→ Farmer", transfer_transporter: "→ Transporter",
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tx Ref</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? [...Array(5)].map((_, i) => (
                <TableRow key={i}>{[...Array(6)].map((_, j) => <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
              )) : data?.logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-medium text-sm">#{l.orderId}</TableCell>
                  <TableCell className="text-sm">{TYPE_LABELS[l.type] ?? l.type}</TableCell>
                  <TableCell className="text-sm font-medium">{l.amount.toLocaleString()} {l.currency}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-[11px] ${STATUS_COLORS[l.status] ?? ""}`}>{l.status}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono truncate max-w-[160px]">{l.txRef}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(l.createdAt), { addSuffix: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {isLoading ? [...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />) :
          data?.logs.map((l) => (
            <Card key={l.id} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">Order #{l.orderId}</span>
                    <span className="text-xs text-muted-foreground">{TYPE_LABELS[l.type] ?? l.type}</span>
                  </div>
                  <Badge variant="outline" className={`text-[11px] ${STATUS_COLORS[l.status] ?? ""}`}>{l.status}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-primary">{l.amount.toLocaleString()} {l.currency}</span>
                  <span className="text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(l.createdAt), { addSuffix: true })}</span>
                </div>
                {l.errorMessage && (
                  <p className="text-xs text-destructive mt-1.5 bg-destructive/5 rounded px-2 py-1">{l.errorMessage}</p>
                )}
                <p className="text-[10px] text-muted-foreground font-mono mt-1.5 truncate">{l.txRef}</p>
              </CardContent>
            </Card>
          ))}
      </div>

      <Pagination page={page} totalPages={data?.totalPages ?? 1} total={data?.total ?? 0} label="logs" onPage={setPage} />
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
type Tab = "stats" | "users" | "payments";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("stats");
  const qc = useQueryClient();

  if (user && (user.role as string) !== "admin") { setLocation("/"); return null; }
  if (!user) { setLocation("/login"); return null; }

  const tabs: { id: Tab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: "stats",    label: "System Stats",     shortLabel: "Stats",    icon: <BarChart3 className="h-4 w-4" /> },
    { id: "users",    label: "User Management",  shortLabel: "Users",    icon: <Users className="h-4 w-4" /> },
    { id: "payments", label: "Payment Logs",     shortLabel: "Payments", icon: <CreditCard className="h-4 w-4" /> },
  ];

  return (
    <Layout>
      {/* ── Dark header ──────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 border-b border-slate-700">
        <div className="container mx-auto px-4 py-4 max-w-7xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">Admin Console</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-red-400 flex-shrink-0" />
                Admin Dashboard
              </h1>
            </div>
            <Button variant="outline" size="sm"
              className="gap-1.5 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white flex-shrink-0"
              onClick={() => qc.invalidateQueries()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-4 max-w-7xl space-y-4">
        {/* ── Tab bar — full width on mobile ───────────────────────────── */}
        <div className="flex bg-muted/50 p-1 rounded-xl gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-2 sm:px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                tab === t.id
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.icon}
              <span className="hidden xs:inline sm:inline">{t.shortLabel}</span>
              <span className="hidden md:inline">{t.label !== t.shortLabel ? ` ${t.label.replace(t.shortLabel, "").trim()}` : ""}</span>
            </button>
          ))}
        </div>

        {tab === "stats"    && <StatsPanel />}
        {tab === "users"    && <UsersPanel currentUserId={user.id} />}
        {tab === "payments" && <PaymentLogsPanel />}
      </div>
    </Layout>
  );
}
