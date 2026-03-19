import { useState, useEffect } from "react";
import { useGetMyAvailability, useUpdateMyAvailability } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const DAYS_OF_WEEK = [
  { id: 1, name: "Monday" },
  { id: 2, name: "Tuesday" },
  { id: 3, name: "Wednesday" },
  { id: 4, name: "Thursday" },
  { id: 5, name: "Friday" },
  { id: 6, name: "Saturday" },
  { id: 0, name: "Sunday" },
];

const TIME_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", 
  "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM"
];

export default function Availability() {
  const { data, isLoading } = useGetMyAvailability();
  const mutation = useUpdateMyAvailability();
  const { toast } = useToast();

  const [workingDays, setWorkingDays] = useState<number[]>([]);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);

  useEffect(() => {
    if (data) {
      setWorkingDays(data.working_days || []);
      setAvailableSlots(data.available_slots || []);
    }
  }, [data]);

  const toggleDay = (dayId: number) => {
    setWorkingDays(prev => 
      prev.includes(dayId) ? prev.filter(d => d !== dayId) : [...prev, dayId]
    );
  };

  const toggleSlot = (slot: string) => {
    setAvailableSlots(prev => 
      prev.includes(slot) ? prev.filter(s => s !== slot) : [...prev, slot]
    );
  };

  const handleSave = async () => {
    try {
      await mutation.mutateAsync({ data: { working_days: workingDays, available_slots: availableSlots } });
      toast({ title: "Settings Saved", description: "Your availability has been updated." });
    } catch (e) {
      toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
    }
  };

  if (isLoading) return <div className="p-8"><Skeleton className="h-64 w-full" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">My Availability</h1>
        <p className="text-muted-foreground mt-1">Control when setters can book appointments with you.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="glass-panel border-white/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl text-white">Working Days</CardTitle>
            <CardDescription className="text-white/60">Select the days of the week you accept sits.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {DAYS_OF_WEEK.map(day => (
              <div key={day.id} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                <Label htmlFor={`day-${day.id}`} className="text-base text-white/90 cursor-pointer">{day.name}</Label>
                <Switch 
                  id={`day-${day.id}`} 
                  checked={workingDays.includes(day.id)}
                  onCheckedChange={() => toggleDay(day.id)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="glass-panel border-white/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-xl text-white">Time Slots</CardTitle>
            <CardDescription className="text-white/60">Select specific times you are available on working days.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {TIME_SLOTS.map(slot => {
              const isSelected = availableSlots.includes(slot);
              return (
                <div 
                  key={slot}
                  onClick={() => toggleSlot(slot)}
                  className={`
                    flex items-center justify-center p-3 rounded-xl border cursor-pointer transition-all
                    ${isSelected 
                      ? 'bg-primary/20 border-primary text-primary shadow-[0_0_15px_rgba(14,165,233,0.15)]' 
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'}
                  `}
                >
                  <span className="font-medium text-sm">{slot}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button 
          onClick={handleSave} 
          disabled={mutation.isPending}
          size="lg"
          className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg shadow-primary/20 px-8"
        >
          {mutation.isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Save className="w-5 h-5 mr-2" />}
          Save Configuration
        </Button>
      </div>
    </div>
  );
}
