import mongoose from 'mongoose';

const uploadedFileSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    }
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

const postSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true
    },
    authorName: {
      type: String,
      default: 'Unknown User',
      trim: true
    },
    resume: {
      type: uploadedFileSchema,
      default: null
    },
    likes: {
      type: Number,
      default: 0
    },
    comments: {
      type: [commentSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Post', postSchema);
