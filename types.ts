export type Service = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  question_limit: number;
  active: boolean;
  duration_minutes: number;
};
