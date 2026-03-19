import { useState } from "react";
import { useGetCalendar } from "@workspace/api-client-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { Calendar as BigCalendar, dateFnsLocalizer, View } from "react-big-calendar";
import parse from "date-fns/parse";
import startOfWeek from "date-fns/startOfWeek";
import getDay from "date-fns/getDay";
import enUS from "date-fns/locale/en-US";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { Card } from "@/components/ui/card";

const locales = {
  "en-US": enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<View>("month");

  // Fetch +/- 1 month of data around current view to be safe
  const start = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const end = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { data: events } = useGetCalendar({ start, end });

  // Map API events to BigCalendar format
  const calendarEvents = events?.map(e => {
    // time_slot is like "9:00 AM"
    const startDateTimeStr = `${e.date} ${e.time_slot}`;
    const startDate = parse(startDateTimeStr, "yyyy-MM-dd h:mm a", new Date());
    // Assume 1 hour duration
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

    return {
      id: e.id,
      title: `${e.contact_name} (${e.status})`,
      start: startDate,
      end: endDate,
      resource: e,
    };
  }) || [];

  const eventStyleGetter = (event: any) => {
    const status = event.resource.status;
    const disp = event.resource.disposition;
    
    let backgroundColor = 'hsl(216 34% 27% / 0.8)'; // default
    let borderColor = 'transparent';

    if (disp) {
      if (disp === 'sale') backgroundColor = 'hsl(142 71% 45% / 0.4)';
      if (disp === 'no_sale') backgroundColor = 'hsl(0 84% 60% / 0.4)';
      if (disp === 'follow_up') backgroundColor = 'hsl(43 96% 56% / 0.4)';
      if (disp === 'not_home') backgroundColor = 'hsl(43 96% 56% / 0.4)'; // yellow
    } else {
      if (status === 'new') backgroundColor = 'hsl(199 89% 48% / 0.4)';
      if (status === 'confirmed') backgroundColor = 'hsl(262 83% 58% / 0.4)';
      if (status === 'completed') backgroundColor = 'hsl(142 71% 45% / 0.4)';
    }

    return {
      style: {
        backgroundColor,
        borderColor,
        color: 'white',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '6px',
        fontSize: '12px',
        fontWeight: '500',
        padding: '2px 4px'
      }
    };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-[calc(100vh-6rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Master Calendar</h1>
        <p className="text-muted-foreground mt-1">View all team appointments and statuses.</p>
      </div>

      <Card className="glass-panel border-white/5 p-4 flex-1 overflow-hidden">
        <BigCalendar
          localizer={localizer}
          events={calendarEvents}
          startAccessor="start"
          endAccessor="end"
          style={{ height: '100%' }}
          date={currentDate}
          onNavigate={(date) => setCurrentDate(date)}
          view={view}
          onView={(newView) => setView(newView)}
          eventPropGetter={eventStyleGetter}
          views={["month", "week", "day", "agenda"]}
          tooltipAccessor={(e) => `${e.title}\nCloser: ${e.resource.closer_name || 'Unassigned'}`}
        />
      </Card>
    </div>
  );
}
