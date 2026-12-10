export type NotificationType =
  | 'comment_on_post'
  | 'reply_to_comment'
  | 'post_confirmation'
  | 'high_risk_blind_spot'
  | 'error_report_status'
  | 'important_model_limitation';

export type PortalNotification = {
  id: string;
  type: NotificationType;
  link: string;
  is_read: boolean;
  created_at: string;
};

export function safeNotificationHref(link: string): string {
  // Migrations 002/003 originally stored /portal/discussions/<uuid>.
  // The discussion feed renders individual posts as hash-addressable cards.
  const legacyDiscussion = link.match(/^\/portal\/discussions\/([0-9a-f-]{36})$/i);
  if (legacyDiscussion) return `/portal/discussions#${legacyDiscussion[1]}`;
  const discussionHash = link.match(/^\/portal\/discussions#([0-9a-f-]{36})$/i);
  if (discussionHash) return `/portal/discussions#${discussionHash[1]}`;
  if (link === '/portal/my-reports') return link;
  return '/portal/notifications';
}

export function notificationMessageKey(type: NotificationType): string {
  const keys: Record<NotificationType, string> = {
    comment_on_post: 'notifications.message.commentOnPost',
    reply_to_comment: 'notifications.message.replyToComment',
    post_confirmation: 'notifications.message.confirmation',
    high_risk_blind_spot: 'notifications.message.highRisk',
    error_report_status: 'notifications.message.reportStatus',
    important_model_limitation: 'notifications.message.importantLimitation',
  };
  return keys[type];
}
