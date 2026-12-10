/** Hall of Fame types shared by the API, Platform and Admin (see docs/prd/hall-of-fame.md). */

/** A Success Story waits for review until an admin approves or rejects it. */
export type SuccessStoryStatus = "pending" | "approved" | "rejected";

/** An approved Success Story, as everyone sees it on the Hall of Fame. */
export interface PublicSuccessStory {
  id: string;
  name: string;
  photoUrl: string | null;
  title: string;
  story: string;
  link: string | null;
  approvedAt: string;
}

/** A Success Story as admins see it when reviewing. */
export interface AdminSuccessStory {
  id: string;
  name: string;
  email: string;
  photoUrl: string | null;
  title: string;
  story: string;
  link: string | null;
  status: SuccessStoryStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

/** What a logged-in learner sends to share a Success Story. */
export interface SubmitSuccessStoryRequest {
  title: string;
  story: string;
  link?: string;
}

/** Someone whose work was merged into one of TBE's public GitHub repositories. */
export interface CodeContributor {
  login: string;
  avatarUrl: string;
  profileUrl: string;
  contributions: number;
}

export interface CodeContributorsResponse {
  contributors: CodeContributor[];
  repositoryCount: number;
  refreshedAt: string;
}
