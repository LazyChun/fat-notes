export interface Group {
  id: string;
  name: string;
  description: string;
  join_type: "apply" | "invite" | "free";
  application_status?: "applied" | "applicable" | string;
  creator_id: string;
  member_count: number;
  current_user_role?: string;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  id?: string;
  user_id?: string;
  username?: string;
  email?: string;
  invite_status?: "invited" | "invitable" | string;
  role?: string;
  joined_at?: string;
  created_at?: string;
  user?: Record<string, unknown>;
  [key: string]: unknown;
}
