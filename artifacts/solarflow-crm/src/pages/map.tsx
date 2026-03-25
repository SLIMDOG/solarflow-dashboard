import { useState, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useListMapPins, useCreateMapPin, useUpdateMapPin } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, X, Home, Clock, CheckCircle2, XCircle, AlertCircle, Search, Loader2, Trash2, User } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import L from "leaflet";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

type PinStatus = "not_home" | "come_back" | "not_interested" | "ignored" | "interested" | "none";

const DISPOSITIONS: { value: PinStatus; label: string; color: string; bg: string; icon: typeof Home }[] = [
  { value: "interested", label: "Interested", color: "#22c55e", bg: "bg-green-500/20 text-green-300 border-green-500/30", icon: CheckCircle2 },
  { value: "not_home", label: "Not Home", color: "#eab308", bg: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30", icon: Home },
  { value: "come_back", label: "Come Back", color: "#f97316", bg: "bg-orange-500/20 text-orange-300 border-orange-500/30", icon: Clock },
  { value: "not_interested", label: "Not Interested", color: "#ef4444", bg: "bg-red-500/20 text-red-300 border-red-500/30", icon: XCircle },
  { value: "ignored", label: "Ignored", color: "#94a3b8", bg: "bg-slate-500/20 text-slate-300 border-slate-500/30", icon: AlertCircle },
];

// ~15 metres in degrees latitude (approx at mid-latitudes)
const PROXIMITY_THRESHOLD_DEG = 0.000135;

function makeColoredIcon(color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="
      width: 28px; height: 28px; border-radius: 50% 50% 50% 0; background: ${color};
      border: 2px solid white; transform: rotate(-45deg);
      box-shadow: 0 2px 8px rgba(0,0,0,0.4);
    "></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

const PENDING_ICON = makeColoredIcon("#0ea5e9");

function pinColor(status: PinStatus): string {
  switch (status) {
    case "interested": return "#22c55e";
    case "not_home": return "#eab308";
    case "come_back": return "#f97316";
    case "not_interested": return "#ef4444";
    case "ignored": return "#94a3b8";
    default: return "#64748b";
  }
}

function dispositionBadge(status: PinStatus) {
  return DISPOSITIONS.find(d => d.value === status);
}

type PendingPin = {
  lat: number;
  lng: number;
  address: string;
  loading: boolean;
};

function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function getAuthToken(): string {
  return localStorage.getItem("sf_token") || "";
}

async function deleteMapPin(id: number): Promise<void> {
  const res = await fetch(`/api/map/pins/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getAuthToken()}` },
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(`Delete failed: ${res.status}`);
  }
}

export default function CanvassingMap() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: pins, isLoading: pinsLoading } = useListMapPins();
  const createPin = useCreateMapPin();
  const updatePin = useUpdateMapPin();

  const [pendingPin, setPendingPin] = useState<PendingPin | null>(null);
  const [selectedDisposition, setSelectedDisposition] = useState<PinStatus | "">("");
  const [homeownerName, setHomeownerName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingPinId, setDeletingPinId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<number | null>(null);

  const center: [number, number] = [33.749, -84.388];

  const reverseGeocode = useCallback(async (lat: number, lng: number): Promise<string> => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    } catch {
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
  }, []);

  const findNearbyPin = useCallback((lat: number, lng: number) => {
    if (!pins) return null;
    return pins.find(p => {
      const dlat = Math.abs(p.latitude - lat);
      const dlng = Math.abs(p.longitude - lng);
      return dlat < PROXIMITY_THRESHOLD_DEG && dlng < PROXIMITY_THRESHOLD_DEG;
    }) ?? null;
  }, [pins]);

  const handleMapClick = useCallback(async (lat: number, lng: number) => {
    const nearby = findNearbyPin(lat, lng);
    if (nearby) {
      setSelectedPinId(nearby.id);
      toast({ title: "Pin already exists here", description: "Use the status buttons in the popup to update it." });
      return;
    }
    setPendingPin({ lat, lng, address: "Loading address...", loading: true });
    setSelectedDisposition("");
    setHomeownerName("");
    setNotes("");
    const address = await reverseGeocode(lat, lng);
    setPendingPin({ lat, lng, address, loading: false });
  }, [reverseGeocode, findNearbyPin, toast]);

  const handleSavePin = async () => {
    if (!pendingPin || !selectedDisposition) return;
    setSaving(true);
    try {
      await createPin.mutateAsync({
        data: {
          latitude: pendingPin.lat,
          longitude: pendingPin.lng,
          address: pendingPin.address,
          status: selectedDisposition as PinStatus,
          homeowner_name: homeownerName || undefined,
          notes: notes || undefined,
        } as any,
      });
      toast({ title: "Pin saved", description: `Marked as ${selectedDisposition.replace("_", " ")}` });
      queryClient.invalidateQueries();
      setPendingPin(null);
      setSelectedDisposition("");
      setHomeownerName("");
      setNotes("");
    } catch {
      toast({ title: "Failed to save pin", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePin = async (id: number, status: PinStatus) => {
    try {
      await updatePin.mutateAsync({ id, data: { status } });
      toast({ title: "Pin updated" });
      queryClient.invalidateQueries();
    } catch {
      toast({ title: "Failed to update pin", variant: "destructive" });
    }
  };

  const handleDeletePin = async (id: number) => {
    setDeletingPinId(id);
    try {
      await deleteMapPin(id);
      toast({ title: "Pin removed" });
      queryClient.invalidateQueries();
      if (selectedPinId === id) setSelectedPinId(null);
    } catch {
      toast({ title: "Failed to remove pin", variant: "destructive" });
    } finally {
      setDeletingPinId(null);
    }
  };

  const filteredPins = pins?.filter(p => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.address?.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q) ||
      (p as any).homeowner_name?.toLowerCase().includes(q)
    );
  });

  const pinStats = pins ? {
    total: pins.length,
    interested: pins.filter(p => p.status === "interested").length,
    notHome: pins.filter(p => p.status === "not_home").length,
    comeBack: pins.filter(p => p.status === "come_back").length,
    notInterested: pins.filter(p => p.status === "not_interested").length,
  } : null;

  return (
    <div className="space-y-4 animate-in fade-in duration-500 h-[calc(100vh-6rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Canvassing Map</h1>
        <p className="text-muted-foreground mt-1">Click anywhere on the map to tag a property. Clicking near an existing pin will select it.</p>
      </div>

      {/* Stats bar */}
      {pinStats && (
        <div className="flex gap-3 flex-wrap">
          <div className="glass-panel border border-white/5 rounded-xl px-4 py-2 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-white font-semibold">{pinStats.total}</span>
            <span className="text-xs text-muted-foreground">Total</span>
          </div>
          {DISPOSITIONS.slice(0, 4).map(d => (
            <div key={d.value} className={`glass-panel border rounded-xl px-4 py-2 flex items-center gap-2 ${d.bg}`} style={{ borderColor: `${d.color}30` }}>
              <d.icon className="w-3.5 h-3.5" style={{ color: d.color }} />
              <span className="text-sm font-semibold">{pinStats[d.value === "not_home" ? "notHome" : d.value === "come_back" ? "comeBack" : d.value === "not_interested" ? "notInterested" : d.value] ?? 0}</span>
              <span className="text-xs opacity-70">{d.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-4 flex-1 overflow-hidden min-h-0">
        {/* Map */}
        <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden flex-1 relative z-0">
          <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%", background: "#09090b" }} zoomControl={true}>
            <TileLayer
              attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
            <MapClickHandler onMapClick={handleMapClick} />

            {/* Existing pins */}
            {pins?.map(pin => (
              <Marker
                key={pin.id}
                position={[pin.latitude, pin.longitude]}
                icon={makeColoredIcon(pinColor(pin.status as PinStatus))}
                eventHandlers={{ click: () => setSelectedPinId(pin.id) }}
              >
                <Popup className="custom-popup">
                  <div className="p-2 min-w-[220px]">
                    {(pin as any).homeowner_name && (
                      <p className="font-bold text-slate-800 text-sm mb-0.5 leading-tight flex items-center gap-1">
                        <span className="text-slate-500">👤</span> {(pin as any).homeowner_name}
                      </p>
                    )}
                    <p className="text-slate-600 text-xs mb-2 leading-tight">{pin.address || "Unknown Address"}</p>
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: pinColor(pin.status as PinStatus) }}
                      >
                        {pin.status.replace("_", " ")}
                      </span>
                    </div>
                    {pin.notes && <p className="text-xs text-slate-600 mb-2">{pin.notes}</p>}
                    <div className="flex flex-wrap gap-1 mb-2">
                      {DISPOSITIONS.map(d => (
                        <button
                          key={d.value}
                          className="text-[10px] px-2 py-0.5 rounded border font-medium transition-colors"
                          style={{
                            borderColor: d.color,
                            color: d.color,
                            backgroundColor: pin.status === d.value ? `${d.color}20` : "transparent"
                          }}
                          onClick={() => handleUpdatePin(pin.id, d.value)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <button
                      className="flex items-center gap-1 text-[10px] text-red-500 border border-red-300 rounded px-2 py-0.5 hover:bg-red-50 transition-colors w-full justify-center mt-1"
                      onClick={() => handleDeletePin(pin.id)}
                      disabled={deletingPinId === pin.id}
                    >
                      {deletingPinId === pin.id ? (
                        <><span className="animate-spin inline-block w-3 h-3 border border-red-400 border-t-transparent rounded-full mr-1" /> Removing...</>
                      ) : (
                        <><Trash2 className="w-3 h-3 mr-0.5" /> Remove Pin</>
                      )}
                    </button>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Pending pin */}
            {pendingPin && (
              <Marker position={[pendingPin.lat, pendingPin.lng]} icon={PENDING_ICON}>
                <Popup>
                  <div className="p-1">
                    <p className="text-xs text-slate-600">New pin — use the side panel to save</p>
                  </div>
                </Popup>
              </Marker>
            )}
          </MapContainer>
        </Card>

        {/* Side Panel */}
        <div className="w-80 flex flex-col gap-4 overflow-hidden">
          {/* New pin panel */}
          <AnimatePresence mode="wait">
            {pendingPin ? (
              <motion.div
                key="pending"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25 }}
                className="glass-panel border border-primary/30 rounded-2xl p-4 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    <span className="text-sm font-semibold text-white">New Property Pin</span>
                  </div>
                  <button onClick={() => setPendingPin(null)} className="text-muted-foreground hover:text-white transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                  {pendingPin.loading ? (
                    <div className="flex items-center gap-2 text-muted-foreground text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Finding address...</span>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground mb-1">Address</p>
                      <p className="text-sm text-white leading-snug">{pendingPin.address}</p>
                      <p className="text-xs text-muted-foreground mt-1">{pendingPin.lat.toFixed(5)}, {pendingPin.lng.toFixed(5)}</p>
                    </>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><User className="w-3 h-3" /> Homeowner Name</p>
                  <Input
                    placeholder="e.g. Jane Smith (optional)"
                    value={homeownerName}
                    onChange={e => setHomeownerName(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-muted-foreground rounded-xl h-8 text-sm"
                  />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-2">Disposition</p>
                  <div className="grid grid-cols-1 gap-2">
                    {DISPOSITIONS.map(d => (
                      <button
                        key={d.value}
                        onClick={() => setSelectedDisposition(d.value)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${
                          selectedDisposition === d.value
                            ? `${d.bg} border-current`
                            : "bg-white/5 border-white/5 text-muted-foreground hover:bg-white/10"
                        }`}
                      >
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Textarea
                  placeholder="Notes (optional)"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="bg-white/5 border-white/10 text-white placeholder:text-muted-foreground rounded-xl resize-none h-20"
                />

                <Button
                  className="w-full bg-primary text-white rounded-xl font-semibold"
                  onClick={handleSavePin}
                  disabled={!selectedDisposition || saving || pendingPin.loading}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <MapPin className="w-4 h-4 mr-2" />}
                  {saving ? "Saving..." : "Save Pin"}
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="tip"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="glass-panel border border-white/5 rounded-2xl p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-white">Click the map</span>
                </div>
                <p className="text-xs text-muted-foreground">Tap any location to add a canvassing pin. Clicking near an existing pin selects it for update. The address is looked up automatically.</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Search + list */}
          <div className="glass-panel border border-white/5 rounded-2xl p-4 flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center gap-2 mb-3">
              <Search className="w-4 h-4 text-muted-foreground shrink-0" />
              <Input
                placeholder="Search pins..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-muted-foreground rounded-xl h-8 text-sm"
              />
            </div>

            <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wide">
              {filteredPins?.length || 0} Pins
            </p>

            <div className="overflow-y-auto flex-1 space-y-2 pr-1">
              {pinsLoading ? (
                Array(4).fill(0).map((_, i) => (
                  <div key={i} className="h-14 rounded-xl bg-white/5 animate-pulse" />
                ))
              ) : filteredPins?.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No pins found.</p>
              ) : (
                filteredPins?.map(pin => {
                  const disp = dispositionBadge(pin.status as PinStatus);
                  return (
                    <div
                      key={pin.id}
                      className={`p-3 rounded-xl border cursor-pointer transition-all hover:bg-white/10 ${
                        selectedPinId === pin.id ? "bg-white/10 border-white/20" : "bg-white/5 border-white/5"
                      }`}
                      onClick={() => setSelectedPinId(selectedPinId === pin.id ? null : pin.id)}
                    >
                      {(pin as any).homeowner_name && (
                        <p className="text-xs font-semibold text-primary/90 mb-0.5 flex items-center gap-1">
                          <User className="w-3 h-3" /> {(pin as any).homeowner_name}
                        </p>
                      )}
                      <p className="text-sm font-medium text-white truncate leading-tight">
                        {pin.address || `${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}`}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span
                          className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: pinColor(pin.status as PinStatus) }}
                        >
                          {pin.status.replace("_", " ")}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">
                            {formatDistanceToNow(new Date(pin.updated_at), { addSuffix: true })}
                          </span>
                          <button
                            className="text-red-400/60 hover:text-red-400 transition-colors"
                            onClick={(e) => { e.stopPropagation(); handleDeletePin(pin.id); }}
                            disabled={deletingPinId === pin.id}
                            title="Remove pin"
                          >
                            {deletingPinId === pin.id
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <Trash2 className="w-3 h-3" />
                            }
                          </button>
                        </div>
                      </div>
                      {pin.notes && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">{pin.notes}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Color legend */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Legend:</span>
        {DISPOSITIONS.map(d => (
          <div key={d.value} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="text-xs text-muted-foreground">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
