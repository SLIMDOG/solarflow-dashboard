import { useState, useEffect } from "react";
import { useGetMyAvailability, useUpdateMyAvailability } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Save, Ban, Trash2, Plus, Calendar, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { motion } from "framer-motion";

const DAYS_OF_WEEK = [
  { id: 1, name: "Mon", full: "Monday" },
  { id: 2, name: "Tue", full: "Tuesday" },
  { id: 3, name: "Wed", full: "Wednesday" },
  { id: 4, name: "Thu", full: "Thursday" },
  { id: 5, name: "Fri", full: "Friday" },
  { id: 6, name: "Sat", full: "Saturday" },
  { id: 0, name: "Sun", full: "Sunday" },
];

const ALL_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM",
];

type DaySlots = Record<string, string[]>;

function defaultDaySlots(): DaySlots {
  return { "1": [...ALL_SLOTS], "2": [...ALL_SLOTS], "3": [...ALL_SLOTS], "4": [...ALL_SLOTS], "5": [...ALL_SLOTS] };
}

type BlockEntry = { dates: string[]; slots: string[]; note: string };

export default function Availability() {
  const { user } = useAuth();
  const { data, isLoading } = useGetMyAvailability();
  const mutation = useUpdateMyAvailability();
  const { toast } = useToast();

  const [daySlots, setDaySlots] = useState<DaySlots>(defaultDaySlots());
  const [isSaving, setIsSaving] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [pendingBlock, setPendingBlock] = useState<BlockEntry>({ dates: [], slots: [], note: "" });
  const [blockDateInput, setBlockDateInput] = useState("");
  const [blocks, setBlocks] = useState<BlockEntry[]>([]);
  const [blockSaving, setBlockSaving] = useState(false);

  useEffect(() => {
    if (data) {
      const ds = (data as any).day_slots;
      setDaySlots(ds && typeof ds === "object" ? ds : defaultDaySlots());
    }
  }, [data]);

  const toggleSlot = (dayId: number, slot: string) => {
    const key = String(dayId);
    setDaySlots(prev => {
      const current = prev[key] || [];
      return {
        ...prev,
        [key]: current.includes(slot) ? current.filter(s => s !== slot) : [...current, slot],
      };
    });
  };

  const toggleEntireDay = (dayId: number) => {
    const key = String(dayId);
    setDaySlots(prev => {
      const current = prev[key] || [];
      return { ...prev, [key]: current.length > 0 ? [] : [...ALL_SLOTS] };
    });
  };

  const setAllDaysToSlot = (slot: string) => {
    setDaySlots(prev => {
      const next = { ...prev };
      DAYS_OF_WEEK.forEach(d => {
        const key = String(d.id);
        const current = next[key] || [];
        if (current.includes(slot)) {
          next[key] = current.filter(s => s !== slot);
        } else {
          next[key] = [...current, slot];
        }
      });
      return next;
    });
  };

  const isSlotActive = (dayId: number, slot: string) => {
    const key = String(dayId);
    return (daySlots[key] || []).includes(slot);
  };

  const isDayActive = (dayId: number) => {
    return (daySlots[String(dayId)] || []).length > 0;
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await mutation.mutateAsync({ data: { day_slots: daySlots } as any });
      toast({ title: "Availability saved", description: "Your weekly schedule has been updated." });
    } catch {
      toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const addBlockDate = () => {
    if (!blockDateInput || pendingBlock.dates.includes(blockDateInput)) return;
    setPendingBlock(prev => ({ ...prev, dates: [...prev.dates, blockDateInput] }));
    setBlockDateInput("");
  };

  const toggleBlockSlot = (slot: string) => {
    setPendingBlock(prev => ({
      ...prev,
      slots: prev.slots.includes(slot) ? prev.slots.filter(s => s !== slot) : [...prev.slots, slot],
    }));
  };

  const handleCreateBlock = async () => {
    if (pendingBlock.dates.length === 0 || pendingBlock.slots.length === 0) {
      toast({ title: "Incomplete", description: "Select at least one date and one time slot.", variant: "destructive" });
      return;
    }
    setBlockSaving(true);
    try {
      const token = localStorage.getItem("sf_token");
      const res = await fetch("/api/appointments/blocked", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ dates: pendingBlock.dates, time_slots: pendingBlock.slots, notes: pendingBlock.note || "Time off" }),
      });
      if (!res.ok) throw new Error(await res.text());
      const result = await res.json();
      toast({ title: "Time blocked", description: `${result.created} slot(s) blocked successfully.` });
      setBlocks(prev => [...prev, { ...pendingBlock }]);
      setPendingBlock({ dates: [], slots: [], note: "" });
      setShowBlockModal(false);
    } catch {
      toast({ title: "Failed to block time", description: "Could not save blocked slots.", variant: "destructive" });
    } finally {
      setBlockSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-6xl">
        <Skeleton className="h-10 w-64 bg-white/5" />
        <Skeleton className="h-96 w-full bg-white/5 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">My Availability</h1>
          <p className="text-muted-foreground mt-1">Set your weekly schedule. Toggle slots per day — this repeats every week.</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => setShowBlockModal(true)}
            className="border-orange-500/30 bg-orange-500/10 text-orange-300 hover:bg-orange-500/20 hover:text-orange-200 rounded-xl"
          >
            <Ban className="w-4 h-4 mr-2" />
            Block Time Off
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20 px-6"
          >
            {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Schedule
          </Button>
        </div>
      </div>

      {/* Weekly grid */}
      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-white/5 pb-4">
          <CardTitle className="text-white text-lg">Weekly Schedule</CardTitle>
          <CardDescription className="text-white/50">Click a cell to toggle. Click a day header to toggle all slots. Click a time row to toggle all days.</CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-white/5">
                <th className="p-3 text-left text-xs text-white/40 font-medium w-24">Time</th>
                {DAYS_OF_WEEK.map(day => (
                  <th key={day.id} className="p-3 text-center">
                    <button
                      onClick={() => toggleEntireDay(day.id)}
                      className={`
                        w-full px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                        ${isDayActive(day.id)
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-white/5 text-white/40 border border-white/5 hover:bg-white/10"}
                      `}
                    >
                      {day.name}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_SLOTS.map((slot, si) => (
                <tr key={slot} className={`border-b border-white/[0.03] ${si % 2 === 0 ? "bg-white/[0.01]" : ""}`}>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => setAllDaysToSlot(slot)}
                      className="text-xs text-white/40 hover:text-primary transition-colors font-medium w-full text-left"
                      title="Toggle this slot for all days"
                    >
                      {slot}
                    </button>
                  </td>
                  {DAYS_OF_WEEK.map(day => {
                    const active = isSlotActive(day.id, slot);
                    return (
                      <td key={day.id} className="p-1.5 text-center">
                        <button
                          onClick={() => toggleSlot(day.id, slot)}
                          className={`
                            w-full h-8 rounded-lg border text-xs font-medium transition-all duration-150
                            ${active
                              ? "bg-primary/25 border-primary/40 text-primary shadow-[0_0_8px_rgba(14,165,233,0.15)] hover:bg-primary/35"
                              : "bg-white/[0.03] border-white/[0.06] text-white/20 hover:bg-white/10 hover:text-white/50"}
                          `}
                        >
                          {active ? "✓" : ""}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {DAYS_OF_WEEK.map(day => {
          const slots = daySlots[String(day.id)] || [];
          return (
            <div key={day.id} className={`rounded-xl border p-3 text-center transition-all ${slots.length > 0 ? "glass-panel border-white/5" : "bg-white/[0.02] border-white/[0.03]"}`}>
              <p className={`text-sm font-semibold mb-1 ${slots.length > 0 ? "text-white" : "text-white/30"}`}>{day.full}</p>
              <p className={`text-xs ${slots.length > 0 ? "text-primary" : "text-white/20"}`}>
                {slots.length > 0 ? `${slots.length} slot${slots.length !== 1 ? "s" : ""}` : "Off"}
              </p>
            </div>
          );
        })}
      </div>

      {/* Block Time Off modal */}
      <Dialog open={showBlockModal} onOpenChange={setShowBlockModal}>
        <DialogContent className="bg-background/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-display text-white flex items-center gap-2">
              <Ban className="w-5 h-5 text-orange-400" />
              Block Time Off
            </DialogTitle>
            <DialogDescription className="text-white/50 text-sm">
              Select specific dates and time slots you will be unavailable. These will be skipped by round-robin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 mt-4">
            <div className="space-y-3">
              <Label className="text-white/80 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" /> Dates
              </Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={blockDateInput}
                  onChange={e => setBlockDateInput(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  className="bg-white/5 border-white/10 text-white rounded-xl [color-scheme:dark] flex-1"
                />
                <Button
                  type="button"
                  onClick={addBlockDate}
                  disabled={!blockDateInput}
                  className="bg-primary/20 text-primary hover:bg-primary/30 rounded-xl border border-primary/30"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {pendingBlock.dates.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {pendingBlock.dates.sort().map(d => (
                    <div key={d} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary">
                      {new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      <button onClick={() => setPendingBlock(prev => ({ ...prev, dates: prev.dates.filter(x => x !== d) }))}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <Label className="text-white/80 flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" /> Time Slots to Block
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {ALL_SLOTS.map(slot => {
                  const selected = pendingBlock.slots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleBlockSlot(slot)}
                      className={`
                        p-2 rounded-lg border text-xs font-medium transition-all
                        ${selected
                          ? "bg-orange-500/20 border-orange-500/40 text-orange-300"
                          : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10"}
                      `}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-white/80">Note (optional)</Label>
              <Input
                placeholder="e.g. Vacation, Training, Doctor..."
                value={pendingBlock.note}
                onChange={e => setPendingBlock(prev => ({ ...prev, note: e.target.value }))}
                className="bg-white/5 border-white/10 text-white rounded-xl"
              />
            </div>

            <div className="flex gap-3">
              <Button
                variant="ghost"
                onClick={() => { setShowBlockModal(false); setPendingBlock({ dates: [], slots: [], note: "" }); }}
                className="text-white/60 hover:text-white hover:bg-white/5 rounded-xl flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateBlock}
                disabled={blockSaving || pendingBlock.dates.length === 0 || pendingBlock.slots.length === 0}
                className="bg-orange-500 hover:bg-orange-500/90 text-white rounded-xl flex-1"
              >
                {blockSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Ban className="w-4 h-4 mr-2" />}
                Block {pendingBlock.dates.length} Date{pendingBlock.dates.length !== 1 ? "s" : ""} × {pendingBlock.slots.length} Slot{pendingBlock.slots.length !== 1 ? "s" : ""}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function X({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
