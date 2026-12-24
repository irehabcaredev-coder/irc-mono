/** How each post status is written for the admin, and in what order the queues are worked */
export const STATUS = {
  NEEDS_VERIFICATION: { label: 'Prices to verify', tone: 'warning', hint: 'Has a price nobody has verified yet' },
  IN_REVIEW: { label: 'Ready to review', tone: 'info', hint: 'Waiting for approval' },
  DRAFT: { label: 'Draft', tone: 'neutral', hint: 'Not finished' },
  SCHEDULED: { label: 'Scheduled', tone: 'success', hint: 'Will go live at its publish time' },
  PUBLISHED: { label: 'Published', tone: 'success', hint: 'Live on the site' },
  ARCHIVED: { label: 'Archived', tone: 'neutral', hint: 'Removed from the site' },
}

export const STATUS_ORDER = ['NEEDS_VERIFICATION', 'IN_REVIEW', 'DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']
