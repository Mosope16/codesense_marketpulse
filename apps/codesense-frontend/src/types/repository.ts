export type Repository = {
  id: string;
  name: string;
  owner: string;
  description?: string | null;
  defaultBranch: string;
  visibility: 'public' | 'private';
  lastActivity: string;
  automatedReviews: boolean;
  reviewConfigStatus: 'configured' | 'not-configured' | 'error';
  url: string;
};
