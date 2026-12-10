export const DISCUSSION_CATEGORIES = [
  'Unsupported Diseases',
  'Multiple Disease Combinations',
  'Model Errors',
  'AI Prediction Issues',
  'Suggestions for Improvement',
  'General Discussions',
] as const;

export type DiscussionCategory = (typeof DISCUSSION_CATEGORIES)[number];
export type ConditionSeen = 'COVID-19' | 'Pneumonia' | 'TB' | 'Other';
export type ContentReportReason =
  | 'Contains patient information'
  | 'Inappropriate'
  | 'Spam'
  | 'Misinformation'
  | 'Other';

export type DiscussionAuthor = {
  id: string;
  fullName: string;
  username: string;
  role: string;
  designation: string;
  verificationStatus: 'unverified' | 'verified_doctor' | 'verified_nurse';
  avatarUrl: string | null;
};

export type DiscussionComment = {
  id: string;
  postId: string;
  authorId: string | null;
  parentCommentId: string | null;
  body: string;
  createdAt: string;
  author: DiscussionAuthor | null;
};

export type DiscussionPost = {
  id: string;
  authorId: string | null;
  title: string;
  category: DiscussionCategory;
  conditionSeen: ConditionSeen | null;
  extraDisease: string | null;
  combinationTag: string | null;
  body: string;
  hidden: boolean;
  pinned: boolean;
  importantLimitation: boolean;
  confirmationCount: number;
  helpfulCount: number;
  createdAt: string;
  author: DiscussionAuthor | null;
  comments: DiscussionComment[];
  confirmedByMe: boolean;
  helpfulByMe: boolean;
};

export type DiscussionTrendItem = { postId: string; title: string; count: number };
export type ReportedCombinationTrend = { tag: string; reportCount: number };
export type DiscussionTrending = {
  mostDiscussed: DiscussionTrendItem[];
  mostUpvoted: DiscussionTrendItem[];
  mostConfirmed: DiscussionTrendItem[];
  frequentlyReportedCombinations: ReportedCombinationTrend[];
};
