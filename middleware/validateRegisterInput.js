// let bcrypt = require("bcrypt");
// const prisma = require("../utils/dbConfig");
// const { use } = require("react");
// async function registerUser(req, res, next) {
//   try {
//     let { userName, email, password, phone, rollNo, role } = req.body;
//     if (!userName || !email || !password) {
//       return res
//         .status(400)
//         .json({ message: "Please fill all the required fields" });
//     }
//     if (userName.length < 8 || password.length < 8) {
//       return res
//         .status(400)
//         .json({ message: "Make sure the password and username is big enough" });
//     }
//     let hash = await bcrypt.hash(password, 10);
//     console.log(hash);
//     let storeDb = await prisma.users.create({
//       data: {
//         userName,
//         email,
//         passwordHash: password,
//         phone,
//         rollNo,
//         role,
//       },
//     });
//     console.log(storeDb);
//     return res.status(201).json({
//       message: `Success User: ${storeDb.userName} have been registered !!`,
//     });
//     next();
//   } catch (eror) {
//     console.log(eror);
//     return res.status(500).send("Internal Server Eror");
//   }
// }
// module.exports({ registerUser });
// Input validation middleware for registration
function validateRegisterInput(req, res, next) {
  console.log("IN MiddleWare");
  const { userName, email, password } = req.body;
  if (!userName || !email || !password) {
    return res
      .status(400)
      .json({ message: "All required fields must be filled." });
  }
  if (userName.length < 6) {
    return res.status(400).json({
      message: "Username must be at least 6 chars ",
    });
  }
  if (userName.length < 6 || password.length < 8) {
    return res.status(400).json({
      message: "password must be at least 8 chars.",
    });
  }
  //email check
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ message: "Invalid email format." });
  }
  next();
}

module.exports = validateRegisterInput;
