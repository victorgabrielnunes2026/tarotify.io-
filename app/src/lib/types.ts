export type Service = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  question_limit: number;
  active: boolean;
  emergency_enabled?: boolean;
  duration_minutes: number;
  category?: string | null;
  display_order?: number;
  featured?: boolean | null;
  image_path?: string | null;
  consultation_instructions?: string;
};
