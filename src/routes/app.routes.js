const { Router } = require('express');
const User = require('../models/user.model');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const appRouter = Router();

//Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

//Authentication middleware
const isAuthenticated = (req, res, next) => {
  if (req.session.userId) {
    return next();
  }

  res.redirect('/login');
};

//! Homepage
appRouter.get('/', (req, res) => {
  res.render('index');
});

//! Login form
appRouter.get('/login', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('login');
});

//! Get forgot password form
appRouter.get('/forgot-password', (req, res) => {
  res.render('forgot-password');
});

//! Forgot password logic
appRouter.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      return res.render('forgot-password', {
        error: 'No account with that email address exists',
        email,
      });
    }

    //Generate reset token
    const resetToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: '1hr',
    });

    //Save token to user
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; //1hr

    //Generate url
    const resetUrl = `http://${req.headers.host}/reset-password/${resetToken}`;
    const mailOptions = {
      to: user.email,
      subject: 'Password Reset',
      html: `
        <h2>Password Reset Request</h2>
        <p>You requested a password reset. Click the link below to reset password
        <a href="${resetUrl}"?>${resetUrl}</a>
        <p>This link will expire in 1hrs</p>
      `,
    };

    await transporter.sendMail(mailOptions);
    res.render('forgot-password', {
      success: 'Password reset email sent. Please check your inbox',
    });
  } catch {
    return res.render('forgot-password', {
      error: 'Error processing request. Please try again',
      email: req.body.email,
    });
  }
});

//! Get reset password form
appRouter.get('/reset-password/:token', (req, res) => {
  res.render('reset-password', {
    token: req.params.token,
  });
});

//! Reset password logic
appRouter.post('/reset-password/:token', async (req, res) => {
  try {
    const { password, confirmPassword } = req.body;
    const token = req.params.token;

    if (password !== confirmPassword) {
      return res.render('reset-password', {
        token: token,
        error: 'Passwords do not match',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findOne({
      _id: decoded.id,
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.render('reset-password', {
        token: token,
        error: 'Invalid or expired token. Please request a new password reset.',
      });
    }

    // Update password
    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.render('reset-password', {
      token: token,
      success:
        'Password has been reset successfully. You can now login with your new password.',
    });
  } catch (error) {
    console.error('Password reset error:', error);
    res.render('reset-password', {
      token: req.params.token,
      error: 'Error resetting password. Please try again.',
    });
  }
});

//! Login Logic
appRouter.get('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    //find the user by email
    const user = await User.findOne({ email });

    if (!user) {
      return res.render('login', {
        error: 'Invalid email or password',
        email,
      });
    }

    //Compare password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.render('login', {
        error: 'Invalid email or password',
        email,
      });
    }

    //Set session
    req.session.userId = user._id;

    //redirect
    res.redirect('/dashboard');
  } catch {
    return res.render('login', {
      error: 'Error during login. Please try again',
      email,
    });
  }
});

//! Logout
appRouter.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.log('Logout error', err);
    }

    res.redirect('/');
  });
});

//! Register form
appRouter.get('/register', (req, res) => {
  res.render('register');
});

//! Register form
appRouter.get('/dashboard', isAuthenticated, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render('dashboard', {
      user,
    });
  } catch (error) {
    console.error('Error loading dashboard:', error);
    res.redirect('/login');
  }
});

//! Register main logic
appRouter.post('/register', async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      return res.render('register', {
        error: 'Password do not match',
        email,
      });
    }

    //Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render('register', {
        error: 'Email already exists',
        email,
      });
    }

    //Hash the user password
    const hashedPassword = await bcrypt.hash(password, 10);

    //Create the new user
    const user = new User({
      email,
      password: hashedPassword,
    });

    await user.save();

    res.render('register', {
      success:
        'Registration successful! You can now use the password reset system',
    });

    //Send email
    const mailOptions = {
      to: user.email,
      subject: 'Welcome to Password Reset System',
      html: `
                <h2>Welcome to Password Reset System</h2>
                <p>Your account has been successfully created</p>
                <h2>If you ever forget your password, you can user our password reset system</h2>
            `,
    };
    await transporter.sendMail(mailOptions);
  } catch {
    res.render('register', {
      error: 'Error during registration. Please try again',
      success: req.body.email,
    });
  }
});

module.exports = appRouter;
