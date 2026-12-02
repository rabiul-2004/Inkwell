const multer = require("multer");
const { config } = require("../config/env");
const { ALLOWED_MIME } = require("../lib/upload");
const AppError = require("../utils/AppError");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(new AppError(415, "Only JPEG, PNG, WebP, or GIF images are allowed", "INVALID_FILE_TYPE"));
      return;
    }
    cb(null, true);
  },
});

const singleImage = (field) => (req, res, next) => {
  upload.single(field)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(
          new AppError(413, "Image is too large", "FILE_TOO_LARGE", {
            maxBytes: config.maxUploadBytes,
          }),
        );
      }
      return next(new AppError(400, error.message, "UPLOAD_ERROR"));
    }
    return next(error);
  });
};

module.exports = { singleImage };
