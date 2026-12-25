import { type Model, model, models, Schema } from "mongoose";

import {
  COMPANY_TYPES,
  DATABASE_MODELS,
  DSA_TOPICS,
  GOAL_TYPES,
  INTERVIEW_CATEGORIES,
  PLATFORM_USAGE,
  USER_ROLE,
  WORK_DOMAIN,
} from "@/lib/constants";
import type { UserModel } from "@/lib/interfaces";

const PrepYatraSchema = new Schema({
  pyOnboarded: {
    type: Boolean,
    default: false,
  },

  experienceLevel: {
    type: String,
  },
  workDomain: {
    type: String,
    enum: WORK_DOMAIN,
  },
  goal: {
    type: String,
    enum: GOAL_TYPES,
    required: [true, "Goal is required"],
  },
  targetCompanies: {
    type: [String],
    enum: COMPANY_TYPES,
    default: [],
  },
  preferences: {
    interviewCategories: {
      type: [String],
      enum: INTERVIEW_CATEGORIES,
      default: [],
    },
    focusAreas: {
      type: [String],
      default: [],
    },
  },
  prepLog: {
    currentStreak: {
      type: Number,
      default: 0,
    },
    longestStreak: {
      type: Number,
      default: 0,
    },
    lastLoggedDate: {
      type: Date,
    },
    totalLogs: {
      type: Number,
      default: 0,
    },
  },
});

const OncampusSchema = new Schema({
  onboardingCompleted: {
    type: Boolean,
    default: false,
  },
  experienceLevel: {
    type: String,
    default: "Fresher (0-1 yr)",
  },
  duration: {
    type: String,
    enum: ["1Month", "3Months", "6Months", "1Year"],
  },
  offCampus: {
    type: Boolean,
    default: false,
  },
});

const TechYatraSchema = new Schema({
  tyOnboarded: {
    type: Boolean,
    default: false,
  },
  focus: {
    type: String,
  },
});

const ResumeYatraSchema = new Schema({
  ryOnboarded: {
    type: Boolean,
    default: false,
  },
  experienceBand: {
    type: String,
  },
});

const DSAYatraSchema = new Schema({
  dyOnboarded: {
    type: Boolean,
    default: false,
  },
  experienceLevel: {
    type: String,
  },
  timeline: {
    type: String,
  },
  target: {
    type: String,
  },
  preferredLanguage: {
    type: String,
  },
  targetTopics: {
    type: [String],
    enum: DSA_TOPICS,
    default: [],
  },
  progress: {
    completedQuestionIds: {
      type: [String],
      default: [],
    },
    todayStats: {
      date: {
        type: String,
      },
      solvedCount: {
        type: Number,
        default: 0,
      },
    },
  },
});

const UserSchema: Schema<UserModel> = new Schema(
  {
    name: {
      type: String,
      required: [true, "name is required"],
    },
    userName: {
      type: String,
    },
    email: {
      type: String,
      required: [true, "email is required"],
      unique: true,
    },
    image: {
      type: String,
    },
    provider: {
      type: String,
    },
    providerAccountId: {
      type: String,
    },
    isOnboarded: {
      type: Boolean,
      default: false,
    },
    /** Referral Code (`TBE-XXXX`); sparse so learners without one don't collide. */
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    occupation: {
      type: String,
      enum: USER_ROLE,
    },
    purpose: {
      type: [String],
      enum: PLATFORM_USAGE,
    },
    contactNo: {
      type: String,
    },
    linkedInUrl: {
      type: String,
    },
    githubUrl: {
      type: String,
    },
    leetCodeUrl: {
      type: String,
    },
    codeforcesUrl: {
      type: String,
    },
    location: {
      type: String,
    },
    headline: {
      type: String,
    },
    aboutMe: {
      type: String,
    },
    userSkills: {
      type: [String],
      default: [],
    },
    userSkillsLastUpdated: {
      type: Date,
      default: null,
    },
    from: {
      type: String,
      enum: [
        "webapp", // From main webapp
        "prepyatra", // From PrepYatra platform
        "dsayatra", // From DSAYatra platform
        "quiz", // From quiz app
        "techyatra",
        "resumeyatra",
        "direct", // Direct onboarding (existing users)
      ],
      default: "direct",
    },
    prepYatra: PrepYatraSchema,
    dsaYatra: DSAYatraSchema,
    oncampus: OncampusSchema,
    techYatra: TechYatraSchema,
    resumeYatra: ResumeYatraSchema,
    /** Leaderboard Visibility, email preference and admin Leaderboard Exclusion (see CONTEXT.md) */
    leaderboard: {
      visible: { type: Boolean, default: true },
      emails: { type: Boolean, default: true },
      excluded: { type: Boolean, default: false },
    },
    /** Learner Email Preferences (see CONTEXT.md). No defaults: a missing value means "on". */
    emailPreferences: {
      completionEmails: { type: Boolean },
      dailyNudges: { type: Boolean },
      communityInvites: { type: Boolean },
    },
  },
  { timestamps: true },
);

// Leaderboard Reader looks up the (small) set of hidden/excluded learners.
UserSchema.index(
  { "leaderboard.visible": 1 },
  { partialFilterExpression: { "leaderboard.visible": false } },
);
UserSchema.index(
  { "leaderboard.excluded": 1 },
  { partialFilterExpression: { "leaderboard.excluded": true } },
);

const User: Model<UserModel> =
  models?.User || model<UserModel>(DATABASE_MODELS.USER, UserSchema);

export default User;
