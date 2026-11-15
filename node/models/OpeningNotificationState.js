import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  through: { type: mongoose.Schema.Types.ObjectId, required: true }
});

export default mongoose.model('OpeningNotificationState', schema);
