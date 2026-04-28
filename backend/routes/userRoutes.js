const expreess = require("express");
const userRouter = expreess.Router();
const {
  createUser,
  verifyOTP,
  loginUser,
  getAllUser,
  getUser,
} = require("../controllers/userControllers");
const validateUser = require("../middlewares/validateUser");

userRouter.get("/", (req, res) => {
  res.send("Route for user operations");
});

userRouter.post("/signup", createUser);

userRouter.post("/verify-otp", verifyOTP);

userRouter.post("/login", loginUser);

userRouter.get("/getuser", validateUser, getUser);

userRouter.get("/getalluser", getAllUser);

module.exports = userRouter;
