// prisma/seed.js
// Run with: node prisma/seed.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickShelf() {
  const block = ["A", "B", "C", "D", "E"][Math.floor(Math.random() * 5)];
  const row = randInt(1, 12);
  return `Block ${block} - Row ${row}`;
}

function pickCopyStatus() {
  // bias toward AVAILABLE
  const r = Math.random();
  if (r < 0.78) return "AVAILABLE";
  if (r < 0.92) return "LOANED";
  if (r < 0.98) return "DAMAGED";
  return "LOST";
}

async function seed() {
  try {
    // This script DELETES every row in every table before inserting.
    // Refuse to run unless the caller explicitly opts in:
    //   CONFIRM_WIPE=yes node prisma/seed.js
    if (process.env.CONFIRM_WIPE !== "yes") {
      console.error(
        "\n⛔ Refusing to run: this seed wipes ALL data (books, copies, users' loans, bookings...).\n" +
          "   The DATABASE_URL in .env points at the live database used by the deployed site.\n" +
          "   If you really want to erase it and reseed, run:\n\n" +
          "     CONFIRM_WIPE=yes node prisma/seed.js\n"
      );
      process.exitCode = 1;
      return;
    }

    console.log("\n🌱 Starting seed...");

    // 1) Clear existing data (order matters for FK)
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

    console.log("🧹 Cleared old data.");

    // 2) Prepare catalog data (40 books)
    const booksData = [
      // Your sample books (enriched)
      {
        title: "Zana and the Bumbling Genie",
        authorName: "Ritika Sharma",
        publisher: "Sunbird Books",
        genre: "CHILDREN",
        description:
          "A heartwarming children's tale of friendship, courage and a mischievous genie who helps a young girl find her voice.",
        coverImg: "https://picsum.photos/seed/zana/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 4,
      },
      {
        title: "Wolf King",
        authorName: "Drew Ferran",
        publisher: "Moonlit Press",
        genre: "FANTASY",
        description:
          "Epic fantasy about a young man discovering his heritage as the last Werewolf ruler and fighting to reclaim his land.",
        coverImg: "https://picsum.photos/seed/wolfking/400/600",
        ebookLink: null,
        totalCopies: 8,
        availableCopies: 6,
      },
      {
        title: "The Whisperwicks: The Impossible Trials of Benjamiah Creek",
        authorName: "E. T. Harrington",
        publisher: "Silverleaf",
        genre: "YOUNG_ADULT",
        description:
          "A magical coming-of-age adventure featuring trials, friendships, and riddles that test courage and loyalty.",
        coverImg: "https://picsum.photos/seed/whisperwicks/400/600",
        ebookLink: null,
        totalCopies: 7,
        availableCopies: 5,
      },
      {
        title: "The Indian Stock Market Simplified",
        authorName: "Amit Verma",
        publisher: "FinLearn Publishing",
        genre: "NON_FICTION",
        description: "A practical beginner's guide to investing and understanding India's stock markets.",
        coverImg: "https://picsum.photos/seed/indianstock/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 5,
      },
      {
        title: "Brick by Brick",
        authorName: "Nisha Patel",
        publisher: "Startup Press",
        genre: "NON_FICTION",
        description:
          "From middle-class roots to entrepreneurial success — a practical roadmap for building and scaling startups.",
        coverImg: "https://picsum.photos/seed/brickbybrick/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 3,
      },
      {
        title: "500 Tips for Startup Folks",
        authorName: "Mayank Suri",
        publisher: "Hatchery Media",
        genre: "NON_FICTION",
        description:
          "An execution-focused toolkit with 500 actionable tips for founders and startup teams.",
        coverImg: "https://picsum.photos/seed/500tips/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 4,
      },
      {
        title: "Tinkle Double Double Digest No. 2",
        authorName: "Compilation",
        publisher: "Amar Chitra Katha",
        genre: "CHILDREN",
        description:
          "A collection of classic Indian comics featuring Suppandi, Shikari Shambu, and more.",
        coverImg: "https://picsum.photos/seed/tinkle2/400/600",
        ebookLink: null,
        totalCopies: 10,
        availableCopies: 7,
      },
      {
        title: "Tinkle Double Double Digest No. 98",
        authorName: "Compilation",
        publisher: "Amar Chitra Katha",
        genre: "CHILDREN",
        description: "Popular Indian children's comic digest with humor and short stories.",
        coverImg: "https://picsum.photos/seed/tinkle98/400/600",
        ebookLink: null,
        totalCopies: 8,
        availableCopies: 6,
      },
      {
        title: "The Psychology of Money",
        authorName: "Morgan Housel",
        publisher: "Harriman House",
        genre: "NON_FICTION",
        description:
          "Timeless lessons on behavior and decision-making in finance — why managing money is more about psychology than spreadsheets.",
        coverImg: "https://picsum.photos/seed/psychmoney/400/600",
        ebookLink: null,
        totalCopies: 9,
        availableCopies: 2,
      },

      // Additional realistic books for broad genre coverage
      {
        title: "Atomic Habits",
        authorName: "James Clear",
        publisher: "Avery",
        genre: "SELF_HELP",
        description:
          "An actionable guide to building better habits and breaking bad ones with small practical changes.",
        coverImg: "https://picsum.photos/seed/atomichabits/400/600",
        ebookLink: null,
        totalCopies: 12,
        availableCopies: 9,
      },
      {
        title: "Harry Potter and the Sorcerer's Stone",
        authorName: "J.K. Rowling",
        publisher: "Bloomsbury",
        genre: "FANTASY",
        description: "The first book of the global phenomenon — magic, friendship, and adventure at Hogwarts.",
        coverImg: "https://picsum.photos/seed/harry1/400/600",
        ebookLink: null,
        totalCopies: 15,
        availableCopies: 11,
      },
      {
        title: "The Great Gatsby",
        authorName: "F. Scott Fitzgerald",
        publisher: "Scribner",
        genre: "CLASSICS",
        description: "A portrait of the Jazz Age and a tragic tale of love and loss in 1920s America.",
        coverImg: "https://picsum.photos/seed/gatsby/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 2,
      },
      {
        title: "The Silent Patient",
        authorName: "Alex Michaelides",
        publisher: "Celadon Books",
        genre: "THRILLER",
        description:
          "A gripping psychological thriller about a woman's inexplicable act of violence and the therapist determined to uncover why.",
        coverImg: "https://picsum.photos/seed/silentpatient/400/600",
        ebookLink: null,
        totalCopies: 7,
        availableCopies: 5,
      },
      {
        title: "The Alchemist",
        authorName: "Paulo Coelho",
        publisher: "HarperOne",
        genre: "ADVENTURE",
        description: "A philosophical adventure about following your dreams and listening to your heart.",
        coverImg: "https://picsum.photos/seed/alchemist/400/600",
        ebookLink: null,
        totalCopies: 10,
        availableCopies: 4,
      },
      {
        title: "Sapiens: A Brief History of Humankind",
        authorName: "Yuval Noah Harari",
        publisher: "Harper",
        genre: "HISTORICAL",
        description:
          "A sweeping narrative exploring the history and impact of Homo sapiens across civilizations.",
        coverImg: "https://picsum.photos/seed/sapiens/400/600",
        ebookLink: null,
        totalCopies: 8,
        availableCopies: 3,
      },
      {
        title: "Becoming",
        authorName: "Michelle Obama",
        publisher: "Crown",
        genre: "BIOGRAPHY",
        description:
          "A deeply personal memoir from the former First Lady exploring identity, family and public life.",
        coverImg: "https://picsum.photos/seed/becoming/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 1,
      },
      {
        title: "Norwegian Wood",
        authorName: "Haruki Murakami",
        publisher: "Vintage",
        genre: "CLASSICS",
        description: "A melancholic story of love and loss set in 1960s Tokyo.",
        coverImg: "https://picsum.photos/seed/norwegianwood/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 3,
      },
      {
        title: "The Body Keeps the Score",
        authorName: "Bessel van der Kolk",
        publisher: "Viking",
        genre: "NON_FICTION",
        description:
          "Groundbreaking work on trauma, its imprint on the body and effective treatments for recovery.",
        coverImg: "https://picsum.photos/seed/bodyscore/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 4,
      },
      {
        title: "Dune",
        authorName: "Frank Herbert",
        publisher: "Chilton Books",
        genre: "SCIENCE_FICTION",
        description: "Epic science fiction about politics, religion and ecology on the desert planet Arrakis.",
        coverImg: "https://picsum.photos/seed/dune/400/600",
        ebookLink: null,
        totalCopies: 9,
        availableCopies: 7,
      },
      {
        title: "The Girl with the Dragon Tattoo",
        authorName: "Stieg Larsson",
        publisher: "Norstedts Förlag",
        genre: "MYSTERY",
        description: "A tense mystery involving family secrets, corporate corruption, and a brilliant hacker.",
        coverImg: "https://picsum.photos/seed/dragontattoo/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 5,
      },
      {
        title: "The Subtle Art of Not Giving a F*ck",
        authorName: "Mark Manson",
        publisher: "Harper",
        genre: "SELF_HELP",
        description: "A counterintuitive approach to living a better life by choosing what truly matters.",
        coverImg: "https://picsum.photos/seed/subtleart/400/600",
        ebookLink: null,
        totalCopies: 7,
        availableCopies: 6,
      },
      {
        title: "Thinking, Fast and Slow",
        authorName: "Daniel Kahneman",
        publisher: "Farrar, Straus and Giroux",
        genre: "NON_FICTION",
        description:
          "A tour-de-force on cognitive biases and the two systems that drive how we think and make decisions.",
        coverImg: "https://picsum.photos/seed/thinkingfastslow/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 2,
      },
      {
        title: "Pride and Prejudice",
        authorName: "Jane Austen",
        publisher: "T. Egerton",
        genre: "CLASSICS",
        description: "A witty exploration of manners, marriage, and social class in 19th-century England.",
        coverImg: "https://picsum.photos/seed/prideprejudice/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 4,
      },
      {
        title: "The Hobbit",
        authorName: "J.R.R. Tolkien",
        publisher: "George Allen & Unwin",
        genre: "FANTASY",
        description: "Bilbo Baggins' unexpected journey that sets in motion the events of The Lord of the Rings.",
        coverImg: "https://picsum.photos/seed/hobbit/400/600",
        ebookLink: null,
        totalCopies: 11,
        availableCopies: 9,
      },
      {
        title: "The Da Vinci Code",
        authorName: "Dan Brown",
        publisher: "Doubleday",
        genre: "THRILLER",
        description:
          "A fast-paced thriller that blends art history, secret societies, and an urgent puzzle to solve.",
        coverImg: "https://picsum.photos/seed/davinci/400/600",
        ebookLink: null,
        totalCopies: 8,
        availableCopies: 4,
      },
      {
        title: "Where the Crawdads Sing",
        authorName: "Delia Owens",
        publisher: "G.P. Putnam's Sons",
        genre: "Fiction".toUpperCase ? "FICTION" : "FICTION",
        description:
          "A coming-of-age murder mystery and lyrical portrait of the natural world in the American South.",
        coverImg: "https://picsum.photos/seed/crawdads/400/600",
        ebookLink: null,
        totalCopies: 7,
        availableCopies: 1,
      },
      {
        title: "Educated",
        authorName: "Tara Westover",
        publisher: "Random House",
        genre: "BIOGRAPHY",
        description:
          "A memoir about education and self-invention by a woman who grew up isolated and later earned a PhD.",
        coverImg: "https://picsum.photos/seed/educated/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 2,
      },
      {
        title: "The Power of Habit",
        authorName: "Charles Duhigg",
        publisher: "Random House",
        genre: "SELF_HELP",
        description: "Explains the science of habit formation and how to harness it for change.",
        coverImg: "https://picsum.photos/seed/powerhabit/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 4,
      },
      {
        title: "The Hunger Games",
        authorName: "Suzanne Collins",
        publisher: "Scholastic Press",
        genre: "YOUNG_ADULT",
        description: "A dystopian YA trilogy starter about survival and rebellion.",
        coverImg: "https://picsum.photos/seed/hungergames/400/600",
        ebookLink: null,
        totalCopies: 10,
        availableCopies: 6,
      },
      {
        title: "The Shining",
        authorName: "Stephen King",
        publisher: "Doubleday",
        genre: "HORROR",
        description: "A chilling novel about an isolated hotel, supernatural forces, and a family's descent into madness.",
        coverImg: "https://picsum.photos/seed/shining/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 3,
      },
      {
        title: "A Brief History of Time",
        authorName: "Stephen Hawking",
        publisher: "Bantam Books",
        genre: "NON_FICTION",
        description: "An accessible introduction to cosmology and the universe's major questions.",
        coverImg: "https://picsum.photos/seed/briefhistory/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 2,
      },
      {
        title: "The Kite Runner",
        authorName: "Khaled Hosseini",
        publisher: "Riverhead Books",
        genre: "HISTORICAL",
        description: "A moving story of friendship, betrayal, and redemption set in Afghanistan.",
        coverImg: "https://picsum.photos/seed/kiterunner/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 1,
      },
      {
        title: "Invisible Women",
        authorName: "Caroline Criado Perez",
        publisher: "Abrams Press",
        genre: "NON_FICTION",
        description:
          "Data and examples revealing gender bias in a world designed around men, and its consequences.",
        coverImg: "https://picsum.photos/seed/invisiblewomen/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 4,
      },
      {
        title: "The Road",
        authorName: "Cormac McCarthy",
        publisher: "Knopf",
        genre: "FICTION",
        description: "A bleak but powerful post-apocalyptic novel about a father and son's survival journey.",
        coverImg: "https://picsum.photos/seed/theroad/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 2,
      },
      {
        title: "The Old Man and the Sea",
        authorName: "Ernest Hemingway",
        publisher: "Scribner",
        genre: "CLASSICS",
        description:
          "A short classic about an old fisherman's epic struggle with a giant marlin and his personal dignity.",
        coverImg: "https://picsum.photos/seed/oldmansea/400/600",
        ebookLink: null,
        totalCopies: 3,
        availableCopies: 1,
      },
      {
        title: "Crime and Punishment",
        authorName: "Fyodor Dostoevsky",
        publisher: "The Russian Messenger",
        genre: "CLASSICS",
        description:
          "A psychological novel exploring guilt, redemption and morality in 19th-century Russia.",
        coverImg: "https://picsum.photos/seed/crimepunish/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 4,
      },
      {
        title: "The Martian",
        authorName: "Andy Weir",
        publisher: "Crown",
        genre: "SCIENCE_FICTION",
        description:
          "A stranded astronaut's fight to survive on Mars using ingenuity, humor and engineering.",
        coverImg: "https://picsum.photos/seed/martian/400/600",
        ebookLink: null,
        totalCopies: 8,
        availableCopies: 6,
      },
      {
        title: "The Fault in Our Stars",
        authorName: "John Green",
        publisher: "Dutton Books",
        genre: "YOUNG_ADULT",
        description:
          "A bittersweet YA love story about mortality and growing up in the face of illness.",
        coverImg: "https://picsum.photos/seed/faultstars/400/600",
        ebookLink: null,
        totalCopies: 7,
        availableCopies: 5,
      },
      {
        title: "Meditations",
        authorName: "Marcus Aurelius",
        publisher: "Penguin Classics",
        genre: "CLASSICS",
        description: "Stoic reflections on virtue, duty and the good life from the Roman emperor.",
        coverImg: "https://picsum.photos/seed/meditations/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 4,
      },
      // A few more modern/technical/business titles
      {
        title: "Clean Code",
        authorName: "Robert C. Martin",
        publisher: "Prentice Hall",
        genre: "NON_FICTION",
        description:
          "A handbook of agile software craftsmanship — best practices for writing maintainable code.",
        coverImg: "https://picsum.photos/seed/cleancode/400/600",
        ebookLink: null,
        totalCopies: 6,
        availableCopies: 3,
      },
      {
        title: "Deep Work",
        authorName: "Cal Newport",
        publisher: "Grand Central Publishing",
        genre: "SELF_HELP",
        description:
          "Strategies for focused success in a distracted world — cultivating deep, meaningful work sessions.",
        coverImg: "https://picsum.photos/seed/deepwork/400/600",
        ebookLink: null,
        totalCopies: 5,
        availableCopies: 5,
      },
      {
        title: "Algorithms to Live By",
        authorName: "Brian Christian, Tom Griffiths",
        publisher: "Henry Holt and Co.",
        genre: "NON_FICTION",
        description:
          "Applying computer science algorithms to everyday human decision-making for practical improvement.",
        coverImg: "https://picsum.photos/seed/algorithms/400/600",
        ebookLink: null,
        totalCopies: 4,
        availableCopies: 4,
      },
    ];

    // 3) Insert catalog
    await prisma.bookCatalog.createMany({
      data: booksData,
      skipDuplicates: true,
    });

    console.log(`📚 Inserted ${booksData.length} book catalog entries.`);

    // 4) Create book copies per catalog entry
    const allCatalog = await prisma.bookCatalog.findMany();

    for (const catalog of allCatalog) {
      const copies = [];
      // Use the totalCopies stored to create that many BookCopies rows
      for (let i = 1; i <= Math.max(1, Number(catalog.totalCopies || 1)); i++) {
        const barcode = `BOOK-${catalog.id}-${i}`; // unique barcode per copy
        copies.push({
          catalogId: catalog.id,
          barcode,
          shelf: pickShelf(),
          status: pickCopyStatus(),
        });
      }
      if (copies.length > 0) {
        await prisma.bookCopies.createMany({ data: copies, skipDuplicates: true });
      }
    }

    console.log("📦 Book copies created.");

    // 5) Seed Seats (20)
    const seatsData = [];
    for (let i = 1; i <= 20; i++) {
      seatsData.push({
        label: `Seat-${i}`,
        location: "Reading Hall",
        type: i % 5 === 0 ? "Accessible" : "Regular",
      });
    }
    await prisma.seats.createMany({ data: seatsData });
    console.log("💺 Seats inserted.");

    // 6) Seed Cabins
    const cabinsData = [
      { name: "Cabin A", location: "Floor 1", capacity: 4 },
      { name: "Cabin B", location: "Floor 1", capacity: 6 },
      { name: "Cabin C", location: "Floor 2", capacity: 2 },
    ];
    await prisma.cabins.createMany({ data: cabinsData });
    console.log("🏛️ Cabins inserted.");

    // 7) Library rules
    const rulesData = [
      { content: "Maintain silence in the reading hall.", versionNo: 1 },
      { content: "Food and drinks not allowed.", versionNo: 1 },
      { content: "Return borrowed books within due date.", versionNo: 1 },
    ];
    await prisma.libraryRules.createMany({ data: rulesData });
    console.log("📘 Rules inserted.");

    // 8) Library timings
    const timingsData = [
      { dayOfWeek: "Monday", openTime: new Date("2024-01-01T08:00:00Z"), closeTime: new Date("2024-01-01T20:00:00Z") },
      { dayOfWeek: "Tuesday", openTime: new Date("2024-01-01T08:00:00Z"), closeTime: new Date("2024-01-01T20:00:00Z") },
      { dayOfWeek: "Wednesday", openTime: new Date("2024-01-01T08:00:00Z"), closeTime: new Date("2024-01-01T20:00:00Z") },
      { dayOfWeek: "Thursday", openTime: new Date("2024-01-01T08:00:00Z"), closeTime: new Date("2024-01-01T20:00:00Z") },
      { dayOfWeek: "Friday", openTime: new Date("2024-01-01T08:00:00Z"), closeTime: new Date("2024-01-01T20:00:00Z") },
      { dayOfWeek: "Saturday", openTime: new Date("2024-01-01T10:00:00Z"), closeTime: new Date("2024-01-01T18:00:00Z") },
      { dayOfWeek: "Sunday", openTime: new Date("2024-01-01T10:00:00Z"), closeTime: new Date("2024-01-01T16:00:00Z") },
    ];
    await prisma.libraryTimings.createMany({ data: timingsData });
    console.log("⏰ Timings inserted.");

    // 9) Announcements
    const announcementsData = [
      {
        title: "New Arrivals!",
        content: "We added a batch of new books across fiction, non-fiction, and children's genres.",
        createdBy: 1,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        pinned: false,
      },
      {
        title: "Closed on Public Holiday",
        content: "Library will be closed for observance of the upcoming public holiday.",
        createdBy: 1,
        startDate: new Date(),
        endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        pinned: false,
      },
    ];
    await prisma.announcements.createMany({ data: announcementsData });
    console.log("📢 Announcements inserted.");

    console.log("\n🎉 Seeding completed successfully!");
  } catch (error) {
    console.error("❌ Error while seeding:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

seed();
