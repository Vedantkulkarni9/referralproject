import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import Profile from '../models/Profile.js';
import Credentials from '../credentials.js';
import { hashPassword } from '../passwords.js';

const router = express.Router();

// For ES modules __dirname workaround
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const allowedFileTypes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: function (req, file, cb) {
    if (allowedFileTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    cb(new Error('Only PDF, DOC, and DOCX files are allowed.'));
  }
});

// POST /api/profile
router.post(
  '/',
  upload.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'coverLetter', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const { name, email, phone, password } = req.body;
      const resume = req.files?.resume?.[0] || null;
      const coverLetter = req.files?.coverLetter?.[0] || null;

      if (![name, email, phone, password].every(value => typeof value === 'string' && value.trim())) {
        return res.status(400).json({
          success: false,
          error: 'Name, email, phone, and password are required.'
        });
      }

      if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
        return res.status(400).json({
          success: false,
          error: 'Enter a valid email address.'
        });
      }

      if (!/^\d{10}$/.test(phone)) {
        return res.status(400).json({
          success: false,
          error: 'Enter a valid 10-digit phone number.'
        });
      }

      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'Password must be at least 6 characters.'
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existingProfile = await Profile.findOne({
        email: normalizedEmail
      });

      if (existingProfile || await Credentials.findByEmail(normalizedEmail)) {
        return res.status(409).json({
          success: false,
          error: 'A profile with this email already exists.'
        });
      }

      const profileData = {
        name: name.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        resume: resume
          ? {
              fileName: resume.filename,
              originalName: resume.originalname,
              url: `/uploads/${resume.filename}`
            }
          : null,
        coverLetter: coverLetter
          ? {
              fileName: coverLetter.filename,
              originalName: coverLetter.originalname,
              url: `/uploads/${coverLetter.filename}`
            }
          : null
      };

      const passwordHash = await hashPassword(password);
      const profile = await Profile.create(profileData);
      try {
        await Credentials.create({ profileId: String(profile._id), email: normalizedEmail, passwordHash });
      } catch (error) {
        // The databases cannot share a transaction. Undo the new profile if SQL fails.
        await Profile.deleteOne({ _id: profile._id });
        throw error;
      }

      res.status(201).json({
        success: true,
        message: 'Profile created successfully',
        profile
      });
    } catch (error) {
      handleProfileError(error, res);
    }
  }
);

// GET /api/profile (for testing)
router.get('/', async (req, res) => {
  try {
    const profiles = await Profile.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: profiles.length,
      profiles
    });
  } catch (error) {
    handleProfileError(error, res);
  }
});

function handleProfileError(error, res) {
  if (error.code === 11000 || error.code === '23505') {
    return res.status(409).json({
      success: false,
      error: 'A profile with this email already exists.'
    });
  }

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }

  res.status(500).json({
    success: false,
    error: 'Server Error'
  });
}

export default router;
