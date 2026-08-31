import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { AuthService } from './auth.js';

export const AUTHOR_EMAIL = 'tonnystark943@gmail.com';

export async function ensureSeedData() {
  const rawData = db.getRaw();
  const now = new Date();

  // 1. Ensure Author Account
  let authorUser = Object.values(rawData.users).find(
    (u: any) => u.email && u.email.toLowerCase() === AUTHOR_EMAIL.toLowerCase()
  ) as any;

  const authorPasswordHash = await bcrypt.hash('Mento@prince1', 10);

  if (!authorUser) {
    const authorId = crypto.randomUUID();
    const createdAt = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 30).toISOString();

    authorUser = {
      id: authorId,
      email: AUTHOR_EMAIL.toLowerCase(),
      name: 'Tonny Stark',
      emailVerified: true,
      twoFactorEnabled: false,
      onboardingCompleted: true,
      academicLevel: 'engineering',
      examName: 'Advanced Cognitive AI & Systems',
      examDate: '2026-10-15',
      targetDailyMinutes: 180,
      preferredSessionLength: 60,
      confidenceLevel: 5,
      strongSubjects: ['Quantum Algorithms', 'Neural Networks', 'Embedded Hardware'],
      weakSubjects: ['Computational Economics'],
      timezone: 'America/Los_Angeles',
      studyStreak: 18,
      lastStudiedDate: now.toISOString().split('T')[0],
      createdAt: createdAt,
      updatedAt: now.toISOString(),
      isAuthor: true,
    };

    rawData.users[authorId] = authorUser;
    rawData.credentials[authorId] = { passwordHash: authorPasswordHash, email: AUTHOR_EMAIL.toLowerCase() };

    // Author initial login security event
    rawData.securityEvents.push({
      id: crypto.randomUUID(),
      userId: authorId,
      type: 'login',
      ipAddress: '74.125.210.104',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      timestamp: new Date(now.getTime() - 1000 * 60 * 15).toISOString(),
      status: 'success',
      details: 'Author Root Authorization Active',
    });
  } else {
    authorUser.isAuthor = true;
    // Always sync author password to Mento@prince1 and ensure credentials exist
    rawData.credentials[authorUser.id] = {
      passwordHash: authorPasswordHash,
      email: AUTHOR_EMAIL.toLowerCase(),
    };
  }

  // Clear rate limits for author
  AuthService.clearRateLimit(AUTHOR_EMAIL.toLowerCase());

  // 2. Ensure sample student accounts so author can test inspecting and modifying other people's data
  const existingNonAuthorUsers = Object.values(rawData.users).filter(
    (u: any) => u.email && u.email.toLowerCase() !== AUTHOR_EMAIL.toLowerCase()
  );

  if (existingNonAuthorUsers.length < 3) {
    const sampleStudents = [
      {
        name: 'Sophia Chen',
        email: 'sophia.chen@university.edu',
        academicLevel: 'medical',
        examName: 'USMLE Step 1 / MCAT Prep',
        examDate: '2026-11-20',
        targetDailyMinutes: 150,
        streak: 12,
        twoFactor: true,
        daysAgo: 14,
        ip: '198.51.100.45',
        device: 'MacBook Pro / Safari 17.4',
        lastLoginMinsAgo: 35,
        strong: ['Human Anatomy', 'Pathology'],
        weak: ['Pharmacology'],
      },
      {
        name: 'Marcus Vance',
        email: 'marcus.vance@stanford.edu',
        academicLevel: 'engineering',
        examName: 'GRE Computer Science & Algorithms',
        examDate: '2026-12-05',
        targetDailyMinutes: 120,
        streak: 7,
        twoFactor: false,
        daysAgo: 21,
        ip: '172.56.21.89',
        device: 'Windows 11 / Chrome 127',
        lastLoginMinsAgo: 140,
        strong: ['Data Structures', 'Operating Systems'],
        weak: ['Theory of Computation'],
      },
      {
        name: 'Aria Patel',
        email: 'aria.patel@mit.edu',
        academicLevel: 'undergraduate',
        examName: 'JEE Advanced & Mathematics Olympiad',
        examDate: '2026-09-30',
        targetDailyMinutes: 180,
        streak: 24,
        twoFactor: true,
        daysAgo: 45,
        ip: '142.250.180.14',
        device: 'Ubuntu Linux / Firefox 128',
        lastLoginMinsAgo: 8,
        strong: ['Calculus', 'Electrodynamics'],
        weak: ['Organic Chemistry Mechanisms'],
      },
      {
        name: 'David Kim',
        email: 'david.kim@berkeley.edu',
        academicLevel: 'law',
        examName: 'LSAT Analytical Reasoning',
        examDate: '2026-10-28',
        targetDailyMinutes: 90,
        streak: 4,
        twoFactor: false,
        daysAgo: 10,
        ip: '104.28.19.112',
        device: 'iPad Pro / Chrome iOS',
        lastLoginMinsAgo: 320,
        strong: ['Reading Comprehension'],
        weak: ['Logic Games'],
      },
    ];

    for (const student of sampleStudents) {
      const studentId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash('StudentPass2026!', 10);
      const createdDate = new Date(now.getTime() - 1000 * 60 * 60 * 24 * student.daysAgo).toISOString();
      const lastLoginDate = new Date(now.getTime() - 1000 * 60 * student.lastLoginMinsAgo).toISOString();

      const studentProfile = {
        id: studentId,
        email: student.email.toLowerCase(),
        name: student.name,
        emailVerified: true,
        twoFactorEnabled: student.twoFactor,
        onboardingCompleted: true,
        academicLevel: student.academicLevel,
        examName: student.examName,
        examDate: student.examDate,
        targetDailyMinutes: student.targetDailyMinutes,
        preferredSessionLength: 45,
        confidenceLevel: 3,
        strongSubjects: student.strong,
        weakSubjects: student.weak,
        timezone: 'America/New_York',
        studyStreak: student.streak,
        lastStudiedDate: now.toISOString().split('T')[0],
        createdAt: createdDate,
        updatedAt: lastLoginDate,
      };

      rawData.users[studentId] = studentProfile;
      rawData.credentials[studentId] = { passwordHash, email: student.email.toLowerCase() };

      // Seed 2FA secret if enabled
      if (student.twoFactor) {
        rawData.totpSecrets[studentId] = {
          secret: 'JBSWY3DPEHPK3PXP',
          verified: true,
        };
        const { hashedCodes } = AuthService.generateRecoveryCodes();
        rawData.recoveryCodes[studentId] = hashedCodes;
      }

      // Seed active session
      const sessId = crypto.randomUUID();
      rawData.securitySessions[sessId] = {
        id: sessId,
        userId: studentId,
        tokenHash: crypto.randomBytes(32).toString('hex'),
        deviceName: student.device,
        ipAddress: student.ip,
        userAgent: student.device,
        lastActive: lastLoginDate,
        createdAt: new Date(now.getTime() - 1000 * 60 * 60 * 2).toISOString(),
      };

      // Seed historical login events (Dates & Times)
      // 1. Account Created
      rawData.securityEvents.push({
        id: crypto.randomUUID(),
        userId: studentId,
        type: 'account_created',
        ipAddress: student.ip,
        userAgent: student.device,
        timestamp: createdDate,
        status: 'success',
        details: 'Initial registration and profile activation',
      });

      // 2. Previous Successful Login
      rawData.securityEvents.push({
        id: crypto.randomUUID(),
        userId: studentId,
        type: 'login',
        ipAddress: student.ip,
        userAgent: student.device,
        timestamp: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        status: 'success',
        details: student.twoFactor ? 'Password + 2FA TOTP Verified' : 'Standard Password Login',
      });

      // 3. Most Recent Login
      rawData.securityEvents.push({
        id: crypto.randomUUID(),
        userId: studentId,
        type: 'login',
        ipAddress: student.ip,
        userAgent: student.device,
        timestamp: lastLoginDate,
        status: 'success',
        details: 'Session renewed',
      });

      // 4. Also add a failed attempt for one student to demonstrate failure logging
      if (student.name.includes('Marcus')) {
        rawData.securityEvents.push({
          id: crypto.randomUUID(),
          userId: studentId,
          type: 'login',
          ipAddress: '185.220.101.5',
          userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
          timestamp: new Date(now.getTime() - 1000 * 60 * 60 * 5).toISOString(),
          status: 'failure',
          details: 'Wrong password attempt from unrecognized IP',
        });
      }

      // Seed Subjects & Topics for Student
      const subjId1 = crypto.randomUUID();
      const subjId2 = crypto.randomUUID();

      rawData.subjects[subjId1] = {
        id: subjId1,
        userId: studentId,
        name: student.strong[0] || 'Core Subject A',
        color: '#6366f1',
        targetHours: 40,
        completedHours: 25,
        confidence: 5,
      };

      rawData.subjects[subjId2] = {
        id: subjId2,
        userId: studentId,
        name: student.weak[0] || 'Challenging Subject B',
        color: '#ec4899',
        targetHours: 35,
        completedHours: 8,
        confidence: 2,
      };

      // Seed Topics
      const topic1Id = crypto.randomUUID();
      rawData.topics[topic1Id] = {
        id: topic1Id,
        userId: studentId,
        subjectId: subjId1,
        subjectName: student.strong[0],
        name: `${student.strong[0]} - Foundations & Advanced Analysis`,
        confidence: 5,
        status: 'mastered',
        priority: 'medium',
        timesRevised: 4,
        testAccuracy: 92,
      };

      const topic2Id = crypto.randomUUID();
      rawData.topics[topic2Id] = {
        id: topic2Id,
        userId: studentId,
        subjectId: subjId2,
        subjectName: student.weak[0],
        name: `${student.weak[0]} - Problem Set & Derivations`,
        confidence: 2,
        status: 'weak',
        priority: 'high',
        timesRevised: 1,
        testAccuracy: 48,
      };

      // Seed Tasks
      const taskId1 = crypto.randomUUID();
      rawData.tasks[taskId1] = {
        id: taskId1,
        userId: studentId,
        title: `Complete Chapter 4 Review in ${student.strong[0]}`,
        subject: student.strong[0],
        priority: 'high',
        estimatedMinutes: 45,
        dueDate: now.toISOString().split('T')[0],
        completed: true,
        completedAt: lastLoginDate,
        createdAt: createdDate,
      };

      const taskId2 = crypto.randomUUID();
      rawData.tasks[taskId2] = {
        id: taskId2,
        userId: studentId,
        title: `Solve 20 Diagnostic MCQs for ${student.weak[0]}`,
        subject: student.weak[0],
        priority: 'high',
        estimatedMinutes: 60,
        dueDate: new Date(now.getTime() + 1000 * 60 * 60 * 24).toISOString().split('T')[0],
        completed: false,
        createdAt: createdDate,
      };

      // Seed Notes
      const noteId = crypto.randomUUID();
      rawData.notes[noteId] = {
        id: noteId,
        userId: studentId,
        title: `Comprehensive High-Yield Summary - ${student.strong[0]}`,
        subject: student.strong[0],
        content: `### High-Yield Formula Sheet\n- Primary theorem definition\n- Key derivation rules and boundary conditions\n- Common edge cases on past exams`,
        summary: 'Essential formulas and memory hooks for quick revision.',
        formulas: ['E = mc²', 'F = ma', 'PV = nRT'],
        keyConcepts: ['Boundary Conditions', 'Steady State Equilibrium'],
        createdAt: createdDate,
        updatedAt: lastLoginDate,
      };

      // Seed Study Plan
      const planId = crypto.randomUUID();
      rawData.studyPlans[planId] = {
        id: planId,
        userId: studentId,
        title: `${student.examName} 30-Day Sprint`,
        examName: student.examName,
        examDate: student.examDate,
        dailyStudyMinutes: student.targetDailyMinutes,
        totalDays: 30,
        generatedAt: createdDate,
        summary: 'Adaptive spaced-repetition plan targeting high-yield weakness remediation.',
        days: [
          {
            dayNumber: 1,
            date: now.toISOString().split('T')[0],
            totalMinutes: student.targetDailyMinutes,
            isRestDay: false,
            focusTheme: `Deep Dive in ${student.weak[0]}`,
            sessions: [
              {
                id: crypto.randomUUID(),
                userId: studentId,
                scheduledDate: now.toISOString().split('T')[0],
                title: `Theory Review: ${student.weak[0]}`,
                subject: student.weak[0],
                topic: `${student.weak[0]} - Problem Set & Derivations`,
                durationMinutes: 45,
                type: 'reading',
                completed: false,
              },
              {
                id: crypto.randomUUID(),
                userId: studentId,
                scheduledDate: now.toISOString().split('T')[0],
                title: `Active Recall & Flashcards: ${student.strong[0]}`,
                subject: student.strong[0],
                topic: `${student.strong[0]} - Foundations`,
                durationMinutes: 45,
                type: 'revision',
                completed: true,
                completedAt: lastLoginDate,
              },
            ],
          },
        ],
      };
    }
  }

  await db.save();
}
