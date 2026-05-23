const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../../uploads/applications');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Create unique filename: userId-timestamp-originalname
    const uniqueSuffix = `${req.user.id}-${Date.now()}`;
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

// File filter: only allow PDF, DOCX, XLSX
const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel'
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, DOCX, and XLSX files are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  }
});

// Middleware for application file uploads (gantt_chart + budget_table)
const applicationUpload = upload.fields([
  { name: 'gantt_chart', maxCount: 1 },
  { name: 'budget_table', maxCount: 1 }
]);

// Error handling wrapper
const handleUploadErrors = (req, res, next) => {
  applicationUpload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'FILE_TOO_LARGE',
            message: 'File size exceeds the 10 MB limit.'
          }
        });
      }
      return res.status(400).json({
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message
        }
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message
        }
      });
    }
    next();
  });
};

// ── Evidence file uploads ─────────────────────────────────────────────────────

const evidenceUploadsDir = path.join(__dirname, '../../uploads/evidence');
if (!fs.existsSync(evidenceUploadsDir)) {
  fs.mkdirSync(evidenceUploadsDir, { recursive: true });
}

const evidenceStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, evidenceUploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const evidenceFileFilter = (_req, file, cb) => {
  const allowed = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel',
    'image/jpeg',
    'image/png',
    'image/jpg',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Allowed: PDF, DOCX, XLSX, PNG, JPG.'), false);
  }
};

const evidenceMulter = multer({
  storage: evidenceStorage,
  fileFilter: evidenceFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).array('files', 5);

const handleEvidenceUpload = (req, res, next) => {
  evidenceMulter(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be under 10 MB.' : err.message;
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: msg } });
    } else if (err) {
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: err.message } });
    }
    next();
  });
};

// ── Investor document uploads (public route — no req.user available) ──────────

const investorDocsDir = path.join(__dirname, '../../uploads/investor-docs');
if (!fs.existsSync(investorDocsDir)) {
  fs.mkdirSync(investorDocsDir, { recursive: true });
}

const investorDocStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, investorDocsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${ext}`);
  },
});

const investorDocFileFilter = (_req, file, cb) => {
  const allowedMimes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/octet-stream',
    'image/jpeg',
    'image/png',
    'image/jpg',
  ];
  const allowedExts = ['.pdf', '.docx', '.doc', '.jpg', '.jpeg', '.png'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Allowed: PDF, DOCX, PNG, JPG.'), false);
  }
};

const investorDocMulter = multer({
  storage: investorDocStorage,
  fileFilter: investorDocFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
}).fields([
  { name: 'business_registration', maxCount: 1 },
  { name: 'tin_certificate',       maxCount: 1 },
  { name: 'letter_of_intent',      maxCount: 1 },
  { name: 'company_profile',       maxCount: 1 },
  { name: 'representative_id',     maxCount: 1 },
]);

const handleInvestorDocUpload = (req, res, next) => {
  investorDocMulter(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE'
        ? 'Each file must be under 10 MB.'
        : err.message;
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: msg } });
    } else if (err) {
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: err.message } });
    }
    next();
  });
};

// ── Advisor resource uploads (videos + documents) ────────────────────────────

const resourcesDir = path.join(__dirname, '../../uploads/resources');
if (!fs.existsSync(resourcesDir)) {
  fs.mkdirSync(resourcesDir, { recursive: true });
}

const resourceStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, resourcesDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const resourceFileFilter = (_req, file, cb) => {
  const allowed = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel',
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Allowed: PDF, DOCX, XLSX, MP4, WEBM, OGG, MOV.'), false);
  }
};

const resourceMulter = multer({
  storage: resourceStorage,
  fileFilter: resourceFileFilter,
  limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB for videos
}).single('file');

const handleResourceUpload = (req, res, next) => {
  resourceMulter(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File must be under 200 MB.' : err.message;
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: msg } });
    } else if (err) {
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: err.message } });
    }
    next();
  });
};

// ── BD review document uploads (innovator submits for advisor review) ─────────

const bdReviewsDir = path.join(__dirname, '../../uploads/bd-reviews');
if (!fs.existsSync(bdReviewsDir)) {
  fs.mkdirSync(bdReviewsDir, { recursive: true });
}

const bdReviewStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, bdReviewsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const bdReviewFileFilter = (_req, file, cb) => {
  const allowed = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel',
    'image/jpeg',
    'image/png',
    'image/jpg',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Allowed: PDF, DOCX, XLSX, PNG, JPG.'), false);
  }
};

const bdReviewMulter = multer({
  storage: bdReviewStorage,
  fileFilter: bdReviewFileFilter,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
}).single('file');

const handleBdReviewUpload = (req, res, next) => {
  bdReviewMulter(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File must be under 20 MB.' : err.message;
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: msg } });
    } else if (err) {
      return res.status(400).json({ success: false, error: { code: 'UPLOAD_ERROR', message: err.message } });
    }
    next();
  });
};

module.exports = {
  handleUploadErrors,
  handleEvidenceUpload,
  handleInvestorDocUpload,
  handleResourceUpload,
  handleBdReviewUpload,
};
