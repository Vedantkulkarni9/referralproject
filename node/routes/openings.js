import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import Opening from '../models/Opening.js';
import mongoose from 'mongoose';
import OpeningNotificationState from '../models/OpeningNotificationState.js';
import { requireAuth } from '../auth-token.js';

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

// POST /api/openings
router.post('/', requireAuth, upload.single('jobDescription'), async (req, res) => {
  try {
    const { text, authorName } = req.body;
    const jobDescription = req.file || null;

    if (!text || text.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Opening text is required'
      });
    }

    const newOpening = await Opening.create({
      authorId: req.userId,
      text: text.trim(),
      authorName: authorName?.trim() || 'Unknown User',
      jobDescription: jobDescription
        ? {
            fileName: jobDescription.filename,
            originalName: jobDescription.originalname,
            url: `/uploads/${jobDescription.filename}`
          }
        : null
    });

    res.status(201).json({
      success: true,
      message: 'Opening created successfully',
      opening: newOpening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const state = await OpeningNotificationState.findOne({ userId: req.userId }).lean();
    const query = { authorId: { $exists: true, $ne: req.userId } };
    if (state) query._id = { $gt: state.through };
    const [data, count] = await Promise.all([
      Opening.find(query).sort({ _id: -1 }).limit(20).select('_id authorName text').lean(),
      Opening.countDocuments(query)
    ]);
    res.json({ data, count });
  } catch {
    res.status(500).json({ error: 'Unable to load opening notifications.' });
  }
});

router.post('/notifications/read', requireAuth, async (req, res) => {
  const { through } = req.body;
  if (typeof through !== 'string' || !/^[a-fA-F0-9]{24}$/.test(through)) {
    return res.status(400).json({ error: 'Invalid opening.' });
  }
  try {
    await OpeningNotificationState.updateOne({ userId: req.userId },
      { $max: { through: new mongoose.Types.ObjectId(through) } }, { upsert: true });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Unable to mark opening notifications as read.' });
  }
});

// GET /api/openings
router.get('/', async (req, res) => {
  try {
    const openings = await Opening.find().sort({ createdAt: -1 });
    res.status(200).json(openings);
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

// POST /api/openings/:id/comments
router.post('/:id/comments', async (req, res) => {
  try {
    const { comment } = req.body;
    const opening = await Opening.findById(req.params.id);

    if (!opening) {
      return res.status(404).json({
        success: false,
        error: 'Opening not found'
      });
    }

    if (!comment || comment.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Comment is required'
      });
    }

    opening.comments.push({ text: comment.trim() });
    await opening.save();

    res.status(200).json({
      success: true,
      message: 'Comment added successfully',
      data: opening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

// POST /api/openings/:id/like
router.post('/:id/like', async (req, res) => {
  try {
    const opening = await Opening.findById(req.params.id);

    if (!opening) {
      return res.status(404).json({
        success: false,
        error: 'Opening not found'
      });
    }

    opening.likes += 1;
    await opening.save();

    res.status(200).json({
      success: true,
      message: 'Opening liked',
      data: opening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

// POST /api/openings/:id/unlike
router.post('/:id/unlike', async (req, res) => {
  try {
    const opening = await Opening.findById(req.params.id);

    if (!opening) {
      return res.status(404).json({
        success: false,
        error: 'Opening not found'
      });
    }

    opening.likes = Math.max((opening.likes || 0) - 1, 0);
    await opening.save();

    res.status(200).json({
      success: true,
      message: 'Opening unliked',
      data: opening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

// PUT /api/openings/:id
router.put('/:id', async (req, res) => {
  try {
    const { text } = req.body;
    const opening = await Opening.findById(req.params.id);

    if (!opening) {
      return res.status(404).json({
        success: false,
        error: 'Opening not found'
      });
    }

    if (!text || text.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Opening text is required'
      });
    }

    opening.text = text.trim();
    await opening.save();

    res.status(200).json({
      success: true,
      message: 'Opening updated successfully',
      opening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

// DELETE /api/openings/:id
router.delete('/:id', async (req, res) => {
  try {
    const opening = await Opening.findByIdAndDelete(req.params.id);

    if (!opening) {
      return res.status(404).json({
        success: false,
        error: 'Opening not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Opening deleted',
      opening
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError || error.message) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }

  next(error);
});

export default router;
