// Live "something changed" events from the server, and which cached answers each one makes stale.
// An event carries no data: the screen simply asks the API again (the API checks permissions).
// The event names must match server/constants/socketEvents.js (the projects share no code).
// To react to a new event, add one line here.

export const REALTIME_REFETCH = {
  // My own account changed: name, picture, account type.
  'me.changed': [['auth']],
  // The list of users changed.
  'users.changed': [['users']],
  // An account type or its permissions changed: my menu and rights may differ now.
  'permissions.changed': [['auth'], ['roles'], ['users']],
  // An account (customer company) was added, changed or deleted.
  'accounts.changed': [['accounts']],
  // A contact (a person at a customer company) was added, changed or deleted.
  'contacts.changed': [['contacts']],
  // A plant or one of its machines was added, changed or deleted.
  'plants.changed': [['plants']],
  // A lead was added, changed, moved to another stage, reassigned or deleted.
  'opportunities.changed': [['opportunities'], ['dashboard'], ['search']],
  // Something was added to a timeline, or a note was changed or removed.
  'activities.changed': [['timeline']],
  // My notifications changed: a new one, or some were read.
  'notifications.changed': [['notifications']],
  // A task was added, changed, completed or deleted.
  'tasks.changed': [['tasks'], ['dashboard'], ['search']],
  // A call started, moved on or ended, its outcome was set, or the call settings changed.
  'calls.changed': [['calls']],
  // Customer mail was read from a mailbox, or one was sent.
  'emails.changed': [['emails'], ['timeline']],
  // A WhatsApp message came or went, its status moved, or a chat was read, assigned or linked.
  'whatsapp.changed': [['whatsapp'], ['timeline']],
  // A meeting was planned, changed, closed, or taken over from Google Calendar.
  'meetings.changed': [['meetings'], ['timeline']],
  // A part of a meeting transcript was read or corrected, or a recording started or stopped.
  'meeting-transcripts.changed': [['meetings', 'transcript']],
  // A bulk sending was made, started, stopped, or handled its next person.
  'campaigns.changed': [['campaigns'], ['bundles']],
  // An inbound lead arrived or was processed, or a lead form or the assignment rule changed.
  'inbound-leads.changed': [['inbound-leads']],
  // A tag was added, renamed, merged or deleted: reload the tags and the records that show them.
  'tags.changed': [['tags'], ['accounts'], ['contacts'], ['opportunities']],
  // An import of mine moved on (progress, finished, undone).
  'imports.changed': [['imports']],
  // A list in Settings changed (statuses, stages, categories): reload the lists and the records
  // that show their names.
  'status-lists.changed': [['status-lists'], ['accounts'], ['opportunities'], ['data-room']],
  // The investor data room changed: content, settings, an investor or their reading.
  'data-room.changed': [['data-room']],
  // The product name or company name changed.
  'branding.changed': [['branding']],
};
