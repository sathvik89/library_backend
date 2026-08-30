const prisma = require("../utils/dbConfig");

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

module.exports = { reserveBook };
