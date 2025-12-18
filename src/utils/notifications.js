// Notification utility functions
import supabase from '../supabase';

/**
 * Create a notification for a user
 * @param {string} userId - The user ID to notify
 * @param {string} type - Notification type (e.g., 'gig_attendance', 'new_message', 'application_accepted')
 * @param {string} content - Notification message
 * @param {string} relatedId - Related entity ID (gig_id, message_id, etc.)
 * @param {string} actionUrl - URL to navigate to when clicked
 * @param {string} priority - Priority level: 'low', 'normal', 'high', 'urgent'
 * @returns {Promise<boolean>} - Success status
 */
export async function createNotification({
  userId,
  type,
  content,
  relatedId = null,
  actionUrl = null,
  priority = 'normal',
  metadata = {}
}) {
  try {
    // Check if user has notifications enabled for this type
    const { data: settings, error: settingsError } = await supabase
      .from('notification_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    // If settings don't exist, create with defaults (all enabled)
    // Otherwise, check if this type is disabled
    if (!settingsError && settings) {
      // Map notification types to settings
      const typeToSetting = {
        gig_attendance: 'gig_applications',
        gig_created: 'gig_updates',
        gig_updated: 'gig_updates',
        application_received: 'gig_applications',
        application_accepted: 'gig_applications',
        application_rejected: 'gig_applications',
        new_message: 'new_messages',
        message_received: 'new_messages',
        new_follower: 'new_followers',
        review_received: 'review_notifications',
        payment_received: 'payment_notifications',
        payment_sent: 'payment_notifications',
        marketplace_inquiry: 'marketplace_notifications',
        marketplace_purchase: 'marketplace_notifications',
        user_registered: 'system_updates',
        onboarding_step_completed: 'system_updates',
        onboarding_completed: 'system_updates',
        system_update: 'system_updates',
        content_message: 'system_updates',
      };

      const settingKey = typeToSetting[type];
      
      // If user has disabled this type of notification, don't create it
      if (settingKey && settings[settingKey] === false) {
        return false;
      }
    }

    const { error } = await supabase
      .from('notifications')
      .insert([
        {
          user_id: userId,
          type,
          content,
          related_id: relatedId,
          action_url: actionUrl,
          priority,
          metadata,
          is_read: false,
        },
      ]);

    if (error) {
      console.error('Error creating notification:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('Error in createNotification:', err);
    return false;
  }
}

/**
 * Create notifications for multiple users
 */
export async function createNotificationsForUsers(notifications) {
  try {
    const { error } = await supabase
      .from('notifications')
      .insert(notifications);

    if (error) {
      console.error('Error creating notifications:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('Error in createNotificationsForUsers:', err);
    return false;
  }
}

