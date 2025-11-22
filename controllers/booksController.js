const prisma = require("../utils/dbConfig");

/**
 * GET /books
 * Query params:
 *  page, limit
 *  search (title/author)
 *  genre (enum)
 *  availability ("available" | "unavailable")
 *  sortBy (e.g., "title_asc", "available_desc")
 */
async function getAllBooks(req, res) {
  try {
    // filters
    const {
      page = 1,
      limit = 10,
      search = "",
      genre,
      availability,
      sortBy,
    } = req.query;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10)); // limit 1–100

    const where = {};
    if (search.trim()) {
      where.OR = [
        { title: { contains: search.trim(), mode: "insensitive" } },
        { authorName: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    if (genre) {
      where.genre = genre;
    }
    if (availability === "available") {
      where.availableCopies = { gt: 0 };
    } else if (availability === "unavailable") {
      where.availableCopies = 0;
    }

    const SORT_MAP = {
      title_asc: { title: "asc" },
      title_desc: { title: "desc" },
      author_asc: { authorName: "asc" },
      author_desc: { authorName: "desc" },
      available_asc: { availableCopies: "asc" },
      available_desc: { availableCopies: "desc" },
    };

    const orderBy = SORT_MAP[sortBy] || { title: "asc" };

    // total books
    const total = await prisma.bookCatalog.count({ where });

    const books = await prisma.bookCatalog.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: {
        bookCopies: {
          select: { barcode: true, shelf: true, status: true },
          take: 10,
        },
        reservations: {
          select: { reservationID: true, userID: true, status: true },
          take: 5,
        },
      },
    });
    return res.status(200).json({
      success: true,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
      data: books,
    });
  } catch (err) {
    console.error("❌ Error in getAllBooks:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch books. Please try again later.",
    });
  }
}
async function getBookById(req, res) {
  try {
    const bookId = Number(req.params.bookId);

    if (!Number.isInteger(bookId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid book ID.",
      });
    }

    const book = await prisma.bookCatalog.findUnique({
      where: { id: bookId },
      include: {
        bookCopies: true,
        reservations: true,
      },
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    return res.status(200).json({ success: true, data: book });
  } catch (err) {
    console.error("❌ Error in getBookById:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch book details. Please try again.",
    });
  }
}

module.exports = { getAllBooks, getBookById };
