"use client";

import { Calendar, momentLocalizer, View, Views } from "react-big-calendar";
import "react-big-calendar/lib/css/react-big-calendar.css";
import moment from "moment";
import { calendarEvents } from "@/lib/data";
import { useState } from "react";

const localizer = momentLocalizer(moment);

const EVENT_COLORS = [
  "blue",
  "green",
  "teal",
  "pink",
  "amber",
  "rose",
  "indigo",
  "purple",
  "cyan",
] as const;

const eventPropGetter = (event: (typeof calendarEvents)[number]) => {
  const index = Math.max(0, calendarEvents.indexOf(event));
  const color = EVENT_COLORS[index % EVENT_COLORS.length];

  return {
    className: `edu-calendar-event edu-calendar-event--${color}`,
  };
};

const BigCalendar = () => {
  const [view, setView] = useState<View>(Views.WORK_WEEK);

  const handleOnChangeView = (selectedView: View) => {
    setView(selectedView);
  };

  return (
    <div className="edu-calendar">
      <Calendar
        localizer={localizer}
        startAccessor="start"
        events={calendarEvents}
        endAccessor="end"
        views={["work_week", "day"]}
        view={view}
        style={{ height: 1200 }}
        onView={handleOnChangeView}
        eventPropGetter={eventPropGetter}
        min={new Date(2026, 8, 16, 8, 0, 0)}
        max={new Date(2026, 8, 16, 17, 0, 0)}
      />
    </div>
  );
};
export default BigCalendar;
