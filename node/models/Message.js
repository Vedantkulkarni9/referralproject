import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  senderId: { type: String, required: true },
  recipientId: { type: String, required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  readAt: { type: Date, default: null }
}, { timestamps: true });

messageSchema.index({ senderId: 1, recipientId: 1, _id: -1 });
messageSchema.index({ recipientId: 1, readAt: 1, senderId: 1 });

export default mongoose.model('Message', messageSchema);
