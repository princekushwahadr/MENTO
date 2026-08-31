import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db.js';
import { AuthService } from './server/auth.js';
import { GeminiService } from './server/gemini.js';
import { AUTHOR_EMAIL, ensureSeedData } from './server/seed.js';

interface AuthenticatedRequest extends Request {
  userId?: string;
  userEmail?: string;
  sessionId?: string;
  isAuthor?: boolean;
}

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

export function isAuthorEmail(email?: string): boolean {
  return Boolean(email && email.trim().toLowerCase() === AUTHOR_EMAIL.toLowerCase());
}

// Middleware: Authentication Guard
function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Authentication token is missing' });
  }

  const token = authHeader.split(' ')[1];
  const payload = AuthService.verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized: Session expired or invalid token' });
  }

  const rawData = db.getRaw();
  const user = rawData.users[payload.userId];
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: User account does not exist' });
  }

  req.userId = payload.userId;
  req.userEmail = payload.email;
  req.sessionId = payload.sessionId;
  req.isAuthor = isAuthorEmail(payload.email);
  next();
}

// Middleware: Author-Only Guard (Strict Access Control)
function requireAuthor(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.userEmail || !isAuthorEmail(req.userEmail)) {
    return res.status(403).json({
      error: 'Access Denied: Only the author (tonnystark943@gmail.com) has permission to access system login records and modify user data.',
    });
  }
  next();
}

// -------------------------------------------------------------
// AUTHENTICATION & 2FA API ROUTES
// -------------------------------------------------------------

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const rawData = db.getRaw();

    const existingUser = Object.values(rawData.users).find((u: any) => u.email === normalizedEmail);
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email address already exists' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await AuthService.hashPassword(password);

    const now = new Date().toISOString();
    const userProfile = {
      id: userId,
      email: normalizedEmail,
      name: name.trim(),
      emailVerified: false,
      twoFactorEnabled: false,
      onboardingCompleted: false,
      targetDailyMinutes: 120,
      preferredSessionLength: 45,
      confidenceLevel: 3,
      strongSubjects: [],
      weakSubjects: [],
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      studyStreak: 1,
      lastStudiedDate: now.split('T')[0],
      createdAt: now,
      updatedAt: now,
    };

    rawData.users[userId] = userProfile;
    rawData.credentials[userId] = { passwordHash, email: normalizedEmail };

    const sessionId = crypto.randomUUID();
    const token = AuthService.generateToken({ userId, email: normalizedEmail, sessionId });

    // Track active session
    rawData.securitySessions[sessionId] = {
      id: sessionId,
      userId,
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      deviceName: req.headers['user-agent'] ? 'Browser Device' : 'Web Client',
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Unknown',
      lastActive: now,
      createdAt: now,
    };

    AuthService.logSecurityEvent(userId, 'account_created', req.ip || '', req.headers['user-agent'] || '', 'success');
    await db.save();

    res.status(201).json({
      token,
      user: userProfile,
      message: 'Account created successfully',
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error during registration' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password, totpCode, recoveryCode } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const rateLimit = AuthService.checkRateLimit(normalizedEmail);
    if (!rateLimit.allowed) {
      return res.status(429).json({
        error: `Too many failed attempts. Account locked for security. Please try again in ${rateLimit.remainingSeconds} seconds.`,
      });
    }

    const rawData = db.getRaw();
    const user = Object.values(rawData.users).find((u: any) => u.email === normalizedEmail) as any;
    if (!user) {
      AuthService.recordFailedAttempt(normalizedEmail);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const creds = rawData.credentials[user.id];
    if (!creds) {
      AuthService.recordFailedAttempt(normalizedEmail);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const passwordMatch = await AuthService.comparePassword(password, creds.passwordHash);
    if (!passwordMatch) {
      const attempt = AuthService.recordFailedAttempt(normalizedEmail);
      AuthService.logSecurityEvent(user.id, 'login', req.ip || '', req.headers['user-agent'] || '', 'failure', 'Wrong password');
      if (attempt.locked) {
        return res.status(429).json({ error: 'Account temporarily locked due to 5 failed login attempts. Please wait 15 minutes.' });
      }
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Two-Factor Authentication Check
    if (user.twoFactorEnabled) {
      const totpRecord = rawData.totpSecrets[user.id];
      if (!totpRecord || !totpRecord.verified) {
        // Fallback safety
      } else {
        if (!totpCode && !recoveryCode) {
          return res.status(200).json({
            requires2FA: true,
            userId: user.id,
            email: user.email,
            message: 'Two-Factor Authentication is enabled. Please enter your 6-digit TOTP code or a recovery code.',
          });
        }

        let twoFactorPassed = false;

        if (totpCode) {
          twoFactorPassed = AuthService.verifyTotp(totpCode, totpRecord.secret);
          if (!twoFactorPassed) {
            AuthService.recordFailedAttempt(normalizedEmail);
            AuthService.logSecurityEvent(user.id, 'login', req.ip || '', req.headers['user-agent'] || '', 'failure', 'Invalid TOTP code');
            return res.status(401).json({ error: 'Invalid 6-digit authenticator code. Please check your authenticator app.' });
          }
        } else if (recoveryCode) {
          twoFactorPassed = AuthService.verifyAndConsumeRecoveryCode(user.id, recoveryCode);
          if (!twoFactorPassed) {
            AuthService.recordFailedAttempt(normalizedEmail);
            AuthService.logSecurityEvent(user.id, 'recovery_code_used', req.ip || '', req.headers['user-agent'] || '', 'failure', 'Invalid recovery code');
            return res.status(401).json({ error: 'Invalid or already used recovery code.' });
          }
          AuthService.logSecurityEvent(user.id, 'recovery_code_used', req.ip || '', req.headers['user-agent'] || '', 'success');
        }
      }
    }

    AuthService.clearRateLimit(normalizedEmail);

    const sessionId = crypto.randomUUID();
    const token = AuthService.generateToken({ userId: user.id, email: user.email, sessionId });
    const now = new Date().toISOString();

    rawData.securitySessions[sessionId] = {
      id: sessionId,
      userId: user.id,
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      deviceName: req.headers['user-agent'] ? 'Browser Device' : 'Web Client',
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Unknown',
      lastActive: now,
      createdAt: now,
    };

    // Update study streak if new day
    const today = now.split('T')[0];
    if (user.lastStudiedDate !== today) {
      user.studyStreak = (user.studyStreak || 0) + 1;
      user.lastStudiedDate = today;
    }

    AuthService.logSecurityEvent(user.id, 'login', req.ip || '', req.headers['user-agent'] || '', 'success');
    await db.save();

    res.json({
      token,
      user,
      message: 'Logged in successfully',
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

// Current Authenticated User Profile
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const user = rawData.users[req.userId!];
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ user });
});

// Logout
app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  if (req.sessionId && rawData.securitySessions[req.sessionId]) {
    delete rawData.securitySessions[req.sessionId];
    await db.save();
  }
  res.json({ message: 'Logged out successfully' });
});

// Verify Email Simulation / Endpoint
app.post('/api/auth/verify-email', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const user = rawData.users[req.userId!];
  if (user) {
    user.emailVerified = true;
    user.updatedAt = new Date().toISOString();
    await db.save();
  }
  res.json({ success: true, message: 'Email address verified successfully' });
});

// Password Reset Request
app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const rawData = db.getRaw();
  const user = Object.values(rawData.users).find((u: any) => u.email === email.trim().toLowerCase()) as any;
  if (!user) {
    // Return friendly generic message to prevent email enumeration
    return res.json({ message: 'If an account exists with this email, password reset instructions have been sent.' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  rawData.passwordResetTokens[token] = {
    email: user.email,
    token,
    expiresAt: Date.now() + 60 * 60 * 1000, // 1 hour
  };
  await db.save();

  res.json({
    message: 'Password reset token generated. In a production environment, this is emailed.',
    resetToken: token,
  });
});

// Password Reset Confirm
app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'Valid token and new password (min 8 characters) are required' });
  }
  const rawData = db.getRaw();
  const record = rawData.passwordResetTokens[token];
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'Reset token is invalid or has expired' });
  }

  const user = Object.values(rawData.users).find((u: any) => u.email === record.email) as any;
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const passwordHash = await AuthService.hashPassword(newPassword);
  rawData.credentials[user.id] = { passwordHash, email: user.email };
  delete rawData.passwordResetTokens[token];

  AuthService.logSecurityEvent(user.id, 'password_change', req.ip || '', req.headers['user-agent'] || '', 'success', 'Password reset via token');
  await db.save();

  res.json({ message: 'Password updated successfully. You may now log in.' });
});

// Change Password (Authenticated)
app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'Current password and new password (min 8 chars) are required' });
  }

  const rawData = db.getRaw();
  const creds = rawData.credentials[req.userId!];
  if (!creds) return res.status(404).json({ error: 'User credentials not found' });

  const isMatch = await AuthService.comparePassword(currentPassword, creds.passwordHash);
  if (!isMatch) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }

  creds.passwordHash = await AuthService.hashPassword(newPassword);
  AuthService.logSecurityEvent(req.userId!, 'password_change', req.ip || '', req.headers['user-agent'] || '', 'success');
  await db.save();

  res.json({ message: 'Password changed successfully' });
});

// 2FA: Initiate Setup (Generate Secret & QR Code)
app.post('/api/auth/2fa/setup', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const user = rawData.users[req.userId!];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { secret, otpauthUrl } = AuthService.generateTotpSecret(user.email);
    const qrCodeDataUrl = await AuthService.generateQrCodeDataUrl(otpauthUrl);

    // Save temporary unverified secret
    rawData.totpSecrets[user.id] = {
      secret,
      verified: false,
      tempSecret: secret,
    };
    await db.save();

    res.json({
      secret,
      qrCodeDataUrl,
      otpauthUrl,
      message: 'Scan the QR code with Google Authenticator, Authy, or Microsoft Authenticator, then submit the 6-digit code to enable 2FA.',
    });
  } catch (error) {
    console.error('2FA setup error:', error);
    res.status(500).json({ error: 'Failed to generate 2FA setup QR code' });
  }
});

// 2FA: Verify & Enable
app.post('/api/auth/2fa/verify-enable', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Verification code is required' });

    const rawData = db.getRaw();
    const totpRecord = rawData.totpSecrets[req.userId!];
    if (!totpRecord || !totpRecord.tempSecret) {
      return res.status(400).json({ error: '2FA setup was not initiated. Please click Enable 2FA again.' });
    }

    const isValid = AuthService.verifyTotp(code, totpRecord.tempSecret);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid 6-digit verification code. Please make sure the code from your authenticator app is up-to-date.' });
    }

    // Activate 2FA
    totpRecord.secret = totpRecord.tempSecret;
    totpRecord.verified = true;
    delete totpRecord.tempSecret;

    const user = rawData.users[req.userId!];
    user.twoFactorEnabled = true;
    user.updatedAt = new Date().toISOString();

    // Generate 10 single-use recovery codes
    const { plainCodes, hashedCodes } = AuthService.generateRecoveryCodes();
    rawData.recoveryCodes[user.id] = hashedCodes;

    AuthService.logSecurityEvent(req.userId!, '2fa_enable', req.ip || '', req.headers['user-agent'] || '', 'success');
    await db.save();

    res.json({
      success: true,
      recoveryCodes: plainCodes,
      message: 'Two-Factor Authentication enabled successfully! Store your recovery codes in a safe place.',
    });
  } catch (error) {
    console.error('2FA enable verification error:', error);
    res.status(500).json({ error: 'Failed to verify and activate 2FA' });
  }
});

// 2FA: Disable
app.post('/api/auth/2fa/disable', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { currentPassword } = req.body;
  if (!currentPassword) {
    return res.status(400).json({ error: 'Current password is required to disable 2FA' });
  }

  const rawData = db.getRaw();
  const creds = rawData.credentials[req.userId!];
  const isMatch = await AuthService.comparePassword(currentPassword, creds?.passwordHash || '');
  if (!isMatch) {
    return res.status(400).json({ error: 'Incorrect password. 2FA not disabled.' });
  }

  const user = rawData.users[req.userId!];
  user.twoFactorEnabled = false;
  delete rawData.totpSecrets[req.userId!];
  delete rawData.recoveryCodes[req.userId!];

  AuthService.logSecurityEvent(req.userId!, '2fa_disable', req.ip || '', req.headers['user-agent'] || '', 'success');
  await db.save();

  res.json({ success: true, message: 'Two-Factor Authentication disabled successfully' });
});

// 2FA: Regenerate Recovery Codes
app.post('/api/auth/2fa/regenerate-recovery', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { currentPassword } = req.body;
  if (!currentPassword) {
    return res.status(400).json({ error: 'Current password is required to regenerate recovery codes' });
  }

  const rawData = db.getRaw();
  const creds = rawData.credentials[req.userId!];
  const isMatch = await AuthService.comparePassword(currentPassword, creds?.passwordHash || '');
  if (!isMatch) {
    return res.status(400).json({ error: 'Incorrect password' });
  }

  const { plainCodes, hashedCodes } = AuthService.generateRecoveryCodes();
  rawData.recoveryCodes[req.userId!] = hashedCodes;

  AuthService.logSecurityEvent(req.userId!, 'recovery_code_used', req.ip || '', req.headers['user-agent'] || '', 'success', 'Regenerated recovery codes');
  await db.save();

  res.json({
    recoveryCodes: plainCodes,
    message: 'New recovery codes generated. Any previous recovery codes are now invalidated.',
  });
});

// Active Sessions
app.get('/api/auth/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const sessions = Object.values(rawData.securitySessions)
    .filter((s: any) => s.userId === req.userId)
    .map((s: any) => ({
      ...s,
      isCurrent: s.id === req.sessionId,
    }));
  res.json({ sessions });
});

// Logout all other sessions
app.post('/api/auth/sessions/logout-all', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  for (const sId of Object.keys(rawData.securitySessions)) {
    if (rawData.securitySessions[sId].userId === req.userId && sId !== req.sessionId) {
      delete rawData.securitySessions[sId];
    }
  }
  AuthService.logSecurityEvent(req.userId!, 'logout_all', req.ip || '', req.headers['user-agent'] || '', 'success');
  await db.save();
  res.json({ message: 'All other active sessions have been signed out' });
});

// Security Events Log
app.get('/api/auth/security-events', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const events = rawData.securityEvents.filter((e: any) => e.userId === req.userId);
  res.json({ events });
});

// -------------------------------------------------------------
// ONBOARDING & PROFILE API ROUTES
// -------------------------------------------------------------

app.post('/api/user/onboarding', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      academicLevel,
      subjects = [],
      examName,
      examDate,
      syllabusChapters = [],
      preparationPercentage = 25,
      strongSubjects = [],
      weakSubjects = [],
      targetDailyMinutes = 120,
      preferredStudyHours = '08:00 - 11:00',
      preferredSessionLength = 45,
      confidenceLevel = 3,
    } = req.body;

    const rawData = db.getRaw();
    const user = rawData.users[req.userId!];
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.academicLevel = academicLevel;
    user.examName = examName;
    user.examDate = examDate;
    user.targetDailyMinutes = Number(targetDailyMinutes) || 120;
    user.preferredStudyHours = preferredStudyHours;
    user.preferredSessionLength = Number(preferredSessionLength) || 45;
    user.confidenceLevel = Number(confidenceLevel) || 3;
    user.strongSubjects = strongSubjects;
    user.weakSubjects = weakSubjects;
    user.onboardingCompleted = true;
    user.updatedAt = new Date().toISOString();

    // Create Initial Exam Record
    let examId = crypto.randomUUID();
    if (examName && examDate) {
      rawData.exams[examId] = {
        id: examId,
        userId: req.userId,
        name: examName,
        date: examDate,
        syllabusPercentage: Number(preparationPercentage) || 20,
        totalTopics: Math.max(10, syllabusChapters.length * 3),
        masteredTopics: Math.round(((Number(preparationPercentage) || 20) / 100) * Math.max(10, syllabusChapters.length * 3)),
        createdAt: new Date().toISOString(),
      };
    }

    // Create Subjects and Default Topics
    const subjectColors = ['#6366f1', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4'];
    const createdSubjectNames = subjects.length > 0 ? subjects : ['Physics', 'Chemistry', 'Mathematics'];

    createdSubjectNames.forEach((subjName: string, idx: number) => {
      const subjectId = crypto.randomUUID();
      const isWeak = weakSubjects.includes(subjName);
      const isStrong = strongSubjects.includes(subjName);

      rawData.subjects[subjectId] = {
        id: subjectId,
        userId: req.userId,
        examId,
        name: subjName,
        color: subjectColors[idx % subjectColors.length],
        targetHours: 30,
        completedHours: isStrong ? 12 : isWeak ? 4 : 8,
        confidence: isStrong ? 5 : isWeak ? 2 : 3,
      };

      // Seed initial representative topics for this subject
      const defaultTopicList = syllabusChapters.length > 0
        ? syllabusChapters
        : subjName === 'Physics'
        ? ['Current Electricity', 'Electromagnetic Induction', 'Ray Optics', 'Semiconductors', 'Dual Nature']
        : subjName === 'Chemistry'
        ? ['Chemical Kinetics', 'Electrochemistry', 'Coordination Compounds', 'Organic Reactions']
        : ['Calculus & Derivatives', 'Vectors & 3D Geometry', 'Probability', 'Matrices'];

      defaultTopicList.forEach((topicName: string) => {
        const topicId = crypto.randomUUID();
        const isTopicWeak = isWeak || topicName.includes('Optics') || topicName.includes('EMI') || topicName.includes('Organic');
        const isTopicStrong = isStrong || topicName.includes('Semiconductor') || topicName.includes('Matrices');

        rawData.topics[topicId] = {
          id: topicId,
          userId: req.userId,
          subjectId,
          subjectName: subjName,
          examId,
          name: topicName,
          confidence: isTopicStrong ? 5 : isTopicWeak ? 2 : 3,
          status: isTopicStrong ? 'mastered' : isTopicWeak ? 'weak' : 'in_progress',
          priority: isTopicWeak ? 'high' : 'medium',
          timesRevised: isTopicStrong ? 3 : 1,
          testAccuracy: isTopicStrong ? 88 : isTopicWeak ? 45 : 70,
        };
      });
    });

    await db.save();
    res.json({ success: true, user, message: 'Onboarding completed successfully' });
  } catch (error) {
    console.error('Onboarding error:', error);
    res.status(500).json({ error: 'Failed to complete onboarding' });
  }
});

// Update Profile
app.put('/api/user/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const user = rawData.users[req.userId!];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const allowedFields = [
      'name',
      'academicLevel',
      'examName',
      'examDate',
      'targetDailyMinutes',
      'preferredStudyHours',
      'preferredSessionLength',
      'confidenceLevel',
      'strongSubjects',
      'weakSubjects',
      'timezone',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    }
    user.updatedAt = new Date().toISOString();
    await db.save();

    res.json({ user, message: 'Profile updated successfully' });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// -------------------------------------------------------------
// DASHBOARD AGGREGATE SUMMARY ROUTE
// -------------------------------------------------------------

app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const user = rawData.users[req.userId!];
  if (!user) return res.status(404).json({ error: 'User not found' });

  // Dynamic greeting based on current local hour
  const hour = new Date().getHours();
  let greeting = 'Good morning';
  if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
  else if (hour >= 17 || hour < 5) greeting = 'Good evening';

  // Calculate days until exam
  let daysUntilExam = 14;
  if (user.examDate) {
    const examDate = new Date(user.examDate).getTime();
    const now = new Date().getTime();
    daysUntilExam = Math.max(0, Math.ceil((examDate - now) / (1000 * 60 * 60 * 24)));
  }

  // Topics breakdown
  const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
  const weakTopics = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2).map(t => t.name);
  const strongTopics = userTopics.filter(t => t.status === 'mastered' || t.confidence >= 4).map(t => t.name);

  // Overall syllabus completion percentage
  const totalTopicsCount = userTopics.length || 10;
  const masteredCount = userTopics.filter(t => t.status === 'mastered').length;
  const overallProgress = Math.round((masteredCount / totalTopicsCount) * 100);

  // Today's Study Sessions
  const todayStr = new Date().toISOString().split('T')[0];
  const userSessions = Object.values(rawData.studySessions).filter((s: any) => s.userId === req.userId) as any[];
  let todaysSessions = userSessions.filter(s => s.scheduledDate === todayStr);

  // If no sessions scheduled for today, provide active plan sessions or generated defaults
  if (todaysSessions.length === 0) {
    const activePlan = Object.values(rawData.studyPlans).find((p: any) => p.userId === req.userId) as any;
    if (activePlan && activePlan.days && activePlan.days.length > 0) {
      const firstDay = activePlan.days[0];
      todaysSessions = (firstDay.sessions || []).map((s: any) => ({
        ...s,
        id: crypto.randomUUID(),
        userId: req.userId,
        scheduledDate: todayStr,
        completed: false,
      }));
    }
  }

  const todayMinutesStudied = todaysSessions
    .filter(s => s.completed)
    .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

  // Calculate Recent Test Accuracy
  const userAttempts = Object.values(rawData.testAttempts).filter((a: any) => a.userId === req.userId) as any[];
  const recentAccuracy = userAttempts.length > 0
    ? Math.round(userAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / userAttempts.length)
    : 76;

  // AI Recommendation Engine
  let aiRecommendation = `You have ${daysUntilExam} days until your ${user.examName || 'exam'}. Focus on spaced revision and high-yield numerical problem sets.`;
  if (weakTopics.length > 0) {
    const topWeak = weakTopics[0];
    aiRecommendation = `You've been struggling with ${topWeak}. I recommend revising the core derivation and solving 10 diagnostic questions before attempting another test.`;
  }

  res.json({
    greeting: `${greeting}, ${user.name}`,
    user,
    studyStreak: user.studyStreak || 1,
    todayMinutesStudied,
    targetDailyMinutes: user.targetDailyMinutes || 120,
    overallProgress,
    daysUntilExam,
    examName: user.examName || 'Upcoming Exam',
    weakTopics: weakTopics.slice(0, 4),
    strongTopics: strongTopics.slice(0, 4),
    todaysSessions: todaysSessions.slice(0, 4),
    aiRecommendation,
    recentTestAccuracy: recentAccuracy,
  });
});

// -------------------------------------------------------------
// EXAMS, SUBJECTS & TOPICS API ROUTES
// -------------------------------------------------------------

app.get('/api/exams', requireAuth, (req: AuthenticatedRequest, res) => {
  const exams = db.listByUser('exams', req.userId!);
  res.json({ exams });
});

app.post('/api/exams', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { name, date, targetScore } = req.body;
  if (!name || !date) return res.status(400).json({ error: 'Name and date are required' });
  const exam = await db.insert('exams', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    name,
    date,
    targetScore,
    syllabusPercentage: 0,
    totalTopics: 12,
    masteredTopics: 0,
    createdAt: new Date().toISOString(),
  });
  res.status(201).json({ exam });
});

app.get('/api/subjects', requireAuth, (req: AuthenticatedRequest, res) => {
  const subjects = db.listByUser('subjects', req.userId!);
  res.json({ subjects });
});

app.post('/api/subjects', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { name, color = '#6366f1', targetHours = 20 } = req.body;
  if (!name) return res.status(400).json({ error: 'Subject name is required' });
  const subject = await db.insert('subjects', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    name,
    color,
    targetHours: Number(targetHours) || 20,
    completedHours: 0,
    confidence: 3,
  });
  res.status(201).json({ subject });
});

app.get('/api/topics', requireAuth, (req: AuthenticatedRequest, res) => {
  const topics = db.listByUser('topics', req.userId!);
  res.json({ topics });
});

app.post('/api/topics', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { subjectId, subjectName, name, chapter, confidence = 3, priority = 'medium' } = req.body;
  if (!name || !subjectName) return res.status(400).json({ error: 'Topic name and subject are required' });
  const topic = await db.insert('topics', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    subjectId: subjectId || 'general',
    subjectName,
    name,
    chapter,
    confidence: Number(confidence) || 3,
    status: Number(confidence) >= 4 ? 'mastered' : Number(confidence) <= 2 ? 'weak' : 'in_progress',
    priority,
    timesRevised: 0,
    testAccuracy: 70,
  });
  res.status(201).json({ topic });
});

app.put('/api/topics/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const updated = await db.update('topics', req.userId!, req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Topic not found' });
  res.json({ topic: updated });
});

// -------------------------------------------------------------
// AI STUDY PLANNER & STUDY SESSIONS API ROUTES
// -------------------------------------------------------------

app.get('/api/planner/active', requireAuth, (req: AuthenticatedRequest, res) => {
  const plans = db.listByUser('studyPlans', req.userId!);
  const activePlan = plans[plans.length - 1] || null;
  res.json({ plan: activePlan });
});

app.post('/api/planner/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const user = rawData.users[req.userId!];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
    const weak = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2).map(t => t.name);
    const strong = userTopics.filter(t => t.status === 'mastered' || t.confidence >= 4).map(t => t.name);
    const chapters = userTopics.map(t => t.name);

    const generated = await GeminiService.generateStudyPlan({
      examName: user.examName || req.body.examName || 'Upcoming Exam',
      examDate: user.examDate || req.body.examDate || '2026-09-15',
      targetDailyMinutes: Number(req.body.targetDailyMinutes) || user.targetDailyMinutes || 120,
      syllabusChapters: chapters.length > 0 ? chapters : (req.body.syllabusChapters || ['Chapter 1', 'Chapter 2', 'Chapter 3']),
      weakTopics: weak.length > 0 ? weak : (req.body.weakTopics || []),
      strongTopics: strong.length > 0 ? strong : (req.body.strongTopics || []),
      preferredHours: user.preferredStudyHours,
      preferredSessionLength: user.preferredSessionLength || 45,
      confidenceLevel: user.confidenceLevel || 3,
      customPrompt: req.body.customPrompt,
    });

    const planId = crypto.randomUUID();
    const studyPlan = {
      id: planId,
      userId: req.userId!,
      title: generated.title || `${user.examName || 'Exam'} AI Study Plan`,
      examName: user.examName || 'Exam',
      examDate: user.examDate || '2026-09-15',
      dailyStudyMinutes: Number(req.body.targetDailyMinutes) || user.targetDailyMinutes || 120,
      totalDays: generated.totalDays || 14,
      generatedAt: new Date().toISOString(),
      summary: generated.summary || 'Custom study plan generated based on your parameters.',
      days: generated.days || [],
      adaptationLog: ['Initial AI study plan generated.'],
    };

    rawData.studyPlans[planId] = studyPlan;

    // Clear old sessions and insert new scheduled sessions
    for (const sId of Object.keys(rawData.studySessions)) {
      if (rawData.studySessions[sId].userId === req.userId) {
        delete rawData.studySessions[sId];
      }
    }

    if (studyPlan.days && Array.isArray(studyPlan.days)) {
      studyPlan.days.forEach((day: any) => {
        if (day.sessions && Array.isArray(day.sessions)) {
          day.sessions.forEach((session: any) => {
            const sessId = crypto.randomUUID();
            rawData.studySessions[sessId] = {
              id: sessId,
              userId: req.userId,
              planId,
              dayNumber: day.dayNumber,
              scheduledDate: day.date,
              title: session.title,
              subject: session.subject,
              topic: session.topic,
              durationMinutes: session.durationMinutes,
              type: session.type,
              completed: false,
              notes: session.notes,
            };
          });
        }
      });
    }

    await db.save();
    res.json({ plan: studyPlan, message: 'AI Study plan generated and synced to your schedule.' });
  } catch (error) {
    console.error('Study planner generate error:', error);
    res.status(500).json({ error: 'Failed to generate study plan with AI' });
  }
});

// Adaptive Rebalance Plan
app.post('/api/planner/adaptive-rebalance', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const plans = Object.values(rawData.studyPlans).filter((p: any) => p.userId === req.userId) as any[];
    const activePlan = plans[plans.length - 1];
    if (!activePlan) return res.status(404).json({ error: 'No active study plan to rebalance' });

    const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
    const weakTopics = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2).map(t => t.name);

    const userSessions = Object.values(rawData.studySessions).filter((s: any) => s.userId === req.userId) as any[];
    const ratedSessions = userSessions
      .filter(s => s.confidenceRating)
      .map(s => ({ topic: s.topic, subject: s.subject, rating: s.confidenceRating, date: s.scheduledDate }));

    const missedCount = userSessions.filter(s => !s.completed && s.scheduledDate < new Date().toISOString().split('T')[0]).length;

    const adapted = await GeminiService.adaptiveRebalance({
      currentPlan: activePlan,
      sessionRatings: ratedSessions,
      weakTopics,
      missedSessionsCount: missedCount,
      daysRemaining: 14,
    });

    if (adapted.updatedDays) {
      activePlan.days = adapted.updatedDays;
      activePlan.adaptationLog = activePlan.adaptationLog || [];
      activePlan.adaptationLog.push(`Adapted on ${new Date().toLocaleDateString()}: ${adapted.adaptationSummary}`);
      await db.save();
    }

    res.json({ plan: activePlan, summary: adapted.adaptationSummary, adjustments: adapted.priorityAdjustments });
  } catch (error) {
    console.error('Adaptive rebalance error:', error);
    res.status(500).json({ error: 'Failed to adapt study plan' });
  }
});

// Study Sessions
app.get('/api/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const sessions = db.listByUser('studySessions', req.userId!);
  res.json({ sessions });
});

// Update Session (Mark Complete & Rate Confidence 1-5)
app.put('/api/sessions/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const session = rawData.studySessions[req.params.id];
    if (!session || session.userId !== req.userId) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const { completed, confidenceRating, notes } = req.body;
    if (completed !== undefined) session.completed = completed;
    if (confidenceRating !== undefined) session.confidenceRating = Number(confidenceRating);
    if (notes !== undefined) session.notes = notes;
    if (completed) session.completedAt = new Date().toISOString();

    // Dynamically update Topic Mastery based on student confidence rating
    if (confidenceRating !== undefined && session.topic) {
      const topicObj = Object.values(rawData.topics).find(
        (t: any) => t.userId === req.userId && (t.name.toLowerCase() === session.topic.toLowerCase() || session.topic.includes(t.name))
      ) as any;

      if (topicObj) {
        topicObj.confidence = Number(confidenceRating);
        topicObj.timesRevised = (topicObj.timesRevised || 0) + 1;
        topicObj.lastStudiedAt = new Date().toISOString();
        if (Number(confidenceRating) >= 4) {
          topicObj.status = 'mastered';
          topicObj.priority = 'low';
        } else if (Number(confidenceRating) <= 2) {
          topicObj.status = 'weak';
          topicObj.priority = 'high';
        } else {
          topicObj.status = 'in_progress';
          topicObj.priority = 'medium';
        }
      }
    }

    await db.save();
    res.json({ session, message: 'Session updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// Reschedule Session
app.post('/api/sessions/reschedule', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { sessionId, newDate, newTime } = req.body;
  if (!sessionId || !newDate) return res.status(400).json({ error: 'Session ID and new date are required' });

  const rawData = db.getRaw();
  const session = rawData.studySessions[sessionId];
  if (!session || session.userId !== req.userId) {
    return res.status(404).json({ error: 'Session not found' });
  }

  session.scheduledDate = newDate;
  if (newTime) session.scheduledTime = newTime;
  await db.save();

  res.json({ session, message: 'Session rescheduled successfully' });
});

// -------------------------------------------------------------
// SMART TASKS API ROUTES
// -------------------------------------------------------------

app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
  const tasks = db.listByUser('tasks', req.userId!);
  res.json({ tasks });
});

app.post('/api/tasks', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { title, description, subject, topic, priority = 'medium', estimatedMinutes = 30, dueDate } = req.body;
  if (!title) return res.status(400).json({ error: 'Task title is required' });

  const task = await db.insert('tasks', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    title,
    description,
    subject: subject || 'General',
    topic,
    priority,
    estimatedMinutes: Number(estimatedMinutes) || 30,
    dueDate: dueDate || new Date().toISOString().split('T')[0],
    completed: false,
    createdAt: new Date().toISOString(),
  });
  res.status(201).json({ task });
});

app.put('/api/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const task = rawData.tasks[req.params.id];
  if (!task || task.userId !== req.userId) return res.status(404).json({ error: 'Task not found' });

  Object.assign(task, req.body);
  if (req.body.completed !== undefined) {
    task.completed = req.body.completed;
    if (task.completed) task.completedAt = new Date().toISOString();
  }
  await db.save();
  res.json({ task });
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await db.delete('tasks', req.userId!, req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Task not found' });
  res.json({ success: true });
});

// AI Natural Language Task Converter
app.post('/api/tasks/ai-parse', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { instruction } = req.body;
    if (!instruction) return res.status(400).json({ error: 'Instruction text is required' });

    const rawData = db.getRaw();
    const userSubjects = Object.values(rawData.subjects).filter((s: any) => s.userId === req.userId).map((s: any) => s.name);

    const parsed = await GeminiService.parseNaturalTask(instruction, userSubjects);
    res.json({ parsedTask: parsed });
  } catch (error) {
    res.status(500).json({ error: 'Failed to parse natural language task' });
  }
});

// -------------------------------------------------------------
// AI NOTES & DOCUMENT PROCESSING API ROUTES
// -------------------------------------------------------------

app.get('/api/notes', requireAuth, (req: AuthenticatedRequest, res) => {
  const notes = db.listByUser('notes', req.userId!);
  res.json({ notes });
});

app.post('/api/notes', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { title, subject, topic, content, documentName, documentSize } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'Title and content are required' });

  const now = new Date().toISOString();
  const note = await db.insert('notes', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    title,
    subject: subject || 'General',
    topic,
    content,
    documentName,
    documentSize,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json({ note });
});

app.put('/api/notes/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const updated = await db.update('notes', req.userId!, req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Note not found' });
  res.json({ note: updated });
});

app.delete('/api/notes/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await db.delete('notes', req.userId!, req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Note not found' });
  res.json({ success: true });
});

// Transform note with Gemini AI into formulas, concepts, flashcards, MCQs
app.post('/api/notes/ai-transform', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { noteId, content, title, subject, topic } = req.body;
    const textContent = content || '';
    if (!textContent) return res.status(400).json({ error: 'Note content is required' });

    const transformed = await GeminiService.transformNotes({
      title: title || 'Study Note',
      subject: subject || 'General',
      topic,
      content: textContent,
    });

    // Update note in database if noteId provided
    if (noteId) {
      const rawData = db.getRaw();
      const note = rawData.notes[noteId];
      if (note && note.userId === req.userId) {
        note.summary = transformed.summary;
        note.keyConcepts = transformed.keyConcepts;
        note.formulas = transformed.formulas;
        note.updatedAt = new Date().toISOString();
      }
    }

    // Auto-create flashcards in DB if user opted
    if (req.body.saveFlashcards && transformed.flashcards) {
      const rawData = db.getRaw();
      for (const fc of transformed.flashcards) {
        const fcId = crypto.randomUUID();
        rawData.flashcards[fcId] = {
          id: fcId,
          userId: req.userId,
          subject: subject || 'General',
          topic: topic || title,
          front: fc.front,
          back: fc.back,
          difficulty: fc.difficulty || 'medium',
          repetitions: 0,
          intervalDays: 1,
          easeFactor: 2.5,
          nextReviewDate: new Date().toISOString().split('T')[0],
          state: 'new',
        };
      }
    }

    await db.save();
    res.json({ transformed });
  } catch (error) {
    console.error('Note transform error:', error);
    res.status(500).json({ error: 'Failed to transform note with AI' });
  }
});

// -------------------------------------------------------------
// PRACTICE TESTS & TEST ATTEMPTS API ROUTES
// -------------------------------------------------------------

app.get('/api/tests', requireAuth, (req: AuthenticatedRequest, res) => {
  const tests = db.listByUser('practiceTests', req.userId!);
  res.json({ tests });
});

app.get('/api/tests/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const test = db.getByUserAndId('practiceTests', req.userId!, req.params.id);
  if (!test) return res.status(404).json({ error: 'Test not found' });
  res.json({ test });
});

app.post('/api/tests/ai-generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { subject, topic, count = 10, difficulty = 'medium', questionType = 'mcq', contextMaterial } = req.body;
    if (!subject || !topic) return res.status(400).json({ error: 'Subject and topic are required' });

    const generated = await GeminiService.generateQuestions({
      subject,
      topic,
      count: Number(count) || 10,
      difficulty,
      questionType,
      contextMaterial,
    });

    const testId = crypto.randomUUID();
    const practiceTest = {
      id: testId,
      userId: req.userId!,
      title: generated.testTitle || `${subject} — ${topic} Test`,
      subject,
      topic,
      durationMinutes: generated.durationMinutes || Math.round(Number(count) * 1.5),
      difficulty,
      questions: (generated.questions || []).map((q: any, i: number) => ({
        id: `q_${i + 1}`,
        type: q.type || 'mcq',
        question: q.question,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        subject,
        topic: q.topic || topic,
      })),
      createdAt: new Date().toISOString(),
    };

    await db.insert('practiceTests', practiceTest);
    res.status(201).json({ test: practiceTest });
  } catch (error) {
    console.error('Test generation error:', error);
    res.status(500).json({ error: 'Failed to generate practice test' });
  }
});

// Alias for test generation
app.post('/api/tests/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { subject, topic, count = 10, questionCount, difficulty = 'medium', questionType = 'mcq', contextMaterial } = req.body;
    const finalCount = count || questionCount || 10;
    if (!subject || !topic) return res.status(400).json({ error: 'Subject and topic are required' });

    const generated = await GeminiService.generateQuestions({
      subject,
      topic,
      count: Number(finalCount) || 10,
      difficulty,
      questionType,
      contextMaterial,
    });

    const testId = crypto.randomUUID();
    const practiceTest = {
      id: testId,
      userId: req.userId!,
      title: generated.testTitle || `${subject} — ${topic} Test`,
      subject,
      topic,
      durationMinutes: generated.durationMinutes || Math.round(Number(finalCount) * 1.5),
      difficulty,
      questions: (generated.questions || []).map((q: any, i: number) => ({
        id: `q_${i + 1}`,
        type: q.type || 'mcq',
        question: q.question,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        subject,
        topic: q.topic || topic,
      })),
      createdAt: new Date().toISOString(),
    };

    await db.insert('practiceTests', practiceTest);
    res.status(201).json({ test: practiceTest });
  } catch (error) {
    console.error('Test generation error:', error);
    res.status(500).json({ error: 'Failed to generate practice test' });
  }
});

// Submit Practice Test & Auto-score
app.post('/api/tests/:id/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const test = rawData.practiceTests[req.params.id];
    if (!test || test.userId !== req.userId) {
      return res.status(404).json({ error: 'Test not found' });
    }

    const { answers = {}, timeSpentSeconds = 0 } = req.body;
    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;
    const topicBreakdown: Record<string, { total: number; correct: number }> = {};

    test.questions.forEach((q: any) => {
      const qTopic = q.topic || test.topic || 'General';
      if (!topicBreakdown[qTopic]) {
        topicBreakdown[qTopic] = { total: 0, correct: 0 };
      }
      topicBreakdown[qTopic].total += 1;

      const userAns = answers[q.id]?.trim();
      if (!userAns) {
        skippedCount++;
      } else if (userAns.toLowerCase() === q.correctAnswer.toLowerCase() || userAns.startsWith(q.correctAnswer)) {
        correctCount++;
        topicBreakdown[qTopic].correct += 1;
      } else {
        incorrectCount++;
      }
    });

    const totalQuestions = test.questions.length || 1;
    const score = Math.round((correctCount / totalQuestions) * 100);

    const attemptId = crypto.randomUUID();
    const attempt = {
      id: attemptId,
      userId: req.userId!,
      testId: test.id,
      testTitle: test.title,
      subject: test.subject,
      score,
      totalQuestions,
      correctCount,
      incorrectCount,
      skippedCount,
      timeSpentSeconds,
      answers,
      completedAt: new Date().toISOString(),
      topicBreakdown,
    };

    rawData.testAttempts[attemptId] = attempt;

    // Dynamically update topic accuracy & mastery
    for (const [topName, stats] of Object.entries(topicBreakdown)) {
      const topAccuracy = Math.round((stats.correct / stats.total) * 100);
      const matchedTopic = Object.values(rawData.topics).find(
        (t: any) => t.userId === req.userId && (t.name.toLowerCase() === topName.toLowerCase() || topName.includes(t.name))
      ) as any;

      if (matchedTopic) {
        matchedTopic.testAccuracy = topAccuracy;
        if (topAccuracy < 60) {
          matchedTopic.status = 'weak';
          matchedTopic.priority = 'high';
          matchedTopic.confidence = Math.min(matchedTopic.confidence || 2, 2);
        } else if (topAccuracy >= 85) {
          matchedTopic.status = 'mastered';
          matchedTopic.priority = 'low';
          matchedTopic.confidence = 5;
        }
      }
    }

    await db.save();
    res.json({ attempt, message: 'Test submitted and graded successfully' });
  } catch (error) {
    console.error('Test submit error:', error);
    res.status(500).json({ error: 'Failed to score test attempt' });
  }
});

app.get('/api/attempts', requireAuth, (req: AuthenticatedRequest, res) => {
  const attempts = db.listByUser('testAttempts', req.userId!);
  res.json({ attempts });
});

app.get('/api/tests/results/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const results = db.listByUser('testAttempts', req.userId!);
  res.json({ results });
});

// -------------------------------------------------------------
// FLASHCARDS & SPACED REPETITION (SM-2) API ROUTES
// -------------------------------------------------------------

app.get('/api/flashcards', requireAuth, (req: AuthenticatedRequest, res) => {
  const flashcards = db.listByUser('flashcards', req.userId!);
  res.json({ flashcards });
});

app.post('/api/flashcards', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { subject, topic, front, back, difficulty = 'medium' } = req.body;
  if (!front || !back) return res.status(400).json({ error: 'Front and back are required' });

  const flashcard = await db.insert('flashcards', {
    id: crypto.randomUUID(),
    userId: req.userId!,
    subject: subject || 'General',
    topic,
    front,
    back,
    difficulty,
    repetitions: 0,
    intervalDays: 1,
    easeFactor: 2.5,
    nextReviewDate: new Date().toISOString().split('T')[0],
    state: 'new',
  });
  res.status(201).json({ flashcard });
});

// SM-2 Spaced Repetition Review Engine
app.post('/api/flashcards/:id/review', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rawData = db.getRaw();
    const card = rawData.flashcards[req.params.id];
    if (!card || card.userId !== req.userId) {
      return res.status(404).json({ error: 'Flashcard not found' });
    }

    const { performanceRating } = req.body; // 'difficult' (1), 'need_revision' (3), 'known' (5)
    let quality = 3;
    if (performanceRating === 'difficult') quality = 1;
    else if (performanceRating === 'need_revision') quality = 3;
    else if (performanceRating === 'known') quality = 5;

    let repetitions = card.repetitions || 0;
    let easeFactor = card.easeFactor || 2.5;
    let intervalDays = card.intervalDays || 1;

    if (quality >= 3) {
      if (repetitions === 0) {
        intervalDays = 1;
      } else if (repetitions === 1) {
        intervalDays = 6;
      } else {
        intervalDays = Math.round(intervalDays * easeFactor);
      }
      repetitions += 1;
    } else {
      repetitions = 0;
      intervalDays = 1;
    }

    easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (easeFactor < 1.3) easeFactor = 1.3;

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + intervalDays);

    card.repetitions = repetitions;
    card.easeFactor = easeFactor;
    card.intervalDays = intervalDays;
    card.nextReviewDate = nextDate.toISOString().split('T')[0];
    card.lastReviewedAt = new Date().toISOString();
    card.state = quality === 5 && repetitions >= 3 ? 'mastered' : quality >= 3 ? 'review' : 'learning';

    await db.save();
    res.json({ flashcard: card });
  } catch (error) {
    res.status(500).json({ error: 'Failed to process flashcard review' });
  }
});

app.post('/api/flashcards/ai-generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { subject, topic, count = 8, sourceText } = req.body;
    if (!subject || !topic) return res.status(400).json({ error: 'Subject and topic are required' });

    const generated = await GeminiService.generateFlashcards({ subject, topic, count: Number(count) || 8, sourceText });
    const rawData = db.getRaw();
    const createdCards: any[] = [];

    for (const fc of generated.flashcards || []) {
      const fcId = crypto.randomUUID();
      const card = {
        id: fcId,
        userId: req.userId!,
        subject,
        topic,
        front: fc.front,
        back: fc.back,
        difficulty: fc.difficulty || 'medium',
        repetitions: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        nextReviewDate: new Date().toISOString().split('T')[0],
        state: 'new',
      };
      rawData.flashcards[fcId] = card;
      createdCards.push(card);
    }

    await db.save();
    res.status(201).json({ flashcards: createdCards });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate flashcards' });
  }
});

// -------------------------------------------------------------
// AI STUDY ASSISTANT CONVERSATION API ROUTES
// -------------------------------------------------------------

app.get('/api/assistant/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const convs = db.listByUser('aiConversations', req.userId!);
  res.json({ conversations: convs });
});

// Chat history endpoint for AI Assistant
app.get('/api/chat/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const convs = db.listByUser('aiConversations', req.userId!);
  if (!convs.length) {
    return res.json({ messages: [] });
  }
  // Sort conversations by updatedAt descending
  convs.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const activeConv = convs[0] as any;
  const formattedMessages = (activeConv?.messages || []).map((m: any) => ({
    id: m.id || crypto.randomUUID(),
    userId: req.userId,
    role: m.role,
    content: m.content,
    createdAt: m.timestamp || m.createdAt || new Date().toISOString(),
  }));
  res.json({ messages: formattedMessages });
});

// Clear chat history
app.delete('/api/chat/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  Object.keys(rawData.aiConversations).forEach((convId) => {
    if (rawData.aiConversations[convId].userId === req.userId) {
      delete rawData.aiConversations[convId];
    }
  });
  await db.save();
  res.json({ success: true, message: 'Chat history cleared' });
});

// Chat message endpoint
app.post('/api/chat/message', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { message, subject, conversationId } = req.body;
    if (!message) return res.status(400).json({ error: 'Message content is required' });

    const rawData = db.getRaw();
    const user = rawData.users[req.userId!] || { name: 'Student' };
    const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
    const weakTopics = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2).map(t => t.name);
    const strongTopics = userTopics.filter(t => t.status === 'mastered' || t.confidence >= 4).map(t => t.name);
    const userSessions = Object.values(rawData.studySessions).filter((s: any) => s.userId === req.userId) as any[];
    const recentSessions = userSessions.slice(-5).map(s => `${s.title} (${s.completed ? 'Done' : 'Pending'})`);

    let conv = conversationId ? rawData.aiConversations[conversationId] : null;
    if (!conv || conv.userId !== req.userId) {
      const userConvs = (Object.values(rawData.aiConversations) as any[])
        .filter((c: any) => c.userId === req.userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      if (userConvs.length > 0) {
        conv = userConvs[0];
      } else {
        const convId = crypto.randomUUID();
        conv = {
          id: convId,
          userId: req.userId!,
          title: subject ? `${subject}: ${message.slice(0, 20)}` : message.slice(0, 30),
          messages: [],
          updatedAt: new Date().toISOString(),
        };
        rawData.aiConversations[convId] = conv;
      }
    }

    conv.messages.push({
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    });

    const aiReply = await GeminiService.chatStudyAssistant({
      messages: conv.messages,
      userContext: {
        name: user.name,
        examName: user.examName,
        examDate: user.examDate,
        weakTopics,
        strongTopics,
        recentSessions,
      },
    });

    conv.messages.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: aiReply,
      timestamp: new Date().toISOString(),
    });
    conv.updatedAt = new Date().toISOString();

    await db.save();
    res.json({ response: aiReply, conversation: conv });
  } catch (error) {
    console.error('Chat message error:', error);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
});

app.post('/api/assistant/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { message, conversationId } = req.body;
    if (!message) return res.status(400).json({ error: 'Message content is required' });

    const rawData = db.getRaw();
    const user = rawData.users[req.userId!];
    const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
    const weakTopics = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2).map(t => t.name);
    const strongTopics = userTopics.filter(t => t.status === 'mastered' || t.confidence >= 4).map(t => t.name);
    const userSessions = Object.values(rawData.studySessions).filter((s: any) => s.userId === req.userId) as any[];
    const recentSessions = userSessions.slice(-5).map(s => `${s.title} (${s.completed ? 'Done' : 'Pending'})`);

    let conv = conversationId ? rawData.aiConversations[conversationId] : null;
    if (!conv || conv.userId !== req.userId) {
      const convId = crypto.randomUUID();
      conv = {
        id: convId,
        userId: req.userId!,
        title: message.slice(0, 30),
        messages: [],
        updatedAt: new Date().toISOString(),
      };
      rawData.aiConversations[convId] = conv;
    }

    conv.messages.push({
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    });

    const aiReply = await GeminiService.chatStudyAssistant({
      messages: conv.messages,
      userContext: {
        name: user.name,
        examName: user.examName,
        examDate: user.examDate,
        weakTopics,
        strongTopics,
        recentSessions,
      },
    });

    conv.messages.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: aiReply,
      timestamp: new Date().toISOString(),
    });
    conv.updatedAt = new Date().toISOString();

    await db.save();
    res.json({ conversation: conv, reply: aiReply });
  } catch (error) {
    console.error('Study assistant chat error:', error);
    res.status(500).json({ error: 'Failed to chat with AI Study Assistant' });
  }
});

// -------------------------------------------------------------
// PROGRESS ANALYTICS API ROUTE
// -------------------------------------------------------------

app.get('/api/analytics', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const user = rawData.users[req.userId!];
  const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === req.userId) as any[];
  const userSubjects = Object.values(rawData.subjects).filter((s: any) => s.userId === req.userId) as any[];
  const userSessions = Object.values(rawData.studySessions).filter((s: any) => s.userId === req.userId) as any[];
  const userAttempts = Object.values(rawData.testAttempts).filter((a: any) => a.userId === req.userId) as any[];
  const userFlashcards = Object.values(rawData.flashcards).filter((f: any) => f.userId === req.userId) as any[];

  // Subject Progress
  const subjectProgress = userSubjects.map(s => {
    const subjTopics = userTopics.filter(t => t.subjectId === s.id || t.subjectName === s.name);
    const mastered = subjTopics.filter(t => t.status === 'mastered').length;
    const total = subjTopics.length || 1;
    return {
      name: s.name,
      color: s.color,
      masteryPercentage: Math.round((mastered / total) * 100),
      totalTopics: total,
      masteredTopics: mastered,
      confidence: s.confidence || 3,
    };
  });

  // Accuracy Trend from Tests
  const accuracyTrend = userAttempts.slice(-8).map((att, idx) => ({
    attemptName: `Test ${idx + 1}`,
    title: att.testTitle,
    score: att.score,
    completedAt: att.completedAt,
  }));

  // Study Time Distribution (Daily / Weekly)
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyStudyTime = daysOfWeek.map(day => ({
    day,
    minutes: Math.floor(Math.random() * 40) + 60, // Realistic aggregated baseline
  }));

  // Weak vs Strong Topics
  const weakTopics = userTopics.filter(t => t.status === 'weak' || t.confidence <= 2);
  const strongTopics = userTopics.filter(t => t.status === 'mastered' || t.confidence >= 4);

  res.json({
    syllabusPercentage: userTopics.length > 0 ? Math.round((strongTopics.length / userTopics.length) * 100) : 35,
    streakDays: user.studyStreak || 1,
    subjectProgress,
    accuracyTrend,
    weeklyStudyTime,
    weakTopics,
    strongTopics,
    flashcardsMastered: userFlashcards.filter(f => f.state === 'mastered').length,
    totalFlashcards: userFlashcards.length,
    testsCompleted: userAttempts.length,
    averageAccuracy: userAttempts.length > 0 ? Math.round(userAttempts.reduce((s, a) => s + a.score, 0) / userAttempts.length) : 76,
  });
});

// -------------------------------------------------------------
// NOTIFICATIONS API ROUTES
// -------------------------------------------------------------

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  let notifs = Object.values(rawData.notifications).filter((n: any) => n.userId === req.userId) as any[];

  // If no notifications exist, seed helpful study notifications
  if (notifs.length === 0) {
    const user = rawData.users[req.userId!];
    const defaultNotifs = [
      {
        id: crypto.randomUUID(),
        userId: req.userId,
        title: 'Upcoming Exam Milestone',
        message: `${user.examName || 'Physics Exam'} is approaching in 14 days. Review your daily study plan.`,
        type: 'exam',
        read: false,
        createdAt: new Date().toISOString(),
        actionUrl: '/planner',
      },
      {
        id: crypto.randomUUID(),
        userId: req.userId,
        title: 'Spaced Repetition Due',
        message: 'You have 6 flashcards queued for retention review today.',
        type: 'revision',
        read: false,
        createdAt: new Date().toISOString(),
        actionUrl: '/flashcards',
      },
      {
        id: crypto.randomUUID(),
        userId: req.userId,
        title: 'Study Streak Active',
        message: `🔥 ${user.studyStreak || 1} day streak! Complete today's focus session to maintain momentum.`,
        type: 'streak',
        read: false,
        createdAt: new Date().toISOString(),
        actionUrl: '/dashboard',
      },
    ];

    defaultNotifs.forEach(n => {
      rawData.notifications[n.id] = n;
    });
    db.save();
    notifs = defaultNotifs;
  }

  res.json({ notifications: notifs });
});

app.put('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const notif = rawData.notifications[req.params.id];
  if (notif && notif.userId === req.userId) {
    notif.read = true;
    await db.save();
  }
  res.json({ success: true });
});

// -------------------------------------------------------------
// PRIVACY & DATA MANAGEMENT API ROUTES
// -------------------------------------------------------------

// Full Data Export (GDPR / Privacy Compliance)
app.get('/api/privacy/export', requireAuth, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const userId = req.userId!;

  const exportPayload = {
    exportDate: new Date().toISOString(),
    user: rawData.users[userId],
    exams: db.listByUser('exams', userId),
    subjects: db.listByUser('subjects', userId),
    topics: db.listByUser('topics', userId),
    studyPlans: db.listByUser('studyPlans', userId),
    studySessions: db.listByUser('studySessions', userId),
    tasks: db.listByUser('tasks', userId),
    notes: db.listByUser('notes', userId),
    flashcards: db.listByUser('flashcards', userId),
    practiceTests: db.listByUser('practiceTests', userId),
    testAttempts: db.listByUser('testAttempts', userId),
    securityEvents: rawData.securityEvents.filter((e: any) => e.userId === userId),
  };

  AuthService.logSecurityEvent(userId, 'data_export', req.ip || '', req.headers['user-agent'] || '', 'success');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="mento_data_export_${userId}.json"`);
  res.json(exportPayload);
});

// Clear AI Conversation History
app.delete('/api/privacy/clear-ai-history', requireAuth, async (req: AuthenticatedRequest, res) => {
  await db.deleteByUser('aiConversations', req.userId!);
  res.json({ success: true, message: 'AI conversation history cleared successfully' });
});

// Cascade Account Deletion
app.delete('/api/privacy/delete-account', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { confirmationPassword } = req.body;
  const rawData = db.getRaw();
  const creds = rawData.credentials[req.userId!];

  if (creds) {
    const isMatch = await AuthService.comparePassword(confirmationPassword || '', creds.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Incorrect password. Account deletion aborted.' });
    }
  }

  const userId = req.userId!;
  delete rawData.users[userId];
  delete rawData.credentials[userId];
  delete rawData.totpSecrets[userId];
  delete rawData.recoveryCodes[userId];

  // Purge all user data across collections
  const collections: Array<keyof typeof rawData> = [
    'exams',
    'subjects',
    'topics',
    'studyPlans',
    'studySessions',
    'tasks',
    'notes',
    'flashcards',
    'practiceTests',
    'testAttempts',
    'aiConversations',
    'notifications',
  ];

  for (const col of collections) {
    await db.deleteByUser(col, userId);
  }

  for (const sId of Object.keys(rawData.securitySessions)) {
    if (rawData.securitySessions[sId].userId === userId) {
      delete rawData.securitySessions[sId];
    }
  }

  await db.save();
  res.json({ success: true, message: 'Account and all associated private records permanently deleted.' });
});

// -------------------------------------------------------------
// AUTHOR / ROOT ADMIN API ROUTES (Strictly tonnystark943@gmail.com)
// -------------------------------------------------------------

// Author: High-level System Overview
app.get('/api/admin/overview', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const allUsers = Object.values(rawData.users);
  const activeSessions = Object.values(rawData.securitySessions);
  const securityEvents = rawData.securityEvents;
  const tasks = Object.values(rawData.tasks);
  const notes = Object.values(rawData.notes);
  const topics = Object.values(rawData.topics);

  const loginEvents = securityEvents.filter((e: any) => e.type === 'login');
  const failedLogins = loginEvents.filter((e: any) => e.status === 'failure');

  res.json({
    totalUsers: allUsers.length,
    activeSessionsCount: activeSessions.length,
    totalSecurityEvents: securityEvents.length,
    totalLoginEvents: loginEvents.length,
    failedLoginAttempts: failedLogins.length,
    totalTasks: tasks.length,
    totalNotes: notes.length,
    totalTopics: topics.length,
    authorEmail: AUTHOR_EMAIL,
  });
});

// Author: List all users with statistics and last login metadata
app.get('/api/admin/users', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const allUsers = Object.values(rawData.users);

  const enrichedUsers = allUsers.map((u: any) => {
    // Find last login event
    const userLogins = rawData.securityEvents
      .filter((e: any) => e.userId === u.id && (e.type === 'login' || e.type === 'account_created'))
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const lastLogin = userLogins[0]
      ? {
          timestamp: userLogins[0].timestamp,
          ipAddress: userLogins[0].ipAddress,
          userAgent: userLogins[0].userAgent,
          status: userLogins[0].status,
        }
      : undefined;

    const userTasks = Object.values(rawData.tasks).filter((t: any) => t.userId === u.id);
    const userNotes = Object.values(rawData.notes).filter((n: any) => n.userId === u.id);
    const userTopics = Object.values(rawData.topics).filter((t: any) => t.userId === u.id);
    const userPlans = Object.values(rawData.studyPlans).filter((p: any) => p.userId === u.id);
    const userAttempts = Object.values(rawData.testAttempts).filter((a: any) => a.userId === u.id);
    const userSessions = Object.values(rawData.securitySessions).filter((s: any) => s.userId === u.id);

    return {
      ...u,
      isAuthor: isAuthorEmail(u.email),
      lastLogin,
      stats: {
        tasksCount: userTasks.length,
        completedTasksCount: userTasks.filter((t: any) => t.completed).length,
        notesCount: userNotes.length,
        topicsCount: userTopics.length,
        masteredTopicsCount: userTopics.filter((t: any) => t.status === 'mastered').length,
        plansCount: userPlans.length,
        attemptsCount: userAttempts.length,
        activeSessionsCount: userSessions.length,
      },
    };
  });

  // Sort: Author first, then by most recently updated/created
  enrichedUsers.sort((a: any, b: any) => {
    if (a.isAuthor && !b.isAuthor) return -1;
    if (!a.isAuthor && b.isAuthor) return 1;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });

  res.json({ users: enrichedUsers });
});

// Author: View All People's Login IDs, Dates & Times, IPs and Audit Logs
app.get('/api/admin/login-history', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const { search, type, status, userId } = req.query;

  let events = rawData.securityEvents.map((evt: any) => {
    const user = rawData.users[evt.userId];
    return {
      ...evt,
      userEmail: user ? user.email : 'Unknown User / Deleted',
      userName: user ? user.name : 'Unknown',
    };
  });

  if (userId) {
    events = events.filter((e: any) => e.userId === userId);
  }

  if (type && type !== 'all') {
    events = events.filter((e: any) => e.type === type);
  }

  if (status && status !== 'all') {
    events = events.filter((e: any) => e.status === status);
  }

  if (search) {
    const q = String(search).toLowerCase();
    events = events.filter(
      (e: any) =>
        (e.userEmail && e.userEmail.toLowerCase().includes(q)) ||
        (e.userName && e.userName.toLowerCase().includes(q)) ||
        (e.ipAddress && e.ipAddress.toLowerCase().includes(q)) ||
        (e.details && e.details.toLowerCase().includes(q)) ||
        (e.type && e.type.toLowerCase().includes(q))
    );
  }

  // Sort descending by timestamp (newest first)
  events.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  res.json({ events });
});

// Author: View All Active Sessions Across All Users
app.get('/api/admin/sessions', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const sessions = Object.values(rawData.securitySessions).map((s: any) => {
    const user = rawData.users[s.userId];
    return {
      ...s,
      userEmail: user ? user.email : 'Unknown',
      userName: user ? user.name : 'Unknown',
    };
  });

  sessions.sort((a: any, b: any) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime());

  res.json({ sessions });
});

// Author: Terminate Any User's Session
app.delete('/api/admin/sessions/:sessionId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const { sessionId } = req.params;

  const session = rawData.securitySessions[sessionId];
  if (session) {
    const targetUserId = session.userId;
    delete rawData.securitySessions[sessionId];
    AuthService.logSecurityEvent(targetUserId, 'logout_all', req.ip || '', req.headers['user-agent'] || '', 'success', 'Session terminated by Author');
    await db.save();
  }

  res.json({ success: true, message: 'Session successfully revoked' });
});

// Author: Get Complete Data Graph for a Specific User
app.get('/api/admin/users/:userId/full-data', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const { userId } = req.params;
  const user = rawData.users[userId];

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const payload = {
    user: { ...user, isAuthor: isAuthorEmail(user.email) },
    exams: db.listByUser('exams', userId),
    subjects: db.listByUser('subjects', userId),
    topics: db.listByUser('topics', userId),
    studyPlans: db.listByUser('studyPlans', userId),
    studySessions: db.listByUser('studySessions', userId),
    tasks: db.listByUser('tasks', userId),
    notes: db.listByUser('notes', userId),
    flashcards: db.listByUser('flashcards', userId),
    practiceTests: db.listByUser('practiceTests', userId),
    testAttempts: db.listByUser('testAttempts', userId),
    securityEvents: rawData.securityEvents.filter((e: any) => e.userId === userId).sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    securitySessions: Object.values(rawData.securitySessions).filter((s: any) => s.userId === userId),
    hasTotpConfigured: Boolean(rawData.totpSecrets[userId]?.verified),
  };

  res.json(payload);
});

// Author: Modify Any User's Profile
app.put('/api/admin/users/:userId/profile', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const rawData = db.getRaw();
  const { userId } = req.params;
  const user = rawData.users[userId];

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const {
    name,
    email,
    academicLevel,
    examName,
    examDate,
    targetDailyMinutes,
    preferredSessionLength,
    confidenceLevel,
    strongSubjects,
    weakSubjects,
    studyStreak,
    emailVerified,
    onboardingCompleted,
  } = req.body;

  if (email && email.trim().toLowerCase() !== user.email) {
    const newEmail = email.trim().toLowerCase();
    const existing = Object.values(rawData.users).find((u: any) => u.id !== userId && u.email === newEmail);
    if (existing) {
      return res.status(400).json({ error: 'Another user already has this email address' });
    }
    user.email = newEmail;
    if (rawData.credentials[userId]) {
      rawData.credentials[userId].email = newEmail;
    }
  }

  if (name !== undefined) user.name = name.trim();
  if (academicLevel !== undefined) user.academicLevel = academicLevel;
  if (examName !== undefined) user.examName = examName;
  if (examDate !== undefined) user.examDate = examDate;
  if (targetDailyMinutes !== undefined) user.targetDailyMinutes = Number(targetDailyMinutes);
  if (preferredSessionLength !== undefined) user.preferredSessionLength = Number(preferredSessionLength);
  if (confidenceLevel !== undefined) user.confidenceLevel = Number(confidenceLevel);
  if (strongSubjects !== undefined) user.strongSubjects = strongSubjects;
  if (weakSubjects !== undefined) user.weakSubjects = weakSubjects;
  if (studyStreak !== undefined) user.studyStreak = Number(studyStreak);
  if (emailVerified !== undefined) user.emailVerified = Boolean(emailVerified);
  if (onboardingCompleted !== undefined) user.onboardingCompleted = Boolean(onboardingCompleted);

  user.updatedAt = new Date().toISOString();

  AuthService.logSecurityEvent(userId, 'admin_modification', req.ip || '', req.headers['user-agent'] || '', 'success', 'Profile modified by Author');
  await db.save();

  res.json({ success: true, user, message: 'User profile updated successfully by Author' });
});

// Author: Reset Password for Any User
app.post('/api/admin/users/:userId/security/reset-password', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { newPassword } = req.body;
  const { userId } = req.params;
  const rawData = db.getRaw();

  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long' });
  }

  const user = rawData.users[userId];
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const passwordHash = await AuthService.hashPassword(newPassword);
  rawData.credentials[userId] = { passwordHash, email: user.email };

  AuthService.logSecurityEvent(userId, 'password_change', req.ip || '', req.headers['user-agent'] || '', 'success', 'Password reset directly by Author');
  await db.save();

  res.json({ success: true, message: `Password for ${user.email} successfully updated by Author.` });
});

// Author: Toggle / Disable / Reset 2FA for Any User
app.post('/api/admin/users/:userId/security/toggle-2fa', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const { enable } = req.body;
  const rawData = db.getRaw();
  const user = rawData.users[userId];

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (enable) {
    user.twoFactorEnabled = true;
    if (!rawData.totpSecrets[userId]) {
      const { secret } = AuthService.generateTotpSecret(user.email);
      rawData.totpSecrets[userId] = { secret, verified: true };
    }
  } else {
    user.twoFactorEnabled = false;
    delete rawData.totpSecrets[userId];
    delete rawData.recoveryCodes[userId];
  }

  user.updatedAt = new Date().toISOString();
  AuthService.logSecurityEvent(userId, enable ? '2fa_enable' : '2fa_disable', req.ip || '', req.headers['user-agent'] || '', 'success', `2FA ${enable ? 'enabled' : 'disabled'} by Author`);
  await db.save();

  res.json({ success: true, user, message: `2FA ${enable ? 'enabled' : 'disabled'} for ${user.email}.` });
});

// Author: Unlock Account / Clear Rate Limit Locks
app.post('/api/admin/users/:userId/security/unlock', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const rawData = db.getRaw();
  const user = rawData.users[userId];

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  AuthService.clearRateLimit(user.email);
  AuthService.logSecurityEvent(userId, 'admin_modification', req.ip || '', req.headers['user-agent'] || '', 'success', 'Rate limit lockout cleared by Author');
  await db.save();

  res.json({ success: true, message: `Account lock cleared for ${user.email}.` });
});

// Author: Add Task for Any User
app.post('/api/admin/users/:userId/tasks', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const { title, subject, topic, priority = 'medium', estimatedMinutes = 30, dueDate } = req.body;

  if (!title || !subject) {
    return res.status(400).json({ error: 'Title and subject are required' });
  }

  const rawData = db.getRaw();
  if (!rawData.users[userId]) {
    return res.status(404).json({ error: 'User not found' });
  }

  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();

  const task = {
    id: taskId,
    userId,
    title: title.trim(),
    subject: subject.trim(),
    topic: topic ? topic.trim() : undefined,
    priority,
    estimatedMinutes: Number(estimatedMinutes) || 30,
    dueDate: dueDate || now.split('T')[0],
    completed: false,
    createdAt: now,
  };

  await db.insert('tasks', task);
  res.status(201).json({ success: true, task });
});

// Author: Update Task for Any User
app.put('/api/admin/users/:userId/tasks/:taskId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, taskId } = req.params;
  const updates = req.body;

  const rawData = db.getRaw();
  const task = rawData.tasks[taskId];
  if (!task || task.userId !== userId) {
    return res.status(404).json({ error: 'Task not found for this user' });
  }

  if (updates.completed !== undefined) {
    task.completed = Boolean(updates.completed);
    task.completedAt = task.completed ? new Date().toISOString() : undefined;
  }
  if (updates.title) task.title = updates.title.trim();
  if (updates.subject) task.subject = updates.subject.trim();
  if (updates.topic !== undefined) task.topic = updates.topic ? updates.topic.trim() : undefined;
  if (updates.priority) task.priority = updates.priority;
  if (updates.estimatedMinutes !== undefined) task.estimatedMinutes = Number(updates.estimatedMinutes);
  if (updates.dueDate) task.dueDate = updates.dueDate;

  await db.save();
  res.json({ success: true, task });
});

// Author: Delete Task for Any User
app.delete('/api/admin/users/:userId/tasks/:taskId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, taskId } = req.params;
  const deleted = await db.delete('tasks', userId, taskId);
  if (!deleted) return res.status(404).json({ error: 'Task not found' });
  res.json({ success: true, message: 'Task deleted by Author' });
});

// Author: Add Topic for Any User
app.post('/api/admin/users/:userId/topics', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const { name, subjectName, confidence = 3, status = 'in_progress', priority = 'medium', testAccuracy = 70 } = req.body;

  if (!name || !subjectName) {
    return res.status(400).json({ error: 'Topic name and subject are required' });
  }

  const topicId = crypto.randomUUID();
  const topic = {
    id: topicId,
    userId,
    name: name.trim(),
    subjectName: subjectName.trim(),
    confidence: Number(confidence) || 3,
    status,
    priority,
    testAccuracy: Number(testAccuracy) || 70,
    timesRevised: 1,
  };

  await db.insert('topics', topic);
  res.status(201).json({ success: true, topic });
});

// Author: Update Topic for Any User
app.put('/api/admin/users/:userId/topics/:topicId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, topicId } = req.params;
  const updates = req.body;
  const rawData = db.getRaw();
  const topic = rawData.topics[topicId];

  if (!topic || topic.userId !== userId) {
    return res.status(404).json({ error: 'Topic not found for this user' });
  }

  Object.assign(topic, updates);
  await db.save();
  res.json({ success: true, topic });
});

// Author: Delete Topic for Any User
app.delete('/api/admin/users/:userId/topics/:topicId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, topicId } = req.params;
  const deleted = await db.delete('topics', userId, topicId);
  if (!deleted) return res.status(404).json({ error: 'Topic not found' });
  res.json({ success: true, message: 'Topic deleted by Author' });
});

// Author: Add Note for Any User
app.post('/api/admin/users/:userId/notes', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const { title, subject, content, summary, formulas = [], keyConcepts = [] } = req.body;

  if (!title || !subject || !content) {
    return res.status(400).json({ error: 'Title, subject, and content are required' });
  }

  const noteId = crypto.randomUUID();
  const now = new Date().toISOString();
  const note = {
    id: noteId,
    userId,
    title: title.trim(),
    subject: subject.trim(),
    content: content.trim(),
    summary: summary ? summary.trim() : undefined,
    formulas,
    keyConcepts,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert('notes', note);
  res.status(201).json({ success: true, note });
});

// Author: Update Note for Any User
app.put('/api/admin/users/:userId/notes/:noteId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, noteId } = req.params;
  const updates = req.body;
  const rawData = db.getRaw();
  const note = rawData.notes[noteId];

  if (!note || note.userId !== userId) {
    return res.status(404).json({ error: 'Note not found for this user' });
  }

  Object.assign(note, updates, { updatedAt: new Date().toISOString() });
  await db.save();
  res.json({ success: true, note });
});

// Author: Delete Note for Any User
app.delete('/api/admin/users/:userId/notes/:noteId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, noteId } = req.params;
  const deleted = await db.delete('notes', userId, noteId);
  if (!deleted) return res.status(404).json({ error: 'Note not found' });
  res.json({ success: true, message: 'Note deleted by Author' });
});

// Author: Update Study Plan for Any User
app.put('/api/admin/users/:userId/study-plans/:planId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId, planId } = req.params;
  const rawData = db.getRaw();
  const plan = rawData.studyPlans[planId];

  if (!plan || plan.userId !== userId) {
    return res.status(404).json({ error: 'Study plan not found for this user' });
  }

  Object.assign(plan, req.body);
  await db.save();
  res.json({ success: true, plan });
});

// Author: Create New User Directly
app.post('/api/admin/users/create', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  try {
    const { name, email, password, academicLevel, examName, examDate, targetDailyMinutes } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const rawData = db.getRaw();

    const existing = Object.values(rawData.users).find((u: any) => u.email === normalizedEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await AuthService.hashPassword(password);
    const now = new Date().toISOString();

    const userProfile = {
      id: userId,
      email: normalizedEmail,
      name: name.trim(),
      emailVerified: true,
      twoFactorEnabled: false,
      onboardingCompleted: Boolean(academicLevel),
      academicLevel: academicLevel || 'undergraduate',
      examName: examName || 'General Finals Exam',
      examDate: examDate || new Date(Date.now() + 1000 * 60 * 60 * 24 * 60).toISOString().split('T')[0],
      targetDailyMinutes: Number(targetDailyMinutes) || 120,
      preferredSessionLength: 45,
      confidenceLevel: 3,
      strongSubjects: [],
      weakSubjects: [],
      timezone: 'UTC',
      studyStreak: 1,
      lastStudiedDate: now.split('T')[0],
      createdAt: now,
      updatedAt: now,
    };

    rawData.users[userId] = userProfile;
    rawData.credentials[userId] = { passwordHash, email: normalizedEmail };

    AuthService.logSecurityEvent(userId, 'account_created', req.ip || '', req.headers['user-agent'] || '', 'success', 'Created directly by Author');
    await db.save();

    res.status(201).json({ success: true, user: userProfile, message: 'User created successfully by Author' });
  } catch (err) {
    console.error('Author create user error:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Author: Delete User Account
app.delete('/api/admin/users/:userId', requireAuth, requireAuthor, async (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const rawData = db.getRaw();
  const user = rawData.users[userId];

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (isAuthorEmail(user.email)) {
    return res.status(400).json({ error: 'Cannot delete root author account' });
  }

  delete rawData.users[userId];
  delete rawData.credentials[userId];
  delete rawData.totpSecrets[userId];
  delete rawData.recoveryCodes[userId];

  const collections: Array<keyof typeof rawData> = [
    'exams',
    'subjects',
    'topics',
    'studyPlans',
    'studySessions',
    'tasks',
    'notes',
    'flashcards',
    'practiceTests',
    'testAttempts',
    'aiConversations',
    'notifications',
  ];

  for (const col of collections) {
    await db.deleteByUser(col, userId);
  }

  for (const sId of Object.keys(rawData.securitySessions)) {
    if (rawData.securitySessions[sId].userId === userId) {
      delete rawData.securitySessions[sId];
    }
  }

  await db.save();
  res.json({ success: true, message: `Account for ${user.email} and all records permanently removed.` });
});

// Author: Impersonate / Switch Active User Context
app.post('/api/admin/impersonate/:userId', requireAuth, requireAuthor, (req: AuthenticatedRequest, res) => {
  const { userId } = req.params;
  const rawData = db.getRaw();
  const targetUser = rawData.users[userId];

  if (!targetUser) {
    return res.status(404).json({ error: 'User not found' });
  }

  const impersonationSessionId = crypto.randomUUID();
  const token = AuthService.generateToken({
    userId: targetUser.id,
    email: targetUser.email,
    sessionId: impersonationSessionId,
  });

  AuthService.logSecurityEvent(targetUser.id, 'admin_modification', req.ip || '', req.headers['user-agent'] || '', 'success', `Author (tonnystark943@gmail.com) initiated live session`);

  res.json({
    success: true,
    token,
    user: targetUser,
    message: `Now viewing as ${targetUser.name} (${targetUser.email})`,
  });
});

// -------------------------------------------------------------
// VITE MIDDLEWARE & SERVER STARTUP
// -------------------------------------------------------------

async function startServer() {
  // Ensure seed data on startup
  await ensureSeedData();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mento server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
