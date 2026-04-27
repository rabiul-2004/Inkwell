const expreess = require("express");
const userRouter = expreess.Router();
const {
  createUser,
  loginUser,
  getAllUser,
  getUser,
} = require("../controllers/userControllers");
const validateUser = require("../middlewares/validateUser");

userRouter.get("/", (req, res) => {
  res.send("Route for user operations");
});

userRouter.post("/signup", createUser);

userRouter.post("/login", loginUser);

userRouter.get("/getuser", validateUser, getUser);

userRouter.get("/getalluser", getAllUser);

module.exports = userRouter;
