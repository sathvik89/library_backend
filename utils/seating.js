const MAX_HOURS = 4;
const GRACE_MINUTES = 15;
const OPEN_HOUR = 8;
const CLOSE_HOUR = 22;

// Worked out from the clock every time, so no background job has to expire bookings.
function effectiveStatus(booking, now = new Date()) {
  if (booking.status === "CANCELLED" || booking.status === "AUTO_RELEASED") {
    return booking.status;
  }
  if (new Date(booking.endTime) <= now) return "FINISHED";
  if (booking.qrCheckIn) return "CHECKED_IN";

  const graceEnds = new Date(booking.startTime);
  graceEnds.setMinutes(graceEnds.getMinutes() + GRACE_MINUTES);
  if (now > graceEnds) return "AUTO_RELEASED";

  return "BOOKED";
}

function isHoldingSeat(booking, now = new Date()) {
  const status = effectiveStatus(booking, now);
  return status === "BOOKED" || status === "CHECKED_IN";
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);
}

function arriveBy(startTime) {
  const by = new Date(startTime);
  by.setMinutes(by.getMinutes() + GRACE_MINUTES);
  return by;
}

function openingHours(day) {
  const opens = new Date(day);
  opens.setHours(OPEN_HOUR, 0, 0, 0);
  const closes = new Date(day);
  closes.setHours(CLOSE_HOUR, 0, 0, 0);
  return { opens, closes };
}

function startOfDay(d) {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  return day;
}

module.exports = {
  MAX_HOURS,
  GRACE_MINUTES,
  OPEN_HOUR,
  CLOSE_HOUR,
  effectiveStatus,
  isHoldingSeat,
  overlaps,
  arriveBy,
  openingHours,
  startOfDay,
};
