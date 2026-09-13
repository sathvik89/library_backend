// Seats in the reading hall, laid out the way the room actually is.
// Run with: node prisma/seedSeats.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const tables = [
  { prefix: "A", count: 3, zone: "Round table A" },
  { prefix: "B", count: 3, zone: "Round table B" },
  { prefix: "C", count: 3, zone: "Round table C" },
  { prefix: "D", count: 6, zone: "Quiet desk" },
  { prefix: "E", count: 8, zone: "Long reading table" },
  { prefix: "F", count: 6, zone: "Window table F" },
  { prefix: "G", count: 5, zone: "Window table G" },
  { prefix: "H", count: 6, zone: "Window table H" },
  { prefix: "J", count: 6, zone: "Study table J" },
  { prefix: "K", count: 6, zone: "Study table K" },
  { prefix: "L", count: 6, zone: "Study table L" },
];

function buildSeats() {
  const seats = [];
  for (const table of tables) {
    for (let i = 1; i <= table.count; i++) {
      seats.push({
        label: `${table.prefix}${i}`,
        location: table.zone,
        type: "Regular",
      });
    }
  }
  return seats;
}

async function reseedSeats() {
  const seats = buildSeats();
  await prisma.seatBookings.deleteMany();
  await prisma.seats.deleteMany();
  await prisma.seats.createMany({ data: seats });
  return seats.length;
}

if (require.main === module) {
  reseedSeats()
    .then((n) => console.log(`${n} seats inserted.`))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { buildSeats, reseedSeats };
