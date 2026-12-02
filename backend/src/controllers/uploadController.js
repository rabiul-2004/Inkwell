const asyncHandler = require("../utils/asyncHandler");
const { uploadAvatar } = require("../lib/upload");
const AppError = require("../utils/AppError");

const uploadAvatarImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError(400, "No image was uploaded", "NO_FILE");
  }

  const url = await uploadAvatar(req.file.buffer, req.file.mimetype);
  res.status(201).json({ success: true, url });
});

module.exports = { uploadAvatarImage };
