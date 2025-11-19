// prisma/seed.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function seed() {
  try {
    console.log("\n🌱 Seeding database...");

    // ===========================
    // 1. Clear existing data
    // ===========================
    await prisma.notifications.deleteMany();
    await prisma.helpTickets.deleteMany();
    await prisma.userFeedback.deleteMany();
    await prisma.cabinBookings.deleteMany();
    await prisma.seatBookings.deleteMany();
    await prisma.loans.deleteMany();
    await prisma.reservations.deleteMany();
    await prisma.bookCopies.deleteMany();
    await prisma.bookCatalog.deleteMany();
    await prisma.cabins.deleteMany();
    await prisma.seats.deleteMany();
    await prisma.libraryRules.deleteMany();
    await prisma.libraryTimings.deleteMany();
    await prisma.announcements.deleteMany();

    console.log("🧹 Old data cleared.");

    // ===========================
    // 2. Seed Book Catalog
    // ===========================
    const booksData = [
      {
        title: "The Silent Patient",
        authorName: "Alex Michaelides",
        publisher: "Orion",
        genre: "THRILLER",
        description: "A psychological thriller about a woman's act of violence.",
        coverImg: null,
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 5,
      },
      {
        title: "Atomic Habits",
        authorName: "James Clear",
        publisher: "Penguin Random House",
        genre: "SELF_HELP",
        description: "An actionable guide to building good habits.",
        coverImg: null,
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 4,
      },
      {
        title: "Harry Potter and the Sorcerer's Stone",
        authorName: "J.K. Rowling",
        publisher: "Bloomsbury",
        genre: "FANTASY",
        description: "The first book of the iconic Harry Potter series.",
        coverImg: null,
        ebookLink: null,
        totalCopies: 10,
        availableCopies: 10,
      },
      {
        title: "The Great Gatsby",
        authorName: "F. Scott Fitzgerald",
        publisher: "Scribner",
        genre: "CLASSICS",
        description: "A novel about the American dream and tragic love.",
        coverImg: null,
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 6,
      }
    ];

    const bookCatalog = await prisma.bookCatalog.createMany({
      data: booksData,
    });

    console.log(`📚 Inserted ${booksData.length} book catalog entries.`);

    // ===========================
    // 3. Seed Book Copies
    // ===========================
    const allCatalog = await prisma.bookCatalog.findMany();

    for (const catalog of allCatalog) {
      let copies = [];
      for (let i = 1; i <= catalog.totalCopies; i++) {
        copies.push({
          catalogId: catalog.id,
          barcode: `BOOK-${catalog.id}-${i}`,
          shelf: `SHELF-${Math.ceil(Math.random() * 10)}`,
          status: "AVAILABLE",
        });
      }
      await prisma.bookCopies.createMany({ data: copies });
    }
    console.log("📦 Book copies created.");

    // ===========================
    // 4. Seed Seats
    // ===========================
    const seatsData = [];
    for (let i = 1; i <= 20; i++) {
      seatsData.push({
        label: `Seat-${i}`,
        location: "Reading Hall",
        type: "Regular",
      });
    }

    await prisma.seats.createMany({ data: seatsData });
    console.log(`💺 Inserted ${seatsData.length} seats.`);

    // ===========================
    // 5. Seed Cabins
    // ===========================
    const cabinsData = [
      { name: "Cabin A", location: "Floor 1", capacity: 4 },
      { name: "Cabin B", location: "Floor 1", capacity: 6 },
      { name: "Cabin C", location: "Floor 2", capacity: 2 },
    ];

    await prisma.cabins.createMany({ data: cabinsData });
    console.log("🏛️ Cabins inserted.");

    // ===========================
    // 6. Seed Library Rules
    // ===========================
    const rulesData = [
      { content: "Please maintain silence in the reading hall.", versionNo: 1 },
      { content: "Food and drinks are not allowed.", versionNo: 1 },
      { content: "Return borrowed books on time.", versionNo: 1 },
    ];

    await prisma.libraryRules.createMany({ data: rulesData });
    console.log("📘 Library rules inserted.");

    // ===========================
    // 7. Seed Library Timings
    // ===========================
    const timingsData = [
      { dayOfWeek: "Monday", openTime: new Date("2024-01-01T08:00:00"), closeTime: new Date("2024-01-01T20:00:00") },
      { dayOfWeek: "Tuesday", openTime: new Date("2024-01-01T08:00:00"), closeTime: new Date("2024-01-01T20:00:00") },
      { dayOfWeek: "Wednesday", openTime: new Date("2024-01-01T08:00:00"), closeTime: new Date("2024-01-01T20:00:00") },
      { dayOfWeek: "Thursday", openTime: new Date("2024-01-01T08:00:00"), closeTime: new Date("2024-01-01T20:00:00") },
      { dayOfWeek: "Friday", openTime: new Date("2024-01-01T08:00:00"), closeTime: new Date("2024-01-01T20:00:00") },
      { dayOfWeek: "Saturday", openTime: new Date("2024-01-01T10:00:00"), closeTime: new Date("2024-01-01T18:00:00") },
      { dayOfWeek: "Sunday", openTime: new Date("2024-01-01T10:00:00"), closeTime: new Date("2024-01-01T16:00:00") },
    ];

    await prisma.libraryTimings.createMany({ data: timingsData });
    console.log("⏰ Library timings inserted.");

    // ===========================
    // 8. Seed Announcements
    // ===========================
    const announcementsData = [
      {
        title: "New Arrivals!",
        content: "We have added 50+ new books to the library.",
        createdBy: 1, // admin or librarian userID
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      {
        title: "Holiday Notice",
        content: "Library will remain closed on Republic Day.",
        createdBy: 1,
        startDate: new Date(),
        endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    ];

    await prisma.announcements.createMany({ data: announcementsData });
    console.log("📢 Announcements inserted.");

    console.log("\n🎉 Seeding completed successfully!");
  } catch (error) {
    console.error("❌ Error while seeding:", error);
  } finally {
    await prisma.$disconnect();
  }
}

seed();
