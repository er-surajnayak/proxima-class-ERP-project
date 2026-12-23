export type RoleType = "student" | "admin";

export interface StudentUser {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  department: string;
  semester?: number | null;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: StudentUser;
}

export interface StudentNote {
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
  status: "pending" | "approved" | "rejected";
}
