const cloudinary = require("cloudinary").v2;
const { config } = require("../config/env");
const AppError = require("../utils/AppError");

if (config.uploadEnabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/**
 * Uploads a buffer through Cloudinary's signed upload API. The browser never
 * receives the API secret or a reusable upload preset.
 */
const uploadAvatar = (buffer, mimetype) => {
  if (!config.uploadEnabled) {
    throw new AppError(
      503,
      "Image uploads are not configured on this server",
      "UPLOAD_DISABLED",
    );
  }
  if (!ALLOWED_MIME.has(mimetype)) {
    throw new AppError(415, "Only JPEG, PNG, WebP, or GIF images are allowed", "INVALID_FILE_TYPE");
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: config.cloudinary.folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "gif"],
        transformation: [{ width: 512, height: 512, crop: "limit" }],
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(new AppError(502, "Image upload failed", "UPLOAD_FAILED"));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
};

module.exports = { uploadAvatar, ALLOWED_MIME };
