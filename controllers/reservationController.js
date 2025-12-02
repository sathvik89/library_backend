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

    // Check if book exists
    const book = await prisma.bookCatalog.findUnique({
      where: { id: bookId },
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    // Check if user already reserved this book
    const existingReservation = await prisma.reservations.findFirst({
      where: {
        bookID: bookId,
        userID: userId,
        isActive: true,
      },
    });

    if (existingReservation) {
      return res.status(409).json({
        success: false,
        message: "You have already reserved this book.",
      });
    }
    //queue position
    const lastQueue = await prisma.reservations.aggregate({
      where: { bookID: bookId },
      _max: { queuePosition: true },
    });

    const queuePosition = (lastQueue._max.queuePosition || 0) + 1;

    const reservation = await prisma.reservations.create({
      data: {
        bookID: bookId,
        userID: userId,
        queuePosition,
        status: "ACTIVE",
        isActive: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Book reserved successfully.",
      data: reservation,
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
