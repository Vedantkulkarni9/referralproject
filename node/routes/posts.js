import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import Post from '../models/Post.js';

const router = express.Router();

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

/* -------------------------------- */
/* Create New Post */
/* POST /api/posts */
/* -------------------------------- */

router.post('/', upload.single('resume'), async (req, res) => {

  try {

    const { text, authorName } = req.body;
    const resume = req.file || null;

    if (!text || text.trim() === '') {

      return res.status(400).json({
        success: false,
        error: 'Post text is required'
      });
    }

    const newPost = await Post.create({
      text: text.trim(),
      authorName: authorName?.trim() || 'Unknown User',
      resume: resume
        ? {
            fileName: resume.filename,
            originalName: resume.originalname,
            url: `/uploads/${resume.filename}`
          }
        : null
    });

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: newPost
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Get All Posts */
/* GET /api/posts */
/* -------------------------------- */
//router receives request
router.get('/', async (req, res) => {
//controller logic executes actuaL API
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 });
//API sends response
    res.status(200).json({
      success: true,
      count: posts.length,
      data: posts
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Add Comment */
/* POST /api/posts/:id/comment */
/* -------------------------------- */

router.post('/:id/comment', async (req, res) => {

  try {

    const { comment } = req.body;

    const post = await Post.findById(req.params.id);

    if (!post) {

      return res.status(404).json({
        success: false,
        error: 'Post not found'
      });
    }

    if (!comment || comment.trim() === '') {

      return res.status(400).json({
        success: false,
        error: 'Comment is required'
      });
    }

    post.comments.push({
      text: comment.trim()
    });

    await post.save();

    res.status(200).json({
      success: true,
      message: 'Comment added successfully',
      data: post
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Like Post */
/* POST /api/posts/:id/like */
/* -------------------------------- */

router.post('/:id/like', async (req, res) => {

  try {

    const post = await Post.findById(req.params.id);

    if (!post) {

      return res.status(404).json({
        success: false,
        error: 'Post not found'
      });
    }

    post.likes += 1;
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post liked',
      data: post
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Unlike Post */
/* POST /api/posts/:id/unlike */
/* -------------------------------- */

router.post('/:id/unlike', async (req, res) => {

  try {

    const post = await Post.findById(req.params.id);

    if (!post) {

      return res.status(404).json({
        success: false,
        error: 'Post not found'
      });
    }

    post.likes = Math.max((post.likes || 0) - 1, 0);
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post unliked',
      data: post
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Update Post */
/* PUT /api/posts/:id */
/* -------------------------------- */

router.put('/:id', async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        error: 'Post not found'
      });
    }

    if (!text || text.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Post text is required'
      });
    }

    post.text = text.trim();
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post updated successfully',
      data: post
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

/* -------------------------------- */
/* Delete Post */
/* DELETE /api/posts/:id */
/* -------------------------------- */

router.delete('/:id', async (req, res) => {
  try {
    const post = await Post.findByIdAndDelete(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        error: 'Post not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully',
      data: post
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
