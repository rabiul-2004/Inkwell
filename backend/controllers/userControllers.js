const User = require("../models/userModel");
const OTP = require("../models/otpModel");
const jwt = require("jsonwebtoken");
const { google } = require("googleapis");
const nodemailer = require("nodemailer");

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);
oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const getAccessToken = async () => {
  try {
    const accessToken = await oauth2Client.getAccessToken();
    return accessToken.token;
  } catch (error) {
    console.error("Error getting access token:", error);
    throw error;
  }
};

const sendEmail = async (email, subject, html) => {
  try {
    const accessToken = await getAccessToken();

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: process.env.GOOGLE_EMAIL_USER,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
        accessToken: accessToken,
      },
    });

    const mailOptions = {
      from: `"ChatApp" <${process.env.GOOGLE_EMAIL_USER}>`,
      to: email,
      subject,
      html,
    };

    const result = await transporter.sendMail(mailOptions);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error("Error sending email:", error);
    return { success: false, error: error.message };
  }
};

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

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; background-color: #1e293b; border-radius: 10px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #6366f1; font-size: 28px; margin: 0;">ChatApp</h1>
      </div>
      <div style="background-color: #0f172a; padding: 30px; border-radius: 8px;">
        <h2 style="color: #f1f5f9; margin: 0 0 20px 0;">Verify your email address</h2>
        <p style="color: #94a3b8; font-size: 16px; line-height: 1.6;">
          Thank you for signing up! Please use the following OTP to verify your email address:
        </p>
        <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
          <span style="font-size: 32px; font-weight: bold; color: white; letter-spacing: 8px;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px;">
          This OTP will expire in <strong style="color: #f1f5f9;">10 minutes</strong>.
        </p>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
          If you didn't request this, please ignore this email.
        </p>
      </div>
      <p style="color: #64748b; font-size: 12px; text-align: center; margin-top: 20px;">
        © ${new Date().getFullYear()} ChatApp. All rights reserved.
      </p>
    </div>
  `;

  const emailResult = await sendEmail(email, "Verify your ChatApp account", emailHtml);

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

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; background-color: #1e293b; border-radius: 10px;">
      <div style="text-align: center; padding: 20px 0;">
        <h1 style="color: #6366f1; font-size: 28px; margin: 0;">ChatApp</h1>
      </div>
      <div style="background-color: #0f172a; padding: 30px; border-radius: 8px;">
        <h2 style="color: #f1f5f9; margin: 0 0 20px 0;">Reset your password</h2>
        <p style="color: #94a3b8; font-size: 16px; line-height: 1.6;">
          You requested to reset your password. Use the following OTP to proceed:
        </p>
        <div style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
          <span style="font-size: 32px; font-weight: bold; color: white; letter-spacing: 8px;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px;">
          This OTP will expire in <strong style="color: #f1f5f9;">10 minutes</strong>.
        </p>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
          If you didn't request this, please ignore this email. Your password will remain unchanged.
        </p>
      </div>
      <p style="color: #64748b; font-size: 12px; text-align: center; margin-top: 20px;">
        © ${new Date().getFullYear()} ChatApp. All rights reserved.
      </p>
    </div>
  `;

  const emailResult = await sendEmail(email, "Reset your ChatApp password", emailHtml);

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