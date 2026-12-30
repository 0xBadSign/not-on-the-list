// Everything he says about time is about the owner's time, wherever the computer is.

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const formatters = new Map();

function formatter(zone) {
  if (!formatters.has(zone)) {
    formatters.set(
      zone,
      new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        weekday: 'long',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    );
  }
  return formatters.get(zone);
}

export function isZone(zone) {
  try {
    return typeof zone === 'string' && zone.length < 64 && Boolean(formatter(zone));
  } catch {
    return false;
  }
}

/** The wall clock at one moment in one time zone. */
export function wallClock(at, zone) {
  const parts = Object.fromEntries(formatter(zone).formatToParts(new Date(at)).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday,
    weekdayNumber: WEEKDAYS.indexOf(parts.weekday),
    hour,
    minute,
    clock: `${parts.hour}:${parts.minute}`,
    minutes: hour * 60 + minute,
  };
}

/** The next moment, strictly after `from`, at which the clock in `zone` shows `clock` ("07:30"). */
export function nextTime(from, zone, clock) {
  const [hour, minute] = clock.split(':').map(Number);
  const start = Math.floor(new Date(from).getTime() / MINUTE) * MINUTE;
  const ahead = (hour * 60 + minute - wallClock(start, zone).minutes + 1440) % 1440 || 1440;
  const guess = start + ahead * MINUTE;
  // clocks may have been changed in between: walk the difference back
  const off = wallClock(guess, zone).minutes - (hour * 60 + minute);
  const fix = off > 720 ? off - 1440 : off < -720 ? off + 1440 : off;
  return new Date(guess - fix * MINUTE);
}

/** The earliest of several daily alarms after `from`. */
export const nextAlarm = (from, zone, clocks) =>
  clocks.map((clock) => nextTime(from, zone, clock)).sort((a, b) => a - b)[0];
