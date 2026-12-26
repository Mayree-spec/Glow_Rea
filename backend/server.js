const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

const RESET_TOKEN_TTL_MINUTES = Number(process.env.RESET_TOKEN_TTL_MINUTES || 30);
const PRIMARY_FRONTEND_URL = (process.env.FRONTEND_URL || 'https://glow-rea.vercel.app')
  .split(',')[0]
  .trim()
  .replace(/\/+$/, '');

const SUPABASE_BUCKET = process.env.SUPABASE_COVER_BUCKET || 'story-covers';
const supabase =
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    : null;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
];

const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      const isAllowed =
        allowedOrigins.includes(normalized) ||
        (allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized));

      if (isAllowed) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.EMAIL_FROM || 'Elixir <onboarding@resend.dev>';

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV] Password reset link for ${to}: ${resetUrl}`);
      return;
    }
    throw new Error('RESEND_API_KEY is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject: 'Reset your Elixir (GLOW_REA) password',
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2>Password Reset Request</h2>
          <p>Hi ${name || 'there'},</p>
          <p>We received a request to reset your Elixir password. Click the button below to choose a new password:</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background: #7c3aed; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p>This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Resend API error (${response.status}): ${errText}`);
  }
}

// Helper: check if a user currently has an active, unexpired subscription
async function hasActiveSubscription(userId) {
  if (!userId) return false;
  const sub = await prisma.subscription.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      currentPeriodEnd: { gt: new Date() }
    },
    orderBy: { currentPeriodEnd: 'desc' }
  });
  return Boolean(sub);
}

// Helper: optional auth decoder for public chapter/story routes (does not reject guests)
function attachOptionalUser(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (!err && decoded) {
      req.user = decoded;
    }
    next();
  });
}

// Helper: verify Paystack webhook signature on raw buffer
function verifyPaystackWebhook(req) {
  const rawBody = req.body;
  if (!Buffer.isBuffer(rawBody)) return false;

  const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  const v2Header = req.headers['paystack-signature'];
  if (typeof v2Header === 'string' && signingSecret) {
    let timestamp = null;
    const sigs = [];
    for (const part of v2Header.split(',')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key === 't') timestamp = Number(val);
      if (key === 'v1') {
        const colonIdx = val.indexOf(':');
        sigs.push(colonIdx === -1 ? val : val.slice(colonIdx + 1));
      }
    }
    if (!timestamp || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
      return false;
    }
    const signedPayload = Buffer.concat([
      Buffer.from(`${timestamp}.`, 'utf8'),
      rawBody
    ]);
    const expected = crypto
      .createHmac('sha512', signingSecret)
      .update(signedPayload)
      .digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    return sigs.some((sig) => {
      const sigBuf = Buffer.from(sig, 'utf8');
      return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
    });
  }

  const legacySig = req.headers['x-paystack-signature'];
  if (typeof legacySig === 'string' && secretKey) {
    const expected = crypto
      .createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(legacySig, 'utf8');
    return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
  }

  return false;
}

// Paystack Webhook Route (MUST come before app.use(express.json()))
app.post(
  '/api/webhooks/paystack',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    try {
      if (!verifyPaystackWebhook(req)) {
        return res.status(401).json({ error: 'Invalid Paystack signature' });
      }

      const event = JSON.parse(req.body.toString('utf8'));
      const data = event?.data || {};

      if (event.event === 'charge.success') {
        const reference = data.reference;
        const userId = data.metadata?.userId;
        const planId = data.metadata?.planId;
        const amount = Number(data.amount || 0);

        if (reference && userId) {
          const existingPayment = await prisma.payment.findUnique({
            where: { reference }
          });

          const plan = planId
            ? await prisma.plan.findUnique({ where: { id: planId } })
            : null;

          if (plan && amount < plan.amountKobo) {
            console.warn(`Webhook amount mismatch for ${reference}: got ${amount}, expected ${plan.amountKobo}`);
            await prisma.payment.upsert({
              where: { reference },
              update: { status: 'failed_amount_mismatch', amount },
              create: {
                userId,
                reference,
                amount,
                currency: data.currency || 'NGN',
                status: 'failed_amount_mismatch'
              }
            });
            return res.sendStatus(200);
          }

          await prisma.payment.upsert({
            where: { reference },
            update: { status: 'success', amount },
            create: {
              userId,
              reference,
              amount,
              currency: data.currency || 'NGN',
              status: 'success'
            }
          });

          const alreadyProcessed = existingPayment?.status === 'success';

          if (planId && !alreadyProcessed) {
            const daysToAdd = plan?.interval === 'yearly' ? 365 : 30;
            const currentPeriodEnd = new Date(
              Date.now() + daysToAdd * 24 * 60 * 60 * 1000
            );

            await prisma.subscription.upsert({
              where: { paystackReference: reference },
              update: {
                status: 'ACTIVE',
                subscriptionCode: data.subscription_code || null,
                currentPeriodEnd
              },
              create: {
                userId,
                planId,
                status: 'ACTIVE',
                paystackReference: reference,
                subscriptionCode: data.subscription_code || null,
                currentPeriodEnd
              }
            });
          }
        }
      }

      if (event.event === 'invoice.payment_failed') {
        const subCode = data.subscription?.subscription_code || data.subscription_code;
        if (subCode) {
          await prisma.subscription.updateMany({
            where: { subscriptionCode: subCode },
            data: { status: 'PAST_DUE' }
          });
        }
      }

      if (
        event.event === 'subscription.disable' ||
        event.event === 'subscription.not_renew'
      ) {
        const subCode = data.subscription_code;
        if (subCode) {
          await prisma.subscription.updateMany({
            where: { subscriptionCode: subCode },
            data: { status: 'CANCELLED' }
          });
        }
      }

      return res.sendStatus(200);
    } catch (err) {
      console.error('Webhook error:', err);
      return res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

app.use(express.json());

// Configure in-memory storage for cover uploads (persisted in Supabase Storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    return cb(new Error('Only image files are allowed'));
  }
});

// Keep Upload static fallback for any legacy local files during transition
app.use('/Upload', express.static(path.join(__dirname, 'Upload')));

// Auth Middleware to protect routes
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// Base & Health Routes
app.get('/', (req, res) => {
  res.send('GLOW_REA API Server Running');
});

// Keep-alive health check (touches PostgreSQL via Prisma to help prevent inactivity pause)
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    console.error('Health check DB error:', err);
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

// Authentication Routes
app.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!name || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: 'READER'
      }
    });

    const token = jwt.sign(
      { id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to register user', details: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to log in', details: err.message });
  }
});

// Request a password reset email (always returns 200 to avoid account enumeration)
app.post('/auth/forgot-password', async (req, res) => {
  const genericMessage = 'If an account with that email exists, a password reset link has been sent.';
  try {
    const normalizedEmail = (req.body?.email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: expiresAt
      }
    });

    const resetUrl = `${PRIMARY_FRONTEND_URL}/reset-password?token=${rawToken}`;
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl
    });

    return res.json({ message: genericMessage });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

// Complete password reset using single-use token
app.post('/auth/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'Reset token is required' });
    }
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const tokenHash = hashResetToken(token.trim());
    const user = await prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null
      }
    });

    return res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Subscription & Plan Routes

// Get active subscription plans
app.get('/api/plans', async (req, res) => {
  try {
    const plans = await prisma.plan.findMany({
      where: { active: true },
      orderBy: { amountKobo: 'asc' }
    });
    res.json(plans);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

// Create a subscription plan (Author / Admin only)
app.post('/api/plans', authenticateToken, async (req, res) => {
  try {
    if (!['AUTHOR', 'ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only author or admin can create plans' });
    }

    const { name, amountKobo, interval, paystackCode } = req.body;
    if (!name || !amountKobo) {
      return res.status(400).json({ error: 'Plan name and amountKobo are required' });
    }

    const plan = await prisma.plan.create({
      data: {
        name: name.trim(),
        amountKobo: Number(amountKobo),
        interval: interval || 'monthly',
        paystackCode: paystackCode || null
      }
    });

    res.status(201).json(plan);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create plan' });
  }
});

// Get current user's active subscription status
app.get('/api/me/subscription', authenticateToken, async (req, res) => {
  try {
    const sub = await prisma.subscription.findFirst({
      where: {
        userId: req.user.id,
        status: 'ACTIVE',
        currentPeriodEnd: { gt: new Date() }
      },
      include: { plan: true },
      orderBy: { currentPeriodEnd: 'desc' }
    });

    res.json({ hasAccess: Boolean(sub), subscription: sub || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to check subscription status' });
  }
});

// Initialize Paystack checkout for a plan
app.post('/api/subscriptions/initialize', authenticateToken, async (req, res) => {
  try {
    const { planId, callbackUrl } = req.body;
    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.active) {
      return res.status(404).json({ error: 'Subscription plan not found' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const reference = `glowrea_${user.id}_${Date.now()}`;
    const payload = {
      email: user.email,
      amount: plan.amountKobo,
      reference,
      callback_url: callbackUrl || process.env.PAYSTACK_CALLBACK_URL,
      metadata: {
        userId: user.id,
        planId: plan.id
      }
    };
    if (plan.paystackCode) {
      payload.plan = plan.paystackCode;
    }

    await prisma.payment.create({
      data: {
        userId: user.id,
        reference,
        amount: plan.amountKobo,
        currency: 'NGN',
        status: 'pending'
      }
    });

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok || !data.status) {
      await prisma.payment.update({
        where: { reference },
        data: { status: 'failed_init' }
      });
      return res.status(400).json({ error: data.message || 'Paystack initialization failed' });
    }

    res.json({
      authorization_url: data.data.authorization_url,
      access_code: data.data.access_code,
      reference: data.data.reference
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to initialize subscription payment' });
  }
});

// List active subscribers (Author / Admin only)
app.get('/api/admin/subscribers', authenticateToken, async (req, res) => {
  try {
    if (!['AUTHOR', 'ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const subscriptions = await prisma.subscription.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: { select: { name: true, amountKobo: true, interval: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(subscriptions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load subscribers' });
  }
});

// Story Routes

// Get all published stories (For readers)
app.get('/api/stories', async (req, res) => {
  try {
    const stories = await prisma.story.findMany({
      where: { published: true },
      include: {
        author: { select: { name: true } },
        _count: { select: { chapters: { where: { published: true } } } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(stories);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stories' });
  }
});

// Get user's own stories (For author dashboard)
app.get('/api/my-stories', authenticateToken, async (req, res) => {
  try {
    const stories = await prisma.story.findMany({
      where: { authorId: req.user.id },
      include: { _count: { select: { chapters: true } } },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(stories);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user stories' });
  }
});

// Create new story
app.post('/api/stories', authenticateToken, async (req, res) => {
  try {
    const { title, description, genre, coverUrl, published, isPremium } = req.body;
    const story = await prisma.story.create({
      data: {
        title,
        description,
        genre,
        coverUrl,
        published: published !== undefined ? published : true,
        isPremium: isPremium === true || isPremium === 'true',
        authorId: req.user.id
      }
    });
    res.json(story);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create story', details: err.message });
  }
});

// Chapter Routes

// Get chapters for a story (enforces published-only for non-authors and locks premium content)
app.get('/api/stories/:storyId/chapters', attachOptionalUser, async (req, res) => {
  try {
    const publishedOnly = req.query.publishedOnly === 'true';
    const story = await prisma.story.findUnique({ where: { id: req.params.storyId } });
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }

    const isAuthorOrAdmin =
      req.user && (req.user.id === story.authorId || req.user.role === 'ADMIN');
    const canReadPremium =
      isAuthorOrAdmin || (req.user && (await hasActiveSubscription(req.user.id)));

    const chapters = await prisma.chapter.findMany({
      where: {
        storyId: req.params.storyId,
        ...((!isAuthorOrAdmin || publishedOnly) && { published: true })
      },
      orderBy: { order: 'asc' }
    });

    const sanitizedChapters = chapters.map((ch) => {
      const requiresSubscription = Boolean(story.isPremium || ch.isPremium);
      if (requiresSubscription && !canReadPremium) {
        return {
          ...ch,
          locked: true,
          content: ch.content.slice(0, 250)
        };
      }
      return {
        ...ch,
        locked: false
      };
    });

    res.json(sanitizedChapters);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch chapters' });
  }
});

// Add chapter to a story (defaults to Draft unless published: true is passed)
app.post('/api/stories/:storyId/chapters', authenticateToken, async (req, res) => {
  try {
    const { title, content, order, published, isPremium } = req.body;
    const { storyId } = req.params;

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    const isAllowed =
      story && (story.authorId === req.user.id || req.user.role === 'ADMIN');
    if (!isAllowed) {
      return res.status(403).json({ error: 'Unauthorized to edit this story' });
    }

    const chapter = await prisma.chapter.create({
      data: {
        title,
        content,
        order: order || 1,
        published: published === true || published === 'true',
        isPremium: isPremium === true || isPremium === 'true',
        storyId
      }
    });
    res.json(chapter);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create chapter' });
  }
});

// Update an existing chapter (title, content, published status, and/or isPremium)
app.put('/api/chapters/:chapterId', authenticateToken, async (req, res) => {
  try {
    const { title, content, published, isPremium } = req.body;
    const { chapterId } = req.params;

    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { story: true }
    });

    const isAllowed =
      chapter &&
      (chapter.story.authorId === req.user.id || req.user.role === 'ADMIN');
    if (!isAllowed) {
      return res.status(403).json({ error: 'Unauthorized to edit this chapter' });
    }

    const updatedChapter = await prisma.chapter.update({
      where: { id: chapterId },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(published !== undefined && { published: published === true || published === 'true' }),
        ...(isPremium !== undefined && { isPremium: isPremium === true || isPremium === 'true' })
      }
    });

    res.json(updatedChapter);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update chapter' });
  }
});

// Update story details including optional cover image upload to Supabase Storage
app.patch('/api/stories/:storyId', authenticateToken, upload.single('coverImage'), async (req, res) => {
  try {
    const { title, description, genre, published, isPremium } = req.body;
    const { storyId } = req.params;

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    const isAllowed =
      story && (story.authorId === req.user.id || req.user.role === 'ADMIN');
    if (!isAllowed) {
      return res.status(403).json({ error: 'Unauthorized to update this story' });
    }

    let coverUrl = story.coverUrl;
    if (req.file) {
      if (!supabase) {
        return res.status(500).json({ error: 'Supabase Storage is not configured' });
      }

      const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
      const filePath = `stories/${storyId}/${Date.now()}-${crypto.randomUUID()}${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(SUPABASE_BUCKET)
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (uploadError) {
        console.error('Supabase upload error:', uploadError);
        return res.status(500).json({ error: 'Failed to upload cover image' });
      }

      const { data: publicData } = supabase.storage
        .from(SUPABASE_BUCKET)
        .getPublicUrl(filePath);

      coverUrl = publicData.publicUrl;
    }

    const updatedStory = await prisma.story.update({
      where: { id: storyId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(genre !== undefined && { genre }),
        ...(coverUrl !== undefined && { coverUrl }),
        ...(published !== undefined && { published: published === 'true' || published === true }),
        ...(isPremium !== undefined && { isPremium: isPremium === 'true' || isPremium === true })
      }
    });

    res.json(updatedStory);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update story details' });
  }
});

// Delete a chapter
app.delete('/api/chapters/:chapterId', authenticateToken, async (req, res) => {
  try {
    const { chapterId } = req.params;

    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { story: true }
    });

    const isAllowed =
      chapter &&
      (chapter.story.authorId === req.user.id || req.user.role === 'ADMIN');
    if (!isAllowed) {
      return res.status(403).json({ error: 'Unauthorized to delete this chapter' });
    }

    await prisma.chapter.delete({
      where: { id: chapterId }
    });

    res.json({ message: 'Chapter deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete chapter' });
  }
});

// Delete a story (Cascade automatically deletes its chapters)
app.delete('/api/stories/:storyId', authenticateToken, async (req, res) => {
  try {
    const { storyId } = req.params;

    const story = await prisma.story.findUnique({
      where: { id: storyId }
    });

    const isAllowed =
      story && (story.authorId === req.user.id || req.user.role === 'ADMIN');
    if (!isAllowed) {
      return res.status(403).json({ error: 'Unauthorized to delete this story' });
    }

    await prisma.story.delete({
      where: { id: storyId }
    });

    res.json({ message: 'Story deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete story' });
  }
});

// Comment Routes

// Get all comments for a chapter
app.get('/api/chapters/:chapterId/comments', async (req, res) => {
  try {
    const comments = await prisma.comment.findMany({
      where: { chapterId: req.params.chapterId },
      include: {
        user: { select: { id: true, name: true, role: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// Post a new comment on a chapter
app.post('/api/chapters/:chapterId/comments', authenticateToken, async (req, res) => {
  try {
    const { content } = req.body;
    const { chapterId } = req.params;

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment content cannot be empty' });
    }

    const chapter = await prisma.chapter.findUnique({ where: { id: chapterId } });
    if (!chapter) {
      return res.status(404).json({ error: 'Chapter not found' });
    }

    const comment = await prisma.comment.create({
      data: {
        content: content.trim(),
        chapterId,
        userId: req.user.id
      },
      include: {
        user: { select: { id: true, name: true, role: true } }
      }
    });

    res.status(201).json(comment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to post comment' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));