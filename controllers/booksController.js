const prisma = require("../utils/dbConfig");

async function getAllBooks(req, res) {
  try {
    console.log("Fetching all books...");

    const books = await prisma.bookCatalog.findMany({
      include: {
        bookCopies: {
          select: {
            shelf: true,
            status: true,
          },
        },
      },
    });

    return res.status(200).json({ success: true, data: books });
  } catch (error) {
    console.error("❌ Error fetching books:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

async function getBookById(req, res) {
  try {
    const { bookId } = req.params;

    const book = await prisma.bookCatalog.findUnique({
      where: { id: Number(bookId) },
      include: {
        bookCopies: {
          select: {
            barcode: true,
            shelf: true,
            status: true,
          },
        },
      },
    });

    if (!book) {
      return res.status(404).json({ message: "Book not found." });
    }

    return res.status(200).json({ success: true, data: book });
  } catch (error) {
    console.error("❌ Error fetching book:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

module.exports = { getAllBooks, getBookById };
