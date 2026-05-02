const User = require("../models/userModel");
const OTP = require("../models/otpModel");
const jwt = require("jsonwebtoken");
const { generateOTP, sendSignupOTPEmail, sendResetPasswordOTPEmail } = require("../lib/emailService");

const createUser = async (req, res) => {
  const { name, email, password, pic, resend } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return res.status(400).json({ success: false, message: "User already exists" });
  }

  if (!resend) {
    const pendingOTP = await OTP.findOne({ email, purpose: "signup" });
    if (pendingOTP) {
      return res.status(400).json({ success: false, message: "OTP already sent. Check your email or wait for expiry." });
    }
  } else {
    await OTP.deleteOne({ email, purpose: "signup" });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await OTP.create({
    email,
    otp,
    userData: { name, email, password, pic: pic || "" },
    expiresAt,
    purpose: "signup",
  });

  const emailResult = await sendSignupOTPEmail(email, otp);

  if (!emailResult.success) {
    await OTP.deleteOne({ email, purpose: "signup" });
    return res.status(500).json({ success: false, message: "Failed to send verification email" });
  }

  return res.json({ success: true, message: "Verification code sent to your email", email });
};

const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: "Email and OTP are required" });
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase(), purpose: "signup" });

  if (!otpRecord) {
    return res.status(400).json({ success: false, message: "No pending verification found" });
  }

  if (otpRecord.expiresAt < new Date()) {
    await OTP.deleteOne({ _id: otpRecord._id });
    return res.status(400).json({ success: false, message: "OTP has expired" });
  }

  if (otpRecord.otp !== otp) {
    return res.status(400).json({ success: false, message: "Invalid OTP" });
  }

  const { name, email: userEmail, password, pic } = otpRecord.userData;

  const newUser = await User.create({ name, email: userEmail, password, pic });

  await OTP.deleteOne({ _id: otpRecord._id });

  const token = jwt.sign({ id: newUser.id }, process.env.SECRET_KEY);

  return res.json({
    success: true,
    _id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    pic: newUser.pic,
    token,
  });
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }

  const existingUser = await User.findOne({ email });

  if (!existingUser) {
    return res.status(404).json({ success: false, message: "No user exists" });
  }

  if (await existingUser.comparePassword(password)) {
    const token = jwt.sign({ id: existingUser.id }, process.env.SECRET_KEY);
    return res.json({
      success: true,
      _id: existingUser._id,
      name: existingUser.name,
      email: existingUser.email,
      pic: existingUser.pic,
      token,
    });
  }

  return res.status(401).json({ success: false, message: "Invalid Password" });
};

const forgotPassword = async (req, res) => {
  const { email, resend } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: "Email is required" });
  }

  const existingUser = await User.findOne({ email });

  if (!existingUser) {
    return res.status(404).json({ success: false, message: "No user exists with this email" });
  }

  if (!resend) {
    const pendingOTP = await OTP.findOne({ email, purpose: "reset-password" });
    if (pendingOTP) {
      return res.status(400).json({ success: false, message: "OTP already sent. Check your email or wait for expiry." });
    }
  } else {
    await OTP.deleteOne({ email, purpose: "reset-password" });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await OTP.create({
    email,
    otp,
    userData: {},
    expiresAt,
    purpose: "reset-password",
  });

  const emailResult = await sendResetPasswordOTPEmail(email, otp);

  if (!emailResult.success) {
    await OTP.deleteOne({ email, purpose: "reset-password" });
    return res.status(500).json({ success: false, message: "Failed to send verification email" });
  }

  return res.json({ success: true, message: "Verification code sent to your email", email });
};

const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase(), purpose: "reset-password" });

  if (!otpRecord) {
    return res.status(400).json({ success: false, message: "No pending verification found" });
  }

  if (otpRecord.expiresAt < new Date()) {
    await OTP.deleteOne({ _id: otpRecord._id });
    return res.status(400).json({ success: false, message: "OTP has expired" });
  }

  if (otpRecord.otp !== otp) {
    return res.status(400).json({ success: false, message: "Invalid OTP" });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  user.password = newPassword;
  await user.save();

  await OTP.deleteOne({ _id: otpRecord._id });

  return res.json({ success: true, message: "Password reset successfully" });
};

const verifyResetOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: "Email and OTP are required" });
  }

  const otpRecord = await OTP.findOne({ email: email.toLowerCase(), purpose: "reset-password" });

  if (!otpRecord) {
    return res.status(400).json({ success: false, message: "No pending verification found" });
  }

  if (otpRecord.expiresAt < new Date()) {
    await OTP.deleteOne({ _id: otpRecord._id });
    return res.status(400).json({ success: false, message: "OTP has expired" });
  }

  if (otpRecord.otp !== otp) {
    return res.status(400).json({ success: false, message: "Invalid OTP" });
  }

  return res.json({ success: true, message: "OTP verified" });
};

const getAllUser = async (req, res) => {
  const allUsers = await User.find().select("-password");
  return res.json(allUsers);
};

const getUser = async (req, res) => {
  const keyword = req.query.search
    ? {
        $or: [
          { name: { $regex: req.query.search, $options: "i" } },
          { email: { $regex: req.query.search, $options: "i" } },
        ],
      }
    : {};

  const users = await User.find(keyword)
    .find({ _id: { $ne: req.user._id } })
    .select("-password");
  return res.json(users);
};

const getUserStatus = async (req, res) => {
  const { userId } = req.params;
  if (!userId) {
    return res.status(400).json({ success: false, message: "userId required" });
  }

  const user = await User.findById(userId).select("isOnline lastSeen");
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  return res.json({
    isOnline: user.isOnline,
    lastSeen: user.lastSeen,
  });
};

module.exports = { createUser, verifyOTP, loginUser, getAllUser, getUser, getUserStatus, forgotPassword, resetPassword, verifyResetOTP };