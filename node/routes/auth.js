import crypto from 'crypto';
import express from 'express';
import Profile from '../models/Profile.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-in-production';

const users = [
  {
    id: 1,
    name: 'Demo User',
    email: 'demo@example.com',
    password: 'password123',
    referralCode: 'DEMO123'
  }
];

function hashPassword(password) {
  return crypto
    .createHash('sha256')
    .update(password)
    .digest('hex');
}

function base64UrlEncode(value) {
  return Buffer.from(JSON.stringify(value))
    .toString('base64url');
}

function createToken(payload) {
  const header = base64UrlEncode({
    alg: 'HS256',
    typ: 'JWT'
  });

  const body = base64UrlEncode({
    ...payload,
    exp: Math.floor(Date.now() / 1000) + 60 * 60
  });

  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');

  return `${header}.${body}.${signature}`;
}

router.post('/login', async (req, res) => {
  try {
    const { email, password, referralCode, rememberMe } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.'
      });
    }

    const demoUser = users.find(
      currentUser => currentUser.email.toLowerCase() === email.toLowerCase()
    );

    if (demoUser) {
      if (demoUser.password !== password) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.'
        });
      }

      if (referralCode && referralCode !== demoUser.referralCode) {
        return res.status(400).json({
          success: false,
          error: 'Invalid referral code.'
        });
      }

      const token = createToken({
        id: demoUser.id,
        email: demoUser.email,
        rememberMe: Boolean(rememberMe)
      });

      return res.status(200).json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          id: demoUser.id,
          name: demoUser.name,
          email: demoUser.email,
          referralCode: demoUser.referralCode
        }
      });
    }

    const profile = await Profile.findOne({
      email: email.trim().toLowerCase()
    });

    const isPasswordValid = profile?.passwordHash
      ? profile.passwordHash === hashPassword(password)
      : profile?.phone === password;

    if (!profile || !isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.'
      });
    }

    if (referralCode) {
      return res.status(400).json({
        success: false,
        error: 'Referral code is not required for profile accounts.'
      });
    }

    const token = createToken({
      id: profile._id.toString(),
      email: profile.email,
      rememberMe: Boolean(rememberMe)
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: profile._id,
        name: profile.name,
        email: profile.email,
        phone: profile.phone
      }
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
});

export default router;
