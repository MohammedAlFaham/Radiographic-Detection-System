export type AdminActionResult =
  | { success: true; message: string }
  | { success: false; message: string };

export type AdminUser = {
  user_id: string;
  full_name: string;
  username: string;
  email: string | null;
  phone: string | null;
  registration_number: string | null;
  role: string;
  designation: string;
  hospital: string;
  city: string;
  state: string;
  verification_status: string;
  suspended: boolean;
  is_admin: boolean;
  avatar_path: string | null;
  created_at: string;
};

export type AdminArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: 'AI Limitations' | 'Disease Combinations' | 'Model Information' | 'Responsible Use of AI';
  read_time_minutes: number;
  published: boolean;
  created_at: string;
  updated_at: string;
};
