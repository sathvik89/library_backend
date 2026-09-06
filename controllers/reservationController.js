const prisma = require("../utils/dbConfig");
const { recomputeAvailability } = require("../utils/circulation");
const { notify, messages } = require("../utils/notify");

async function reserveBook(req, res) {
  try {
    const bookId = Number(req.params.bookId);
    const userId = req.user.userID;

    if (!bookId || isNaN(bookId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid book ID.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const book = await tx.bookCatalog.findUnique({ where: { id: bookId } });
      if (!book) {
        return { error: { code: 404, message: "Book not found." } };
      }

      // Check if user already reserved this book
      const existingReservation = await tx.reservations.findFirst({
        where: { bookID: bookId, userID: userId, isActive: true },
      });

      if (existingReservation) {
        return {
          error: { code: 409, message: "You have already reserved this book." },
        };
      }

      // Claim a copy. The availableCopies > 0 guard runs inside the UPDATE,
      // so two people reserving at once can never push the count below zero.
      const claimed = await tx.bookCatalog.updateMany({
        where: { id: bookId, availableCopies: { gt: 0 } },
        data: { availableCopies: { decrement: 1 } },
      });

      const gotCopy = claimed.count === 1;

      //queue position
      const lastQueue = await tx.reservations.aggregate({
        where: { bookID: bookId },
        _max: { queuePosition: true },
      });

      const queuePosition = (lastQueue._max.queuePosition || 0) + 1;

      const reservation = await tx.reservations.create({
        data: {
          bookID: bookId,
          userID: userId,
          queuePosition,
          status: "ACTIVE",
          isActive: true,
        },
      });

      await notify(tx, {
        userID: userId,
        type: "BOOKING_REMINDER",
        message: messages.reservationPlaced(book.title),
      });

      return { reservation, gotCopy };
    });

    if (result.error) {
      return res.status(result.error.code).json({
        success: false,
        message: result.error.message,
      });
    }

    return res.status(201).json({
      success: true,
      message: result.gotCopy
        ? "Book reserved successfully."
        : "No copies are free right now. You have been added to the waitlist.",
      data: result.reservation,
    });
  } catch (error) {
    console.error("Reserve book error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reserve the book. Please try again later.",
    });
  }
}

// The waiting list: which books people have reserved, in order.
async function getReservations(req, res) {
  try {
    const { status = "ACTIVE", page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const where = {};
    if (status === "ACTIVE") where.isActive = true;
    else if (status) where.status = status;

    const total = await prisma.reservations.count({ where });
    const reservations = await prisma.reservations.findMany({
      where,
      orderBy: [{ bookID: "asc" }, { queuePosition: "asc" }],
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: {
        user: { select: { userID: true, userName: true, email: true } },
        catalog: {
          select: {
            id: true,
            title: true,
            authorName: true,
            coverImg: true,
            availableCopies: true,
            bookCopies: { where: { status: "AVAILABLE" }, select: { barcode: true }, take: 1 },
          },
        },
      },
    });

    // Ready to collect means a copy is actually sitting on the shelf.
    const data = reservations.map((r) => ({
      ...r,
      readyForPickup: r.catalog.bookCopies.length > 0,
      suggestedBarcode: r.catalog.bookCopies[0]?.barcode ?? null,
    }));

    return res.status(200).json({
      success: true,
      pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      data,
    });
  } catch (err) {
    console.error("Error listing reservations:", err);
    return res.status(500).json({ success: false, message: "Could not load reservations." });
  }
}

// Cancel a reservation. Your own, or any if you are a librarian.
async function cancelReservation(req, res) {
  try {
    const reservationID = Number(req.params.reservationId);
    if (!reservationID || isNaN(reservationID)) {
      return res.status(400).json({ success: false, message: "Invalid reservation id." });
    }

    const result = await prisma.$transaction(async (tx) => {
      const r = await tx.reservations.findUnique({
        where: { reservationID },
        include: { catalog: { select: { title: true } } },
      });
      if (!r) return { error: { code: 404, message: "Reservation not found." } };

      const isOwner = req.user.userID === r.userID;
      const isStaff = req.user.role === "LIBRARIAN" || req.user.role === "ADMIN";
      if (!isOwner && !isStaff) {
        return { error: { code: 403, message: "You can only cancel your own reservation." } };
      }
      if (!r.isActive) {
        return { error: { code: 409, message: "That reservation is no longer active." } };
      }

      await tx.reservations.update({
        where: { reservationID },
        data: { status: "CANCELLED", isActive: false },
      });

      // Wording depends on who cancelled: yourself, or the library turning it down.
      await notify(tx, {
        userID: r.userID,
        type: "BOOKING_REMINDER",
        message: isOwner
          ? messages.reservationCancelled(r.catalog.title)
          : messages.reservationRejected(r.catalog.title),
      });

      await recomputeAvailability(tx, r.bookID);
      return { title: r.catalog.title, rejectedByStaff: !isOwner };
    }, { timeout: 20000, maxWait: 10000 });

    if (result.error) {
      return res.status(result.error.code).json({ success: false, message: result.error.message });
    }
    return res.status(200).json({
      success: true,
      message: `Hold on "${result.title}" cancelled.`,
    });
  } catch (err) {
    console.error("Error cancelling reservation:", err);
    return res.status(500).json({ success: false, message: "Could not cancel the reservation." });
  }
}

module.exports = { reserveBook, getReservations, cancelReservation };
