const prisma = require("../utils/dbConfig");

const SORT_FIELD_ALIASES = {
  title: "title",
  author: "authorName",
  authorName: "authorName",
  available: "availableCopies",
  availableCopies: "availableCopies",
  total: "totalCopies",
  totalCopies: "totalCopies",
  id: "id",
};
// builds orderBy only when user sends sorting string
function buildOrder(sortBy = "") {
  if (!sortBy || typeof sortBy !== "string") return undefined;

  const token = sortBy.trim();
  const parts = token
    .split(",")
    .map((i) => i.trim())
    .filter((i) => i);
  //filtering empty strings ""
  const order = [];
  for (const p of parts) {
    const [rawField, rawDir] = p.split("_").map((x) => x.trim());
    const dir = (rawDir || "asc").toLowerCase();
    if (dir !== "asc" && dir !== "desc") continue;

    const mapped = SORT_FIELD_ALIASES[rawField];
    if (!mapped) continue;

    order.push({ [mapped]: dir });
  }

  if (order.length === 0) return undefined;
  return order.length === 1 ? order[0] : order;
}

async function getAllBooks(req, res) {
  // console.log("getAllBooks query:", req.query);

  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      genre,
      availability,
      hasEbook,
      sortBy,
    } = req.query;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));

    const where = {};
    const q = search.trim();
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { authorName: { contains: q, mode: "insensitive" } },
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

    // Only titles that actually have an e-book link (used by the e-books shelf).
    if (hasEbook === "true") {
      where.ebookLink = { not: null };
    }
    const orderBy = buildOrder(sortBy);
    const total = await prisma.bookCatalog.count({ where });
    const books = await prisma.bookCatalog.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: {
        // Shelf location is the only per-copy detail the list needs; full copy
        // records and reservations are fetched when a book is opened.
        bookCopies: { select: { bookCopyID: true, barcode: true, shelf: true, status: true } },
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
    console.error("Error in getAllBooks:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch books. Please try again later.",
    });
  }
}

async function getBookById(req, res) {
  try {
    const id = Number(req.params.bookId);

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid book ID.",
      });
    }

    const book = await prisma.bookCatalog.findUnique({
      where: { id },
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
    console.error("Error in getBookById:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch book details. Please try again.",
    });
  }
}

async function addBook(req, res) {
  try {
    const {
      title,
      authorName,
      publisher,
      genre,
      description,
      coverImg,
      ebookLink,
      copies = [],
    } = req.body;

    if (!title || !authorName || !genre) {
      return res.status(400).json({
        success: false,
        message: "Title, authorName and genre are required.",
      });
    }

    if (!Array.isArray(copies) || copies.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one book copy must be added.",
      });
    }

    // duplicaate title check
    const exists = await prisma.bookCatalog.findFirst({
      where: { title: { equals: title, mode: "insensitive" } },
    });

    if (exists) {
      return res.status(409).json({
        success: false,
        message: "A book with this title already exists.",
      });
    }

    const copiesData = copies.map((c) => ({
      barcode: c.barcode || null,
      shelf: c.shelf || "Unknown",
      status: c.status || "AVAILABLE",
    }));

    const created = await prisma.bookCatalog.create({
      data: {
        title,
        authorName,
        publisher: publisher || null,
        genre,
        description: description || null,
        coverImg: coverImg || null,
        ebookLink: ebookLink || null,
        totalCopies: copiesData.length,
        availableCopies: copiesData.filter((c) => c.status === "AVAILABLE")
          .length,
        bookCopies: {
          create: copiesData,
        },
      },
      include: {
        bookCopies: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Book added successfully.",
      data: created,
    });
  } catch (err) {
    console.error("Error adding book:", err);
    return res.status(500).json({
      success: false,
      message: "Error adding the book. Please try again.",
    });
  }
}

async function updateBook(req, res) {
  try {
    const rawId = req.params.bookId;
    const bookId = Number(rawId);

    if (isNaN(bookId) || bookId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid bookId.",
      });
    }

    // fetch the book
    const existing = await prisma.bookCatalog.findUnique({
      where: { id: bookId },
      include: { bookCopies: true },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    const { data = {}, copies } = req.body;

    const bookFields = {
      title: data.title,
      authorName: data.authorName,
      publisher: data.publisher,
      genre: data.genre,
      description: data.description,
      coverImg: data.coverImg,
      ebookLink: data.ebookLink,
    };
    // if the field is undefined removing that thing
    Object.keys(bookFields).forEach((key) => {
      if (bookFields[key] === undefined) delete bookFields[key];
    });

    let updatedBook = await prisma.bookCatalog.update({
      where: { id: bookId },
      data: bookFields,
    });

    if (Array.isArray(copies)) {
      for (const c of copies) {
        if (c.bookCopyID) {
          const copyId = Number(c.bookCopyID);

          if (!isNaN(copyId)) {
            await prisma.bookCopies.update({
              where: { bookCopyID: copyId },
              data: {
                barcode: c.barcode !== undefined ? c.barcode : undefined,
                shelf: c.shelf !== undefined ? c.shelf : undefined,
                status: c.status !== undefined ? c.status : undefined,
              },
            });
          }
        } else {
          // new copy
          await prisma.bookCopies.create({
            data: {
              catalogId: bookId,
              barcode: c.barcode || null,
              shelf: c.shelf || "Unknown",
              status: c.status || "AVAILABLE",
            },
          });
        }
      }
    }
    //recalculatiing total copies , available copies
    const allCopies = await prisma.bookCopies.findMany({
      where: { catalogId: bookId },
    });

    const totalCopies = allCopies.length;
    const freeCopies = allCopies.filter((c) => c.status === "AVAILABLE").length;

    // Active reservations already hold a copy each, so subtract them here too --
    // otherwise this recalculation would undo the decrement made when reserving.
    const heldByReservations = await prisma.reservations.count({
      where: { bookID: bookId, isActive: true },
    });
    const availableCopies = Math.max(0, freeCopies - heldByReservations);

    updatedBook = await prisma.bookCatalog.update({
      where: { id: bookId },
      data: {
        totalCopies,
        availableCopies,
      },
      include: { bookCopies: true },
    });

    return res.status(200).json({
      success: true,
      message: "Book updated successfully.",
      data: updatedBook,
    });
  } catch (err) {
    console.error("Error updating book:", err);
    return res.status(500).json({
      success: false,
      message:
        "Failed to update the book. Please try again later, the issue maybe duplicate barcode .",
    });
  }
}

async function deleteBook(req, res) {
  try {
    const Id = req.params.bookId;
    const bookId = Number(Id);

    if (isNaN(bookId) || bookId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid bookId.",
      });
    }

    const existing = await prisma.bookCatalog.findUnique({
      where: { id: bookId },
      include: { reservations: true },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    if (existing.reservations && existing.reservations.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete this book because it has active reservations.",
      });
    }

    await prisma.bookCopies.deleteMany({
      where: { catalogId: bookId },
    });
    const deletedBook = await prisma.bookCatalog.delete({
      where: { id: bookId },
    });

    return res.status(200).json({
      success: true,
      message: `Book "${deletedBook.title}" has been deleted successfully.`,
      data: deletedBook,
    });
  } catch (err) {
    console.error("Error deleting book:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to delete the book. Please try again later.",
    });
  }
}

module.exports = {
  getAllBooks,
  getBookById,
  addBook,
  updateBook,
  deleteBook,
};
