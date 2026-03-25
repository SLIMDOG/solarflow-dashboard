import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useListContacts, useCreateContact, useCreateAppointment } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  Search, Plus, Phone, MapPin, Loader2, Users2, ChevronRight,
  MessageSquare, Mail, Navigation, Upload, X, Map, FileText,
  MapPin as CheckInIcon, UserCheck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const ALL_TIME_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM",
];

const DISPOSITION_LABELS: Record<string, string> = {
  lead_no_show:          "No Show",
  lead_cancelled_door:   "Cancelled @ Door",
  lead_cancelled_before: "Cancelled Before",
  pitched_no_prop:       "No Prop Shown",
  pitched_prop:          "Prop Shown",
  not_pitched:           "Not Pitched",
  follow_up:             "Follow Up",
  sale:                  "Sale",
  no_sale:               "No Sale",
};

const DISPOSITION_COLORS: Record<string, string> = {
  lead_no_show:          "bg-red-500/15 text-red-300 border border-red-500/25",
  lead_cancelled_door:   "bg-orange-500/15 text-orange-300 border border-orange-500/25",
  lead_cancelled_before: "bg-orange-500/15 text-orange-300 border border-orange-500/25",
  pitched_no_prop:       "bg-yellow-500/15 text-yellow-300 border border-yellow-500/25",
  pitched_prop:          "bg-blue-500/15 text-blue-300 border border-blue-500/25",
  not_pitched:           "bg-gray-500/15 text-gray-300 border border-gray-500/25",
  follow_up:             "bg-purple-500/15 text-purple-300 border border-purple-500/25",
  sale:                  "bg-green-500/15 text-green-300 border border-green-500/25",
  no_sale:               "bg-red-500/15 text-red-300 border border-red-500/25",
};

function getDispositionBadge(disp?: string | null) {
  if (!disp) {
    return (
      <span className="px-2 py-0.5 rounded-md text-xs backdrop-blur-sm bg-blue-500/10 text-blue-300 border border-blue-500/20">
        New
      </span>
    );
  }
  const cls = DISPOSITION_COLORS[disp] || "bg-white/10 text-white/60 border border-white/10";
  const label = DISPOSITION_LABELS[disp] || disp.replace(/_/g, " ");
  return (
    <span className={`px-2 py-0.5 rounded-md text-xs font-medium uppercase tracking-wider backdrop-blur-sm ${cls}`}>
      {label}
    </span>
  );
}

function AddressMapDropdown({ address }: { address: string }) {
  const [open, setOpen] = useState(false);
  const encoded = encodeURIComponent(address);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="flex items-start gap-2 text-left w-full group/addr hover:text-primary transition-colors"
      >
        <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary/70 group-hover/addr:text-primary transition-colors" />
        <span className="text-sm text-muted-foreground group-hover/addr:text-white transition-colors line-clamp-2 underline-offset-2 group-hover/addr:underline">
          {address}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 top-full mt-1 z-50 bg-card/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl overflow-hidden min-w-[200px]"
              onClick={(e) => e.stopPropagation()}
            >
              <a
                href={`maps://?q=${encoded}`}
                className="flex items-center gap-3 px-4 py-3 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <Map className="w-4 h-4 text-primary" />
                Open in Apple Maps
              </a>
              <a
                href={`https://maps.google.com/?q=${encoded}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors border-t border-white/5"
                onClick={(e) => e.stopPropagation()}
              >
                <Map className="w-4 h-4 text-accent" />
                Open in Google Maps
              </a>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuickActionButtons({ phone, email }: { phone?: string | null; email?: string | null }) {
  const hasPhone = Boolean(phone);
  const hasEmail = Boolean(email);

  const btnCls = (enabled: boolean) =>
    `w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 ${
      enabled
        ? "bg-white/5 border-white/15 text-white/70 hover:bg-primary/20 hover:border-primary/50 hover:text-primary hover:scale-110 active:scale-95"
        : "bg-white/[0.02] border-white/5 text-white/20 cursor-not-allowed"
    }`;

  return (
    <div className="flex items-center gap-2 mt-3" onClick={(e) => e.stopPropagation()}>
      {hasPhone ? (
        <a href={`tel:${phone}`} title="Call" className={btnCls(true)}>
          <Phone className="w-4 h-4" />
        </a>
      ) : (
        <span className={btnCls(false)} title="No phone number"><Phone className="w-4 h-4" /></span>
      )}
      {hasPhone ? (
        <a href={`sms:${phone}`} title="Text" className={btnCls(true)}>
          <MessageSquare className="w-4 h-4" />
        </a>
      ) : (
        <span className={btnCls(false)} title="No phone number"><MessageSquare className="w-4 h-4" /></span>
      )}
      {hasEmail ? (
        <a href={`mailto:${email}`} title="Email" className={btnCls(true)}>
          <Mail className="w-4 h-4" />
        </a>
      ) : (
        <span className={btnCls(false)} title="No email"><Mail className="w-4 h-4" /></span>
      )}
    </div>
  );
}

function CheckInButton({ contactId, hasCoords }: { contactId: number; hasCoords: boolean }) {
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);

  const handleCheckIn = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (checkedIn) return;

    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }

    setChecking(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const token = localStorage.getItem("sf_token");
          const res = await fetch(`/api/contacts/${contactId}/check-in`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          });
          const data = await res.json();

          if (res.ok) {
            setCheckedIn(true);
            toast({ title: "✓ Checked In!", description: `Within ${data.distance}m of property.` });
          } else if (data.error === "Too Far") {
            toast({
              title: "Too Far Away",
              description: `You must be within 50ft. Currently ${data.distance}m away.`,
              variant: "destructive",
            });
          } else if (data.error === "No Location") {
            toast({ title: "No location stored", description: data.message, variant: "destructive" });
          } else {
            toast({ title: "Check-in failed", description: data.message, variant: "destructive" });
          }
        } catch {
          toast({ title: "Check-in error", variant: "destructive" });
        } finally {
          setChecking(false);
        }
      },
      () => {
        setChecking(false);
        toast({ title: "Location denied", description: "Enable location to check in.", variant: "destructive" });
      },
      { timeout: 10000 }
    );
  }, [contactId, checkedIn, toast]);

  return (
    <button
      type="button"
      onClick={handleCheckIn}
      disabled={checking || checkedIn}
      title={!hasCoords ? "No GPS coordinates stored for this lead" : checkedIn ? "Checked in!" : "Check in at this location"}
      className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-200 ${
        checkedIn
          ? "bg-green-500/20 border-green-500/40 text-green-400"
          : checking
          ? "bg-white/5 border-white/15 text-white/40 cursor-wait"
          : hasCoords
          ? "bg-white/5 border-white/15 text-white/70 hover:bg-green-500/20 hover:border-green-500/40 hover:text-green-400 hover:scale-110 active:scale-95"
          : "bg-white/[0.02] border-white/5 text-white/20 cursor-not-allowed"
      }`}
    >
      {checking ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : checkedIn ? (
        <UserCheck className="w-4 h-4" />
      ) : (
        <CheckInIcon className="w-4 h-4" />
      )}
    </button>
  );
}

export default function LeadsList() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [disposition, setDisposition] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const isCloser = user?.role === "closer";

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useListContacts({
    search: debouncedSearch || undefined,
    disposition: disposition !== "all" ? disposition : undefined,
    limit: 50,
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Leads</h1>
          <p className="text-muted-foreground mt-1">Manage your homeowners and pipeline.</p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20"
          onClick={() => setIsCreateOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" /> Create New Lead
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-card/40 backdrop-blur-md p-4 rounded-2xl border border-white/5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search names, addresses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-white/5 border-white/10 rounded-xl h-11 text-white"
          />
        </div>
        <Select value={disposition} onValueChange={setDisposition}>
          <SelectTrigger className="w-full sm:w-[200px] h-11 bg-white/5 border-white/10 rounded-xl text-white">
            <SelectValue placeholder="Filter Status" />
          </SelectTrigger>
          <SelectContent className="bg-popover border-white/10">
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="new">New (No Disposition)</SelectItem>
            <SelectItem value="lead_no_show">Lead No Show</SelectItem>
            <SelectItem value="lead_cancelled_door">Lead Cancelled At the Door</SelectItem>
            <SelectItem value="lead_cancelled_before">Lead Cancelled Before Appt</SelectItem>
            <SelectItem value="pitched_no_prop">Pitched - No Prop Shown</SelectItem>
            <SelectItem value="pitched_prop">Pitched - Prop Shown</SelectItem>
            <SelectItem value="not_pitched">Not Pitched</SelectItem>
            <SelectItem value="follow_up">Follow Up</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="h-56 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : data?.contacts.length === 0 ? (
        <div className="text-center py-20 bg-card/20 rounded-3xl border border-white/5 backdrop-blur-sm">
          <Users2 className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-xl font-medium text-white mb-2">No leads found</h3>
          <p className="text-muted-foreground mb-6">Try adjusting your search or create a new lead.</p>
          <Button className="bg-primary hover:bg-primary/90 rounded-xl" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Create New Lead
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.contacts.map((contact) => (
            <div
              key={contact.id}
              className="group cursor-pointer"
              onClick={() => navigate(`/contacts/${contact.id}`)}
            >
              <Card className="glass-panel border-white/5 rounded-2xl h-full hover:border-primary/40 hover:shadow-[0_8px_32px_0_rgba(14,165,233,0.12)] transition-all duration-300">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-display font-bold text-xl text-white group-hover:text-primary transition-colors line-clamp-1">
                      {contact.name}
                    </h3>
                    {getDispositionBadge(contact.disposition)}
                  </div>

                  {(contact as any).created_by_name && (
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <span className="text-white/30">Setter:</span>
                      <span className="text-white/60">{(contact as any).created_by_name}</span>
                    </p>
                  )}

                  <div className="flex items-center gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
                    <QuickActionButtons phone={contact.phone} email={contact.email} />
                    {isCloser && (
                      <CheckInButton
                        contactId={contact.id}
                        hasCoords={Boolean((contact as any).latitude && (contact as any).longitude)}
                      />
                    )}
                  </div>

                  <div className="mt-4 space-y-3">
                    <AddressMapDropdown address={contact.address} />
                    {contact.phone && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="w-3.5 h-3.5 flex-shrink-0 text-primary/60" />
                        <span className="text-sm">{contact.phone}</span>
                      </div>
                    )}
                  </div>

                  {contact.images && (contact.images as string[]).length > 0 && (
                    <div className="mt-4 flex gap-1.5 flex-wrap">
                      {(contact.images as string[]).slice(0, 4).map((img, i) => (
                        img.startsWith("data:image") ? (
                          <img
                            key={i}
                            src={img}
                            alt="Lead photo"
                            className="w-10 h-10 rounded-lg object-cover border border-white/10"
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <div key={i} className="w-10 h-10 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
                            <FileText className="w-4 h-4 text-white/40" />
                          </div>
                        )
                      ))}
                      {(contact.images as string[]).length > 4 && (
                        <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center text-xs text-white/60">
                          +{(contact.images as string[]).length - 4}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-5 pt-4 border-t border-white/5 flex items-center justify-between">
                    <span className="text-sm text-primary font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                      View Details <ChevronRight className="w-4 h-4" />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(contact.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      <CreateLeadModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
}

function CreateLeadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createContact = useCreateContact();
  const createAppointment = useCreateAppointment();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"lead" | "appointment">("lead");
  const [saving, setSaving] = useState(false);
  const [geolocating, setGeolocating] = useState(false);
  const [createdContactId, setCreatedContactId] = useState<number | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [selfAssign, setSelfAssign] = useState(true);

  const [leadForm, setLeadForm] = useState({
    name: "", address: "", phone: "", email: "",
    homeowner_name: "", roof_material: "", average_bill: "", notes: "",
  });
  const [apptForm, setApptForm] = useState({ date: "", time_slot: "" });
  const [slotAvailability, setSlotAvailability] = useState<Record<string, boolean>>({});
  const [loadingSlots, setLoadingSlots] = useState(false);

  const isCloser = user?.role === "closer";
  const isManagerOrOwner = user?.role === "manager" || user?.role === "owner";

  useEffect(() => {
    if (!apptForm.date || isCloser || isManagerOrOwner) {
      setSlotAvailability({});
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    fetch(`/api/availability?date=${apptForm.date}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        const map: Record<string, boolean> = {};
        if (data.slots) {
          for (const s of data.slots) map[s.time_slot] = s.available;
        }
        setSlotAvailability(map);
        if (apptForm.time_slot && map[apptForm.time_slot] === false) {
          setApptForm(prev => ({ ...prev, time_slot: "" }));
        }
      })
      .catch(() => setSlotAvailability({}))
      .finally(() => { if (!cancelled) setLoadingSlots(false); });
    return () => { cancelled = true; };
  }, [apptForm.date]);

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", description: "Your browser does not support geolocation.", variant: "destructive" });
      return;
    }
    setGeolocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { "Accept-Language": "en-US" } }
          );
          const data = await res.json();
          const addr = data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          setLeadForm(prev => ({ ...prev, address: addr }));
          toast({ title: "Location found", description: "Address has been auto-filled." });
        } catch {
          setLeadForm(prev => ({ ...prev, address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` }));
          toast({ title: "Address lookup failed", description: "Coordinates filled instead.", variant: "destructive" });
        } finally {
          setGeolocating(false);
        }
      },
      (err) => {
        setGeolocating(false);
        const msgs: Record<number, string> = {
          1: "Location permission denied. Please allow location access.",
          2: "Could not determine your location.",
          3: "Location request timed out.",
        };
        toast({ title: "Geolocation failed", description: msgs[err.code] || "Unknown error.", variant: "destructive" });
      },
      { timeout: 10000, maximumAge: 30000 }
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      if (!file.type.startsWith("image/")) {
        toast({ title: "Images only", description: `${file.name} is not an image.`, variant: "destructive" });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "File too large", description: `${file.name} exceeds 5MB limit.`, variant: "destructive" });
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result as string;
        setUploadedImages(prev => [...prev, result]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadForm.name || !leadForm.address) return;
    setSaving(true);
    try {
      const contact = await createContact.mutateAsync({
        data: {
          name: leadForm.name,
          address: leadForm.address,
          phone: leadForm.phone || undefined,
          email: leadForm.email || undefined,
          homeowner_name: leadForm.homeowner_name || undefined,
          roof_material: leadForm.roof_material || undefined,
          average_bill: leadForm.average_bill ? Number(leadForm.average_bill) : undefined,
          notes: leadForm.notes || undefined,
          images: uploadedImages.length > 0 ? uploadedImages : undefined,
        } as any,
      });
      setCreatedContactId(contact.id);
      queryClient.invalidateQueries();
      setStep("appointment");
    } catch {
      toast({ title: "Error creating lead", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdContactId || !apptForm.date || !apptForm.time_slot) return;
    setSaving(true);
    try {
      await createAppointment.mutateAsync({
        data: {
          contact_id: createdContactId,
          date: apptForm.date,
          time_slot: apptForm.time_slot,
          ...(isCloser && selfAssign ? { self_assign: true } : {}),
        } as any,
      });
      queryClient.invalidateQueries();
      toast({
        title: "Lead & Appointment Created!",
        description: isCloser && selfAssign
          ? "Appointment assigned to you."
          : "Closer is being auto-assigned via round-robin.",
      });
      handleClose();
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "Error creating appointment";
      toast({ title: "Failed to Schedule", description: msg, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSkipAppointment = () => {
    toast({ title: "Lead Created", description: "You can schedule an appointment later." });
    handleClose();
  };

  const handleClose = () => {
    setStep("lead");
    setCreatedContactId(null);
    setUploadedImages([]);
    setSelfAssign(true);
    setLeadForm({ name: "", address: "", phone: "", email: "", homeowner_name: "", roof_material: "", average_bill: "", notes: "" });
    setApptForm({ date: "", time_slot: "" });
    setSlotAvailability({});
    onClose();
  };

  const inputCls = "bg-white/5 border-white/10 text-white placeholder:text-muted-foreground rounded-xl";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-2xl font-display text-white">
              {step === "lead" ? "Create New Lead" : "Schedule Appointment"}
            </DialogTitle>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className={step === "lead" ? "text-primary font-semibold" : ""}>1. Lead Info</span>
              <ChevronRight className="w-3 h-3" />
              <span className={step === "appointment" ? "text-primary font-semibold" : ""}>2. Appointment</span>
            </div>
          </div>
          <DialogDescription className="sr-only">
            {step === "lead" ? "Enter lead information" : "Schedule an appointment for this lead"}
          </DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {step === "lead" ? (
            <motion.form
              key="lead"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleLeadSubmit}
              className="space-y-5 mt-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-2">
                  <Label className="text-white/80">Full Name <span className="text-red-400">*</span></Label>
                  <Input
                    required
                    placeholder="John Smith"
                    value={leadForm.name}
                    onChange={e => setLeadForm({ ...leadForm, name: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="col-span-2 space-y-2">
                  <Label className="text-white/80">Property Address <span className="text-red-400">*</span></Label>
                  <div className="flex gap-2">
                    <Input
                      required
                      placeholder="123 Solar St, Atlanta, GA"
                      value={leadForm.address}
                      onChange={e => setLeadForm({ ...leadForm, address: e.target.value })}
                      className={`${inputCls} flex-1`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleGeolocate}
                      disabled={geolocating}
                      className="border-white/10 bg-white/5 text-white/70 hover:bg-primary/20 hover:text-primary hover:border-primary/40 rounded-xl px-3 flex-shrink-0"
                      title="Use current location"
                    >
                      {geolocating
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : <Navigation className="w-4 h-4" />
                      }
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-white/80">Phone</Label>
                  <Input
                    type="tel"
                    placeholder="(555) 000-0000"
                    value={leadForm.phone}
                    onChange={e => setLeadForm({ ...leadForm, phone: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white/80">Email</Label>
                  <Input
                    type="email"
                    placeholder="john@email.com"
                    value={leadForm.email}
                    onChange={e => setLeadForm({ ...leadForm, email: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white/80">Homeowner Name</Label>
                  <Input
                    placeholder="If different from contact"
                    value={leadForm.homeowner_name}
                    onChange={e => setLeadForm({ ...leadForm, homeowner_name: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white/80">Average Electric Bill</Label>
                  <Input
                    type="number"
                    placeholder="$200"
                    value={leadForm.average_bill}
                    onChange={e => setLeadForm({ ...leadForm, average_bill: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label className="text-white/80">Roof Type</Label>
                  <Select value={leadForm.roof_material} onValueChange={v => setLeadForm({ ...leadForm, roof_material: v })}>
                    <SelectTrigger className={inputCls}>
                      <SelectValue placeholder="Select roof type..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-white/10">
                      <SelectItem value="asphalt_shingle">Asphalt Shingle</SelectItem>
                      <SelectItem value="metal">Metal</SelectItem>
                      <SelectItem value="tile">Tile / Clay</SelectItem>
                      <SelectItem value="flat">Flat / TPO</SelectItem>
                      <SelectItem value="slate">Slate</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-2">
                  <Label className="text-white/80">Notes</Label>
                  <Textarea
                    placeholder="Anything the closer should know..."
                    value={leadForm.notes}
                    onChange={e => setLeadForm({ ...leadForm, notes: e.target.value })}
                    className={`${inputCls} resize-none h-20`}
                  />
                </div>

                <div className="col-span-2 space-y-2">
                  <Label className="text-white/80">Photos</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-white/10 rounded-xl p-4 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-all"
                  >
                    <Upload className="w-5 h-5 mx-auto mb-1 text-white/40" />
                    <p className="text-xs text-white/50">Click to upload photos (max 5MB each)</p>
                  </div>
                  {uploadedImages.length > 0 && (
                    <div className="flex gap-2 flex-wrap mt-2">
                      {uploadedImages.map((img, i) => (
                        <div key={i} className="relative group/img">
                          <img src={img} alt="" className="w-14 h-14 object-cover rounded-lg border border-white/10" />
                          <button
                            type="button"
                            onClick={() => setUploadedImages(prev => prev.filter((_, idx) => idx !== i))}
                            className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity"
                          >
                            <X className="w-3 h-3 text-white" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={handleClose} className="text-white hover:bg-white/5 rounded-xl flex-1">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving || !leadForm.name || !leadForm.address}
                  className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Next: Schedule Appointment
                </Button>
              </div>
            </motion.form>
          ) : (
            <motion.form
              key="appointment"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              onSubmit={handleAppointmentSubmit}
              className="space-y-5 mt-4"
            >
              {isCloser ? (
                <div
                  className="p-4 rounded-xl bg-primary/10 border border-primary/20 cursor-pointer select-none"
                  onClick={() => setSelfAssign(v => !v)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      role="switch"
                      aria-checked={selfAssign}
                      className={`w-10 h-5 rounded-full relative transition-colors duration-200 flex-shrink-0 ${selfAssign ? "bg-primary" : "bg-white/15"}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${selfAssign ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Assign to myself</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {selfAssign ? "This appointment will go directly to you." : "Appointment will be assigned via round-robin."}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-sm text-blue-300">
                  Appointment will be auto-assigned to the next available closer via round-robin.
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white/80">Appointment Date <span className="text-red-400">*</span></Label>
                  <Input
                    type="date"
                    required
                    value={apptForm.date}
                    onChange={e => setApptForm({ ...apptForm, date: e.target.value })}
                    className={`${inputCls} [color-scheme:dark]`}
                    min={new Date().toISOString().split("T")[0]}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white/80 flex items-center gap-2">
                    Time Slot <span className="text-red-400">*</span>
                    {loadingSlots && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
                  </Label>
                  <Select
                    value={apptForm.time_slot}
                    onValueChange={v => setApptForm({ ...apptForm, time_slot: v })}
                    disabled={!apptForm.date || loadingSlots}
                  >
                    <SelectTrigger className={inputCls}>
                      <SelectValue placeholder={!apptForm.date ? "Select a date first..." : loadingSlots ? "Checking availability..." : "Select time..."} />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-white/10">
                      {ALL_TIME_SLOTS.map(t => {
                        const hasData = Object.keys(slotAvailability).length > 0;
                        const available = !hasData || slotAvailability[t] !== false;
                        return (
                          <SelectItem
                            key={t}
                            value={t}
                            disabled={!available}
                            className={!available ? "opacity-40 line-through" : ""}
                          >
                            {t}{!available ? " — No Closers Available" : ""}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {apptForm.date && !loadingSlots && Object.keys(slotAvailability).length > 0 &&
                    Object.values(slotAvailability).every(v => !v) && (
                    <p className="text-xs text-red-400 mt-1">No closers are available on this date. Try a different day.</p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={handleSkipAppointment} className="text-muted-foreground hover:text-white hover:bg-white/5 rounded-xl">
                  Skip for now
                </Button>
                <Button type="button" variant="ghost" onClick={() => setStep("lead")} className="text-white hover:bg-white/5 rounded-xl">
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={saving || !apptForm.date || !apptForm.time_slot}
                  className="bg-primary hover:bg-primary/90 text-white rounded-xl flex-1"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {isCloser && selfAssign ? "Create & Assign to Me" : "Create & Auto-Assign Closer"}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
