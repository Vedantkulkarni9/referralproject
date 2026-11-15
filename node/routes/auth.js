import express from 'express';
import Profile from '../models/Profile.js';
import Credentials from '../credentials.js';
import { hashPassword, verifyPassword } from '../passwords.js';
import { createToken } from '../auth-token.js';

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password, referralCode, rememberMe } = req.body;
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }
    const credential = await Credentials.findByEmail(email.trim().toLowerCase());
    if (!credential || !await verifyPassword(password, credential.password_hash)) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    const profile = await Profile.findById(credential.profile_id).select('-passwordHash');
    if (!profile) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    if (referralCode) {
      return res.status(400).json({ success: false, error: 'Referral code is not required for profile accounts.' });
    }
    if (!credential.password_hash.startsWith('scrypt:')) {
      await Credentials.upgradePassword(credential.profile_id, credential.password_hash, await hashPassword(password));
    }
    const token = createToken({ id: String(profile._id), email: credential.email, rememberMe: Boolean(rememberMe) });
    return res.json({
      success: true, message: 'Login successful', token,
      user: { id: profile._id, name: profile.name, email: credential.email, phone: profile.phone }
    });
  } catch (error) {
    console.error('Login failed:', error.message);
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

export default router;
