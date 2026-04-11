import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { OsmMap, type MapMarker } from "@/components/osm-map";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Truck, MapPin, RefreshCw, AlertCircle, Clock,
  Activity, CheckCircle, Navigation, Package,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { getAccessToken } from "@/lib/auth";
import { motion } from "framer-motion";

interface DeliveryLocation {
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  updatedAt: string;
}

interface ActiveDelivery {
  orderId: number;
  status: string;
  currentStatus: string | null;
  buyerName: string;
  farmerName: string;
  transporterName: string | null;
  transporterId: number | null;
  lastLocation: DeliveryLocation | null;
}

const MARKER_COLORS: MapMarker["color"][] = ["blue", "red", "green", "orange", "purple"];
const COLOR_HEX: Record<string, string> = {
  blue: "#2563eb", red: "#dc2626", green: "#16a34a", orange: "#ea580c", purple: "#9333ea",
};

function useAdminDeliveries() {
  return useQuery<ActiveDelivery[]>({
    queryKey: ["admin-deliveries"],
    queryFn: async () => {
      const token = getAccessToken();
      const res = await fetch("/api/admin/deliveries", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as any).error ?? "Failed to load deliveries");
      }
      return res.json();
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export default function AdminDeliveries() {
  const [, setLocation] = useLocation();
  const { data: deliveries = [], isLoading, isError, refetch, isFetching, dataUpdatedAt } = useAdminDeliveries();

  const withGPS = deliveries.filter((d) => d.lastLocation?.latitude != null);
  const withoutGPS = deliveries.filter((d) => d.lastLocation?.latitude == null);

  const markers: MapMarker[] = withGPS.map((d, i) => ({
    lat: d.lastLocation!.latitude!,
    lng: d.lastLocation!.longitude!,
    label: `#${d.orderId} · ${d.transporterName ?? "Transporter"}\n${d.lastLocation?.locationName ?? ""}\nBuyer: ${d.buyerName}`,
    color: MARKER_COLORS[i % MARKER_COLORS.length],
  }));

  return (
    <Layout>
      {/* ── Admin header bar ─────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 border-b border-slate-700">
        <div className="container mx-auto px-4 py-4 max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">Admin Console</span>
              </div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Live Delivery Operations
              </h1>
            </div>
            <div className="flex items-center gap-3">
              {dataUpdatedAt > 0 && (
                <span className="text-slate-400 text-xs flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Updated {format(new Date(dataUpdatedAt), "h:mm:ss a")}
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
                className="gap-1.5 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </div>

          {/* Live stats bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            {[
              { label: "Total In-Transit", value: deliveries.length, icon: Activity, color: "text-blue-400", bg: "bg-blue-500/10" },
              { label: "GPS Active", value: withGPS.length, icon: Navigation, color: "text-green-400", bg: "bg-green-500/10" },
              { label: "No GPS", value: withoutGPS.length, icon: MapPin, color: "text-amber-400", bg: "bg-amber-500/10" },
              { label: "Transporters", value: new Set(deliveries.map((d) => d.transporterId).filter(Boolean)).size, icon: Truck, color: "text-purple-400", bg: "bg-purple-500/10" },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className={`${bg} rounded-lg p-3 border border-white/5`}>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`h-4 w-4 ${color}`} />
                  <span className="text-slate-400 text-xs">{label}</span>
                </div>
                <div className="text-2xl font-bold text-white">
                  {isLoading ? <Skeleton className="h-7 w-8 bg-slate-700" /> : value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-5 max-w-7xl space-y-5">

        {isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              Failed to load deliveries. Make sure your account has admin access.
              <Button variant="ghost" size="sm" onClick={() => refetch()}>Retry</Button>
            </AlertDescription>
          </Alert>
        )}

        {/* ── Full-width map ──────────────────────────────────────────────── */}
        <Card className="overflow-hidden shadow-lg border-border/50">
          <div className="flex items-center justify-between px-4 py-2.5 bg-muted/30 border-b">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <span className="font-semibold text-sm">Live Delivery Map</span>
              {markers.length > 0 && (
                <Badge variant="secondary" className="text-[10px]">{markers.length} tracked</Badge>
              )}
            </div>
            {/* Legend */}
            {markers.length > 0 && (
              <div className="hidden sm:flex items-center gap-3">
                {markers.slice(0, 5).map((m, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLOR_HEX[m.color ?? "blue"] }} />
                    <span className="text-[10px] text-muted-foreground">#{deliveries[i]?.orderId}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {isLoading ? (
            <Skeleton className="h-[300px] md:h-[460px] w-full rounded-none" />
          ) : (
            <OsmMap
              markers={markers}
              zoom={deliveries.length === 0 ? 6 : 7}
              height="clamp(280px, 45vw, 460px)"
              className="rounded-none border-0"
            />
          )}
          {deliveries.length === 0 && !isLoading && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-background/90 backdrop-blur-sm rounded-xl px-6 py-4 text-center shadow-lg border">
                <Truck className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="font-semibold text-sm">No active deliveries</p>
                <p className="text-xs text-muted-foreground">Map will populate when orders are in transit</p>
              </div>
            </div>
          )}
        </Card>

        {/* ── Delivery cards ──────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">
              Active Deliveries
              {withoutGPS.length > 0 && (
                <span className="text-xs font-normal text-muted-foreground ml-2">
                  · {withoutGPS.length} without GPS
                </span>
              )}
            </h2>
          </div>

          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
            </div>
          ) : deliveries.length === 0 ? (
            <div className="text-center py-16 bg-muted/20 rounded-2xl border-2 border-dashed">
              <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <Package className="h-7 w-7 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-1">No active deliveries</h3>
              <p className="text-sm text-muted-foreground">All orders are pending assignment or already delivered.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {deliveries.map((d, i) => {
                const hasGPS = d.lastLocation?.latitude != null;
                const colorIdx = withGPS.findIndex((x) => x.orderId === d.orderId);
                const markerColor = hasGPS ? MARKER_COLORS[colorIdx % MARKER_COLORS.length] : undefined;

                return (
                  <motion.div
                    key={d.orderId}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: i * 0.04 }}
                  >
                    <Card
                      className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all duration-200 overflow-hidden"
                      onClick={() => setLocation(`/orders/${d.orderId}`)}
                    >
                      {/* Color accent top bar */}
                      <div
                        className="h-1 w-full"
                        style={{ backgroundColor: markerColor ? COLOR_HEX[markerColor] : "#e2e8f0" }}
                      />
                      <CardContent className="p-4 space-y-3">
                        {/* Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {markerColor && (
                              <span className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLOR_HEX[markerColor] }} />
                            )}
                            <span className="font-bold text-sm">Order #{d.orderId}</span>
                          </div>
                          <Badge
                            variant={hasGPS ? "default" : "secondary"}
                            className={`text-[10px] gap-1 ${hasGPS ? "bg-green-500/10 text-green-700 border-green-200" : ""}`}
                          >
                            {hasGPS ? <><Navigation className="h-2.5 w-2.5" /> GPS Live</> : "No GPS"}
                          </Badge>
                        </div>

                        {/* People */}
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs">
                            <div className="h-5 w-5 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                              <Truck className="h-3 w-3 text-orange-600" />
                            </div>
                            <span className="font-medium text-foreground truncate">{d.transporterName ?? "Unassigned"}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground ml-0.5">
                            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">Farmer</span>
                            <span className="truncate">{d.farmerName}</span>
                            <span className="text-muted-foreground/50">→</span>
                            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">Buyer</span>
                            <span className="truncate">{d.buyerName}</span>
                          </div>
                        </div>

                        {/* Location */}
                        {d.lastLocation ? (
                          <div className="rounded-lg bg-muted/50 p-2.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-medium">
                              <MapPin className="h-3 w-3 text-primary flex-shrink-0" />
                              <span className="truncate">{d.lastLocation.locationName || "Location shared"}</span>
                            </div>
                            {d.lastLocation.latitude && (
                              <div className="text-[10px] text-muted-foreground ml-4">
                                {d.lastLocation.latitude.toFixed(4)}, {d.lastLocation.longitude?.toFixed(4)}
                              </div>
                            )}
                            <div className="text-[10px] text-muted-foreground ml-4 flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" />
                              {formatDistanceToNow(new Date(d.lastLocation.updatedAt), { addSuffix: true })}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg bg-muted/30 border border-dashed p-2.5 text-center">
                            <p className="text-[11px] text-muted-foreground">Awaiting GPS update from transporter</p>
                          </div>
                        )}

                        {/* View link */}
                        <div className="flex items-center justify-end">
                          <span className="text-xs text-primary font-medium flex items-center gap-1">
                            View order <CheckCircle className="h-3 w-3" />
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
