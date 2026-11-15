import express from 'express';
import mongoose from 'mongoose';
import Profile from '../models/Profile.js';
import Message from '../models/Message.js';
import { requireAuth } from '../auth-token.js';

const router = express.Router();
const demoUser = { id: '1', name: 'Demo User' };
const validUserId = id => id === '1' || /^[a-fA-F0-9]{24}$/.test(id);

router.use(requireAuth);

router.get('/notifications', async (req, res) => {
  try {
    const unread = await Message.aggregate([
      { $match: { recipientId: req.userId, readAt: null } },
      { $sort: { _id: -1 } },
      { $group: { _id: '$senderId', count: { $sum: 1 }, messageId: { $first: '$_id' } } }
    ]);
    const profiles = await Profile.find({ _id: { $in: unread.map(item => item._id).filter(id => id !== '1') } })
      .select('_id name').lean();
    const names = new Map(profiles.map(profile => [String(profile._id), profile.name]));
    res.json({ data: unread.map(item => ({ senderId: item._id, count: item.count,
      messageId: String(item.messageId), senderName: item._id === '1' ? 'Demo User' : names.get(item._id) || 'A user' })) });
  } catch {
    res.status(500).json({ error: 'Unable to load chat notifications.' });
  }
});

router.post('/messages/:userId/read', async (req, res) => {
  const { userId } = req.params;
  const { through } = req.body;
  if (!validUserId(userId) || typeof through !== 'string' || !/^[a-fA-F0-9]{24}$/.test(through)) {
    return res.status(400).json({ error: 'Invalid conversation or message.' });
  }
  try {
    await Message.updateMany({ senderId: userId, recipientId: req.userId, readAt: null,
      _id: { $lte: new mongoose.Types.ObjectId(through) } }, { $set: { readAt: new Date() } });
    req.app.locals.publishChat?.([req.userId, userId], { type: 'read', readerId: req.userId, senderId: userId });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Unable to mark messages as read.' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const profiles = await Profile.find({}).select('_id name').sort({ name: 1 }).lean();
    const users = [demoUser, ...profiles.map(profile => ({ id: String(profile._id), name: profile.name }))];
    res.json({ success: true, data: users.filter(user => user.id !== req.userId) });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load chat contacts.' });
  }
});

router.use('/messages/:userId', async (req, res, next) => {
  const { userId } = req.params;
  if (!validUserId(userId) || userId === req.userId) {
    return res.status(400).json({ success: false, error: 'Choose another valid user to chat with.' });
  }
  try {
    if (userId !== '1' && !await Profile.exists({ _id: userId })) {
      return res.status(404).json({ success: false, error: 'Chat contact no longer exists.' });
    }
    next();
  } catch {
    res.status(500).json({ success: false, error: 'Unable to find chat contact.' });
  }
});

router.get('/messages/:userId', async (req, res) => {
  const before = req.query.before;
  const after = req.query.after;
  if ((before !== undefined && after !== undefined) || [before, after].some(cursor =>
    cursor !== undefined && (typeof cursor !== 'string' || !/^[a-fA-F0-9]{24}$/.test(cursor)))) {
    return res.status(400).json({ success: false, error: 'Invalid message cursor.' });
  }
  try {
    const query = { $or: [
      { senderId: req.userId, recipientId: req.params.userId },
      { senderId: req.params.userId, recipientId: req.userId }
    ] };
    if (before) query._id = { $lt: new mongoose.Types.ObjectId(before) };
    if (after) query._id = { $gt: new mongoose.Types.ObjectId(after) };
    const messages = await Message.find(query).sort({ _id: after ? 1 : -1 }).limit(100).lean();
    res.json({ success: true, data: after ? messages : messages.reverse(), hasMore: messages.length === 100 });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to load messages.' });
  }
});

router.post('/messages/:userId', async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 2000) {
    return res.status(400).json({ success: false, error: 'Enter a message between 1 and 2000 characters.' });
  }
  try {
    const message = await Message.create({ senderId: req.userId, recipientId: req.params.userId, text });
    req.app.locals.publishChat?.([req.userId, req.params.userId], { type: 'message', data: message });
    res.status(201).json({ success: true, data: message });
  } catch {
    res.status(500).json({ success: false, error: 'Unable to send message. Please try again.' });
  }
});

export default router;
