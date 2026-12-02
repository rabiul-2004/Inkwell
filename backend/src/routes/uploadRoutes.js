const express = require("express");
const { uploadLimiter } = require("../middlewares/rateLimit");
const { singleImage } = require("../middlewares/upload");
const controller = require("../controllers/uploadController");

const router = express.Router();

router.post("/avatar", uploadLimiter, singleImage("file"), controller.uploadAvatarImage);

module.exports = router;
