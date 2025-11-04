const express = require("express");
const app = express();

app.use(express.json());

app.use('/auth',authenticate,registerRoute)




app.listen(3000, () => console.log("Server Started 🔥"));
