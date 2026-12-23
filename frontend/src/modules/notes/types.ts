export type RoleType = "student" | "admin";
export type NoteStatus = "pending" | "approved" | "rejected";

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  department: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface NoteItem {
  id: number;
  topic_name: string;
  subject: string;
  semester: number;
  department: string;
  description: string;
  file_name: string;
  file_ext: string;
  file_size: number;
  uploader_id: string;
  uploader_name: string;
  upload_date: string;
  status: NoteStatus;
  likes_count: number;
  avg_rating: number;
  ratings_count: number;
  is_bookmarked: boolean;
  is_liked: boolean;
  user_rating: number | null;
  reports_count: number;
}

export interface ReportItem {
  id: number;
  note_id: number;
  topic_name: string;
  subject: string;
  reporter_name: string;
  reason: string;
  created_at: string;
}
