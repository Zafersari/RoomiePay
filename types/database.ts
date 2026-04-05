/**
 * types/database.ts
 * TypeScript interfaces matching the Supabase database schema.
 * Keep these in sync with your Supabase table definitions.
 */

/** Represents a user profile stored in the `users` table. */
export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
}

/** Represents a roommate / family group stored in the `groups` table. */
export interface Group {
  id: string;
  name: string;
  invite_code: string;
  created_at: string; // ISO-8601 timestamp
}

/** Join table linking users to groups (`group_members`). */
export interface GroupMember {
  group_id: string;
  user_id: string;
  joined_at: string; // ISO-8601 timestamp
}

/**
 * A guest member who joined a group without registering.
 * Stored in the `guest_members` table.
 * Guests can only view group expenses — they cannot add, edit, or delete.
 */
export interface GuestMember {
  id: string;
  group_id: string;
  display_name: string;
  created_at: string; // ISO-8601 timestamp
}

/** Stores Expo Push Tokens for each user's device (`push_tokens` table). */
export interface PushToken {
  id: string;
  user_id: string;
  token: string; // Expo push token e.g. "ExponentPushToken[xxx]"
  created_at: string; // ISO-8601 timestamp
}

/** A single shared expense stored in the `expenses` table. */
export interface Expense {
  id: string;
  group_id: string;
  paid_by: string; // references User.id
  amount: number;
  currency: string; // 'TRY' | 'USD' | 'EUR'
  description: string;
  created_at: string; // ISO-8601 timestamp
}
