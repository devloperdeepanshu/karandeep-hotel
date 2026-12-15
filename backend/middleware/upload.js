const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Save uploaded dish photos into optional PERSISTENT_DATA_DIR/uploads or frontend static directory (never stored in MongoDB)
const uploadDir = process.env.PERSISTENT_DATA_DIR
  ? path.join(path.resolve(process.env.PERSISTENT_DATA_DIR), 'uploads')
  : path.resolve(__dirname, '..', '..', 'frontend', 'public', 'images', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeBase = path
      .basename(file.originalname || 'dish', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 32);
    cb(null, `${Date.now()}-${safeBase || 'dish'}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, WEBP, and GIF images are allowed'));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = { upload, uploadDir };
