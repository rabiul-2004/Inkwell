const expreess = require("express");
const userRouter = expreess.Router();
const {
  createUser,
  verifyOTP,
  loginUser,
  getAllUser,
  getUser,
  getUserStatus,
  forgotPassword,
  resetPassword,
  verifyResetOTP,
} = require("../controllers/userControllers");
const validateUser = require("../middlewares/validateUser");

userRouter.get("/", (req, res) => {
  res.send("Route for user operations");
});

userRouter.post("/signup", createUser);

userRouter.post("/verify-otp", verifyOTP);

userRouter.post("/login", loginUser);

userRouter.post("/forgot-password", forgotPassword);

userRouter.post("/verify-reset-otp", verifyResetOTP);

userRouter.post("/reset-password", resetPassword);

userRouter.get("/getuser", validateUser, getUser);

userRouter.get("/getalluser", getAllUser);

userRouter.get("/status/:userId", validateUser, getUserStatus);

module.exports = userRouter;
