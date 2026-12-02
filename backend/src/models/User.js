const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const BCRYPT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: { type: String, required: true, select: false },
    pic: { type: String, default: "", maxlength: 2048 },
    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date, default: null },
    /** Incremented to invalidate every existing access token for this user. */
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) return next();

  // Password reset and signup verification already store a bcrypt hash.
  if (/^\$2[aby]\$\d{2}\$/.test(this.password)) return next();

  try {
    this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
    return next();
  } catch (error) {
    return next(error);
  }
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.index({ name: 1 });

const User = mongoose.model("User", userSchema);

module.exports = User;
