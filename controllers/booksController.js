const prisma = require("../utils/dbConfig");

const SORTABLE_FIELDS = new Set([
  "title",
  "authorName",
  "availableCopies",
  "totalCopies",
  "id",
]);
// multiple ordering by fields
function buildOrderBy(sortByRaw = "", sortFieldRaw = "", sortOrderRaw = "") {
  const input =
    sortByRaw ||
    (sortFieldRaw ? `${sortFieldRaw}_${sortOrderRaw || "asc"}` : "");
  if (!input) return { title: "asc" };

  const parts = input
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

  const order = [];

  for (const token of parts) {
    const [field, dirRaw] = token.split("_").map((v) => v.trim());
    let dir = dirRaw?.toLowerCase() || "asc";

    if (!SORTABLE_FIELDS.has(field)) continue;
    if (dir !== "asc" && dir !== "desc") dir = "asc";

    order.push({ [field]: dir });
  }

  if (order.length === 0) return { title: "asc" };
  return order.length === 1 ? order[0] : order;
}

async function getAllBooks(req, res) {
  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      genre,
      availability,
      sortBy,
      sort: sortField,
      order: sortOrder,
    } = req.query;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));

    const where = {};
    const q = typeof search === "string" ? search.trim() : "";

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { authorName: { contains: q, mode: "insensitive" } },
      ];
    }

    if (genre) where.genre = genre;

    if (availability === "available") {
      where.availableCopies = { gt: 0 };
    } else if (availability === "unavailable") {
      where.availableCopies = 0;
    }

    const orderBy = buildOrderBy(sortBy, sortField, sortOrder);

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
    if (!Number.isInteger(id) || id <= 0) {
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
        message: "At least one copy must be provided.",
      });
    }

    const duplicate = await prisma.bookCatalog.findFirst({
      where: { title: { equals: title, mode: "insensitive" } },
    });

    if (duplicate) {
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
      message: "Error adding book. Please try again.",
    });
  }
}

module.exports = {
  getAllBooks,
  getBookById,
  addBook,
};
