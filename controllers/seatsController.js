const prisma = require("../utils/dbConfig");
const {
  MAX_HOURS,
  GRACE_MINUTES,
  effectiveStatus,
  isHoldingSeat,
  overlaps,
  arriveBy,
  openingHours,
  startOfDay,
} = require("../utils/seating");
const { notify } = require("../utils/notify");
const { tellTheDesk } = require("../utils/realtime");

const TX_OPTS = { timeout: 20000, maxWait: 10000 };

const clock = (d) =>
  new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function forArrivalsList(booking, now) {
  return {
    bookingID: booking.bookingID,
    seat: booking.seat.label,
    zone: booking.seat.location,
    startTime: booking.startTime,
    endTime: booking.endTime,
    arriveBy: arriveBy(booking.startTime),
    arrivedAt: booking.approvedAt,
    state: effectiveStatus(booking, now),
    student: booking.user.userName,
    rollNo: booking.user.rollNo ? String(booking.user.rollNo) : null,
    phone: booking.user.phone,
  };
}

// Whoever walked in most recently sits at the top; people still on their way
// follow, soonest slot first.
function newestArrivalFirst(a, b) {
  if (a.arrivedAt && b.arrivedAt) return new Date(b.arrivedAt) - new Date(a.arrivedAt);
  if (a.arrivedAt) return -1;
  if (b.arrivedAt) return 1;
  return new Date(a.startTime) - new Date(b.startTime);
}

async function getSeatMap(req, res) {
  try {
    const now = new Date();
    const dayEnd = startOfDay(now);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const [seats, bookings] = await Promise.all([
      prisma.seats.findMany({ where: { isActive: true }, orderBy: { seatID: "asc" } }),
      prisma.seatBookings.findMany({
        where: {
          status: { notIn: ["CANCELLED", "AUTO_RELEASED"] },
          endTime: { gt: now, lt: dayEnd },
        },
        include: { user: { select: { userID: true, userName: true } } },
      }),
    ]);

    const live = bookings.filter((b) => isHoldingSeat(b, now));

    const map = seats.map((seat) => {
      const onSeat = live.filter((b) => b.seatID === seat.seatID);
      const rightNow = onSeat.find(
        (b) => new Date(b.startTime) <= now && new Date(b.endTime) > now
      );
      const upcomingMine = onSeat.find((b) => b.userID === req.user.userID);

      let state = "free";
      if (rightNow) state = rightNow.userID === req.user.userID ? "yours" : "taken";
      else if (upcomingMine) state = "yours";

      return {
        ...seat,
        state,
        holder: rightNow && rightNow.userID !== req.user.userID ? rightNow.user.userName : null,
        busy: onSeat
          .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
          .map((b) => ({
            from: b.startTime,
            to: b.endTime,
            yours: b.userID === req.user.userID,
          })),
      };
    });

    const free = map.filter((s) => s.state === "free").length;

    return res.status(200).json({
      success: true,
      now,
      maxHours: MAX_HOURS,
      graceMinutes: GRACE_MINUTES,
      summary: { total: map.length, free, taken: map.length - free },
      data: map,
    });
  } catch (err) {
    console.error("Error loading seat map:", err);
    return res.status(500).json({ success: false, message: "Could not load the seat map." });
  }
}

async function getMyBooking(req, res) {
  try {
    const now = new Date();
    const bookings = await prisma.seatBookings.findMany({
      where: { userID: req.user.userID },
      orderBy: { startTime: "desc" },
      include: { seat: true },
      take: 20,
    });

    const current = bookings.find((b) => isHoldingSeat(b, now));

    return res.status(200).json({
      success: true,
      data: current
        ? {
            ...current,
            state: effectiveStatus(current, now),
            arriveBy: arriveBy(current.startTime),
            graceMinutes: GRACE_MINUTES,
          }
        : null,
      history: bookings.map((b) => ({ ...b, state: effectiveStatus(b, now) })),
    });
  } catch (err) {
    console.error("Error loading your booking:", err);
    return res.status(500).json({ success: false, message: "Could not load your seat booking." });
  }
}

// Everything the form sends, checked before we open a transaction.
function readBookingForm(body) {
  const hours = Number(body.hours);
  if (!hours || hours < 1 || hours > MAX_HOURS) {
    return { problem: `Choose between 1 and ${MAX_HOURS} hours.` };
  }

  const enrolment = String(body.rollNo || "").trim();
  if (!/^\d{4,15}$/.test(enrolment)) {
    return { problem: "Enter a valid enrolment number." };
  }

  const contact = String(body.phone || "").trim();
  if (contact.length < 10) {
    return { problem: "Enter a valid phone number." };
  }

  const now = new Date();
  const start = body.startTime ? new Date(body.startTime) : now;
  if (isNaN(start)) return { problem: "Invalid start time." };
  if (start.getTime() < now.getTime() - 60000) {
    return { problem: "That start time has already passed." };
  }

  const end = new Date(start.getTime() + hours * 3600000);
  const { opens, closes } = openingHours(start);
  if (start < opens || end > closes) {
    return { problem: `The hall is open ${clock(opens)} to ${clock(closes)}. Pick a time inside that.` };
  }

  return { start, end, enrolment, contact };
}

async function bookSeat(req, res) {
  try {
    const seatID = Number(req.params.seatId);
    if (!seatID || isNaN(seatID)) {
      return res.status(400).json({ success: false, message: "Invalid seat." });
    }

    const form = readBookingForm(req.body || {});
    if (form.problem) {
      return res.status(400).json({ success: false, message: form.problem });
    }
    const { start, end, enrolment, contact } = form;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const seat = await tx.seats.findUnique({ where: { seatID } });
      if (!seat || !seat.isActive) {
        return { error: { code: 404, message: "That seat does not exist." } };
      }

      const me = await tx.users.findUnique({
        where: { userID: req.user.userID },
        select: { userID: true, rollNo: true, phone: true },
      });

      if (me.rollNo && String(me.rollNo) !== enrolment) {
        return {
          error: {
            code: 400,
            message: "That enrolment number does not match the one on your account.",
          },
        };
      }

      if (!me.rollNo) {
        const taken = await tx.users.findFirst({
          where: { rollNo: BigInt(enrolment), NOT: { userID: me.userID } },
        });
        if (taken) {
          return {
            error: { code: 409, message: "That enrolment number belongs to another account." },
          };
        }
      }

      const mine = await tx.seatBookings.findMany({
        where: { userID: req.user.userID, status: { notIn: ["CANCELLED", "AUTO_RELEASED"] } },
        include: { seat: true },
      });
      const alreadyHolding = mine.find((b) => isHoldingSeat(b, now));
      if (alreadyHolding) {
        return {
          error: {
            code: 409,
            message: `You already have ${alreadyHolding.seat.label} from ${clock(alreadyHolding.startTime)}. Give it up before booking another.`,
          },
        };
      }

      const onSeat = await tx.seatBookings.findMany({
        where: {
          seatID,
          status: { notIn: ["CANCELLED", "AUTO_RELEASED"] },
          endTime: { gt: now },
        },
      });
      const clash = onSeat.find(
        (b) => isHoldingSeat(b, now) && overlaps(start, end, b.startTime, b.endTime)
      );
      if (clash) {
        return {
          error: {
            code: 409,
            message: `${seat.label} is already booked ${clock(clash.startTime)} to ${clock(clash.endTime)}.`,
          },
        };
      }

      if (!me.rollNo || me.phone !== contact) {
        await tx.users.update({
          where: { userID: me.userID },
          data: { rollNo: BigInt(enrolment), phone: contact },
        });
      }

      const booking = await tx.seatBookings.create({
        data: { userID: req.user.userID, seatID, startTime: start, endTime: end, status: "BOOKED" },
        include: { seat: true },
      });

      await notify(tx, {
        userID: req.user.userID,
        type: "BOOKING_REMINDER",
        message: `${seat.label} is booked for you, ${clock(start)} to ${clock(end)}. Tell the librarian you have arrived by ${clock(arriveBy(start))} or the seat goes back.`,
      });

      return { booking };
    }, TX_OPTS);

    if (result.error) {
      return res.status(result.error.code).json({ success: false, message: result.error.message });
    }

    tellTheDesk("arrival:new", { seat: result.booking.seat.label, startTime: start });

    return res.status(201).json({
      success: true,
      message: `${result.booking.seat.label} booked, ${clock(start)} to ${clock(end)}. Check in at the desk by ${clock(arriveBy(start))}.`,
      data: result.booking,
    });
  } catch (err) {
    console.error("Error booking seat:", err);
    return res.status(500).json({ success: false, message: "Could not book that seat." });
  }
}

async function releaseSeat(req, res) {
  try {
    const bookingID = Number(req.params.bookingId);
    const booking = await prisma.seatBookings.findUnique({
      where: { bookingID },
      include: { seat: true },
    });

    if (!booking || booking.userID !== req.user.userID) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (booking.status === "CANCELLED") {
      return res.status(409).json({ success: false, message: "That seat was already given up." });
    }

    await prisma.seatBookings.update({
      where: { bookingID },
      data: { status: "CANCELLED" },
    });

    tellTheDesk("arrival:changed", { seat: booking.seat.label, what: "given up" });

    return res.status(200).json({
      success: true,
      message: `${booking.seat.label} is free again. Thanks for letting us know.`,
    });
  } catch (err) {
    console.error("Error releasing seat:", err);
    return res.status(500).json({ success: false, message: "Could not give up the seat." });
  }
}

// Everything below is the librarian's desk view.

async function getArrivals(req, res) {
  try {
    const now = new Date();
    const from = startOfDay(now);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);

    const bookings = await prisma.seatBookings.findMany({
      where: { startTime: { gte: from, lt: to }, status: { not: "CANCELLED" } },
      orderBy: { startTime: "asc" },
      include: {
        seat: true,
        user: { select: { userName: true, rollNo: true, phone: true } },
      },
    });

    const rows = bookings.map((b) => forArrivalsList(b, now)).sort(newestArrivalFirst);

    return res.status(200).json({
      success: true,
      summary: {
        waiting: rows.filter((r) => r.state === "BOOKED").length,
        seated: rows.filter((r) => r.state === "CHECKED_IN").length,
        noShows: rows.filter((r) => r.state === "AUTO_RELEASED").length,
      },
      data: rows,
    });
  } catch (err) {
    console.error("Error loading arrivals:", err);
    return res.status(500).json({ success: false, message: "Could not load today's bookings." });
  }
}

async function markArrived(req, res) {
  try {
    const bookingID = Number(req.params.bookingId);
    const booking = await prisma.seatBookings.findUnique({
      where: { bookingID },
      include: { seat: true },
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    const state = effectiveStatus(booking);
    if (state === "CHECKED_IN") {
      return res.status(409).json({ success: false, message: "Already marked as arrived." });
    }
    if (state !== "BOOKED") {
      return res.status(409).json({
        success: false,
        message: `This booking is ${state.toLowerCase().replace("_", " ")}. It cannot be checked in.`,
      });
    }

    const updated = await prisma.seatBookings.update({
      where: { bookingID },
      data: { qrCheckIn: true, status: "CHECKED_IN", approvedAt: new Date() },
      include: { seat: true },
    });

    await notify(prisma, {
      userID: booking.userID,
      type: "BOOKING_REMINDER",
      message: `You are checked in at ${updated.seat.label} until ${clock(updated.endTime)}.`,
    });

    tellTheDesk("arrival:changed", { seat: updated.seat.label, what: "checked in" });

    return res.status(200).json({
      success: true,
      message: `${updated.seat.label} checked in.`,
      data: updated,
    });
  } catch (err) {
    console.error("Error marking arrival:", err);
    return res.status(500).json({ success: false, message: "Could not mark that arrival." });
  }
}

async function markNoShow(req, res) {
  try {
    const bookingID = Number(req.params.bookingId);
    const booking = await prisma.seatBookings.findUnique({
      where: { bookingID },
      include: { seat: true },
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (effectiveStatus(booking) === "CHECKED_IN") {
      return res
        .status(409)
        .json({ success: false, message: "That student is already seated." });
    }

    await prisma.seatBookings.update({
      where: { bookingID },
      data: { status: "AUTO_RELEASED" },
    });

    await notify(prisma, {
      userID: booking.userID,
      type: "BOOKING_REMINDER",
      message: `${booking.seat.label} was given back because you did not check in at the desk.`,
    });

    tellTheDesk("arrival:changed", { seat: booking.seat.label, what: "no show" });

    return res.status(200).json({
      success: true,
      message: `${booking.seat.label} is free again.`,
    });
  } catch (err) {
    console.error("Error marking no show:", err);
    return res.status(500).json({ success: false, message: "Could not release that seat." });
  }
}

module.exports = {
  getSeatMap,
  getMyBooking,
  bookSeat,
  releaseSeat,
  getArrivals,
  markArrived,
  markNoShow,
};
