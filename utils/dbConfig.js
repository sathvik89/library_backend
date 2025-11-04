const { PrismaClient } = require("../prisma/generated");

const prisma = new PrismaClient();

module.exports = prisma;
//to import do this things --- const prisma = require('../utils/dbConfig');