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

const profileSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    resume: {
      type: uploadedFileSchema,
      default: null
    },
    coverLetter: {
      type: uploadedFileSchema,
      default: null
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Profile', profileSchema);
