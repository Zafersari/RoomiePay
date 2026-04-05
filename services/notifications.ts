/**
 * services/notifications.ts
 * Sends push notifications via Expo's Push API to all members of a group
 * (except the sender) when a new expense is added.
 *
 * This is called client-side from `add-expense.tsx` after a successful insert.
 * It fetches group members, looks up their Expo push tokens, and POSTs to
 * Expo's push endpoint. Fire-and-forget: errors are logged but not thrown,
 * so failure to send notifications never blocks the user.
 */

import { supabase } from './supabase';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

/**
 * Sends a push notification to all members of a group except the sender.
 *
 * @param groupId      The ID of the group the expense was added to
 * @param senderId     The ID of the user who added the expense
 * @param amount       The amount of the expense
 * @param description  The description of the expense
 */
export async function sendExpenseNotification(
  groupId: string,
  senderId: string,
  amount: number,
  description: string
): Promise<void> {
  try {
    /* ---- 1. Get all OTHER members of the group (not the sender) ---- */
    const { data: members, error: membersError } = await supabase
      .from('group_members')
      .select('user_id')
      .eq('group_id', groupId)
      .neq('user_id', senderId);

    if (membersError) {
      console.error('Error fetching group members:', membersError.message);
      return;
    }

    if (!members || members.length === 0) {
      // No other members in the group — nothing to do
      return;
    }

    const memberIds = members.map((m) => m.user_id);

    /* ---- 2. Get the Expo push tokens for those members ---- */
    const { data: pushTokens, error: tokensError } = await supabase
      .from('push_tokens')
      .select('token')
      .in('user_id', memberIds);

    if (tokensError) {
      console.error('Error fetching push tokens:', tokensError.message);
      return;
    }

    if (!pushTokens || pushTokens.length === 0) {
      // No one has a registered push token — skip
      return;
    }

    // De-duplicate tokens and filter out anything that's not a valid Expo token
    const tokens = Array.from(
      new Set(
        pushTokens
          .map((pt) => pt.token)
          .filter(
            (t): t is string =>
              typeof t === 'string' &&
              (t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['))
          )
      )
    );

    if (tokens.length === 0) return;

    /* ---- 3. Fetch sender name + group name for a nicer message ---- */
    const [{ data: senderRow }, { data: groupRow }] = await Promise.all([
      supabase
        .from('users')
        .select('full_name, email')
        .eq('id', senderId)
        .maybeSingle(),
      supabase.from('groups').select('name').eq('id', groupId).maybeSingle(),
    ]);

    // Prefer full_name, then the local part of the email, then a generic label
    const senderName =
      (senderRow?.full_name && senderRow.full_name.trim()) ||
      (senderRow?.email ? senderRow.email.split('@')[0] : null) ||
      'Bir grup üyesi';

    const groupName = groupRow?.name ?? 'gruba';

    /* ---- 4. Build and send the push message(s) ---- */
    // Expo's push API accepts either a single message object or an array.
    // We send one message per token so that each recipient gets a clean
    // receipt and so that invalid tokens don't poison the whole batch.
    const messages = tokens.map((token) => ({
      to: token,
      sound: 'default' as const,
      title: `💸 ${groupName} — Yeni Harcama`,
      body: `${senderName}: ${description} ($${amount.toFixed(2)})`,
      data: {
        type: 'new_expense',
        groupId,
        senderId,
        amount,
        description,
      },
      // Prioritize delivery on Android
      priority: 'high' as const,
      channelId: 'default',
    }));

    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(
        'Expo push API returned non-OK status:',
        response.status,
        errText
      );
      return;
    }

    // Optionally: parse the response to check individual ticket statuses.
    // Expo returns an array of tickets with `status: "ok" | "error"` each.
    try {
      const json = await response.json();
      if (json?.data && Array.isArray(json.data)) {
        const errors = json.data.filter(
          (ticket: any) => ticket?.status === 'error'
        );
        if (errors.length > 0) {
          console.warn('Some push notifications failed:', errors);
        }
      }
    } catch {
      // Non-fatal — ignore parse errors
    }
  } catch (error) {
    console.error('Unexpected error sending push notification:', error);
  }
}
