
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import User from '../models/User.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import { sendResetEmail } from '../utils/email.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ==========================================
// ADMIN / USER LOGIN
// ==========================================
export async function login(req, res) {
  try {
    const email = String(req.body.email || '')
      .toLowerCase()
      .trim();

    const password = String(req.body.password || '');

    // Validate input
    if (!emailPattern.test(email) || !password) {
      return res.status(400).json({
        message: 'Enter a valid email and password.'
      });
    }

    // Check MongoDB for the user
    const user = await User.findOne({ email })
      .select('+passwordHash');

    // Validate account and password
    if (
      !user ||
      !user.isActive ||
      !user.passwordHash ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      return res.status(401).json({
        message: 'Email or password is incorrect.'
      });
    }

    // Check JWT configuration
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is missing in environment variables.');

      return res.status(500).json({
        message: 'Authentication service is not configured.'
      });
    }

    // Generate authentication token
    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '14d'
      }
    );

    // Successful login
    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });

  } catch (err) {
    console.error('Login error:', err);

    return res.status(500).json({
      success: false,
      message: 'Unable to process login.'
    });
  }
}


// ==========================================
// FORGOT PASSWORD
// ==========================================
export async function forgotPassword(req, res) {
  try {
    const email = String(req.body.email || '')
      .toLowerCase()
      .trim();

    if (!emailPattern.test(email)) {
      return res.status(400).json({
        message: 'Enter a valid work email.'
      });
    }

    const user = await User.findOne({
      email,
      isActive: true
    });

    if (user) {
      await PasswordResetToken.deleteMany({
        user: user._id
      });

      const raw = crypto.randomBytes(32).toString('hex');

      const tokenHash = crypto
        .createHash('sha256')
        .update(raw)
        .digest('hex');

      await PasswordResetToken.create({
        user: user._id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const clientUrl = (
        process.env.CLIENT_URL || 'http://localhost:5173'
      ).split(',')[0].trim();

      const link =
        `${clientUrl}/reset-password?token=${raw}`;

      try {
        await sendResetEmail(user.email, link);
      } catch (err) {
        console.error('Reset email failed:', err.message);
      }
    }

    return res.status(200).json({
      message:
        'If an active account matches that email, a password reset link will be sent.'
    });

  } catch (err) {
    console.error('Forgot password error:', err);

    return res.status(500).json({
      message: 'Unable to process password reset request.'
    });
  }
}


// ==========================================
// RESET PASSWORD
// ==========================================
export async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;

    if (
      typeof token !== 'string' ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      return res.status(400).json({
        message:
          'A valid reset token and password of at least 8 characters are required.'
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const record = await PasswordResetToken.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() }
    });

    if (!record) {
      return res.status(400).json({
        message: 'This reset link is invalid or has expired.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await User.findByIdAndUpdate(
      record.user,
      { passwordHash }
    );

    await PasswordResetToken.deleteMany({
      user: record.user
    });

    return res.status(200).json({
      success: true,
      message: 'Your password has been updated. You can now sign in.'
    });

  } catch (err) {
    console.error('Reset password error:', err);

    return res.status(500).json({
      message: 'Unable to reset password.'
    });
  }
}


// ==========================================
// GET LOGGED-IN USER PROFILE
// ==========================================
export async function me(req, res) {
  try {
    const user = await User.findById(req.auth.sub)
      .select('email firstName lastName role');

    if (!user) {
      return res.status(404).json({
        message: 'User not found.'
      });
    }

    return res.status(200).json({
      success: true,
      user
    });

  } catch (err) {
    console.error('Get user profile error:', err);

    return res.status(500).json({
      message: 'Unable to retrieve user profile.'
    });
  }
}
