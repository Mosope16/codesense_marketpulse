export type ReviewRuleSeverity = 'critical' | 'warning' | 'info';
export type ReviewRuleCategory = 'Security' | 'Performance' | 'Bugs' | 'Style';

export type ReviewRule = {
  id: string;
  name: string;
  category: ReviewRuleCategory;
  severity: ReviewRuleSeverity;
  enabled: boolean;
  description: string;
  prompt: string;
};
