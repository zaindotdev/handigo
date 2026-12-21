# Handigo TODO

## After the first release

### Reliability and continuity

- [ ] **Background notifications and event delivery:** Deliver message, service-request, offer, job, dispute, and account notifications while the mobile app is backgrounded or terminated. Opening a notification must deep-link to the relevant screen, refresh server state, reconcile events missed while offline, prevent duplicate notifications, and preserve read/unread status across reconnects.
- [ ] **Customized notifications:** Add event-specific titles, copy, icons, sounds, channels, grouping, and actions.
- [ ] **Offline outbox and automatic retry:** Immediately display pending messages, offers, and service requests, persist them locally, and retry safely when connectivity returns without creating duplicates.
- [ ] **Draft preservation:** Autosave unfinished service requests, offers, profile edits, and chat attachments and restore them after navigation, app restarts, or crashes.
- [ ] **Optimistic feedback:** Reflect send, accept, edit, and delete actions immediately while clearly distinguishing pending, successful, and failed operations.
- [ ] **Connection status and reconciliation:** Show a compact offline/reconnecting state, restore socket subscriptions after reconnecting, and reconcile missed or stale events against the API.

### Core service experience

- [ ] **Consistent job timeline:** Present the same lifecycle across customer, technician, admin, web, and mobile: Awaiting offers, Offer accepted, Scheduled, In progress, Awaiting confirmation, Completed, Cancelled, or Disputed.
- [ ] **Undo destructive actions:** Provide a short undo window where safe and require clear confirmation for irreversible request, offer, address, account, conversation, and job actions.
- [ ] **Price clarity:** Before offer acceptance, display labor, materials, fees, total cost, schedule, offer expiration, warranty, and cancellation terms in one review screen.
- [ ] **Trust and safety:** Make verification level, ratings, completed jobs, response time, warranty, reporting, blocking, emergency guidance, and dispute entry points easy to find.
- [ ] **Contextual permissions:** Explain the benefit immediately before requesting location, camera, photo-library, and notification permissions; provide a manual fallback after denial.

### Feedback and discoverability

- [ ] **Progressive loading:** Use skeleton layouts, cached content, and inline refresh indicators instead of blank screens or blocking full-page spinners.
- [ ] **Helpful empty states:** Give every empty list a short explanation and a relevant CTA, such as Post your first request, Find available work, or Start a conversation.
- [ ] **In-app notification center:** Preserve alert history with read/unread state, filters, bulk marking, deep links, and pagination so dismissed system notifications remain accessible.
- [ ] **Release feedback channel:** Add lightweight issue reporting with an optional screenshot, description, app version, device information, and non-sensitive diagnostic ID.

### Accessibility and polish

- [ ] **Accessibility audit:** Support dynamic text, screen readers, descriptive labels, sufficient contrast, reduced motion, large touch targets, and status indicators that do not rely on color alone.
- [ ] **Cross-platform interaction consistency:** Keep terminology, validation, status colors, confirmation patterns, navigation behavior, and core actions consistent across web, Android, and iOS while retaining native platform behavior.

### Product experience and release readiness

- [ ] **Next-action dashboard:** Surface the most important pending action for each role, such as reviewing offers, confirming completion, submitting verification, or responding to a dispute.
- [ ] **Offer comparison:** Let customers compare price, schedule, rating, completed jobs, warranty, response time, and offer expiration side by side.
- [ ] **Guided request creation:** Use a short category-aware flow with relevant questions, photo guidance, visible progress, draft recovery, and a final review step.
- [ ] **Technician availability controls:** Add working hours, unavailable dates, service radius, job-capacity limits, and a pause-new-work setting.
- [ ] **Scheduling and rescheduling:** Add calendar selection, timezone-safe dates, reminders, conflict detection, and confirmation by both participants.
- [ ] **Arrival and ETA updates:** Provide On my way, Arrived, and Running late states with optional, time-limited location sharing.
- [ ] **Scope-change approval:** Require a revised offer and explicit customer approval when price, work scope, materials, or schedule changes after acceptance.
- [ ] **Offer and contract history:** Preserve immutable accepted terms, revisions, approvals, completion evidence, and timestamps for both participants and administrators.
- [ ] **Completion checklist:** Capture before/after photos, technician notes, customer confirmation, warranty information, and the dispute deadline.
- [ ] **Cancellation and rescheduling flow:** Explain consequences, collect structured reasons, notify affected participants, and update availability safely.
- [ ] **Smart search and saved filters:** Add suggestions, recent searches, saved categories, reusable filters, and a clear-search-history control.
- [ ] **Contextual product education:** Replace long tutorials with optional role-specific tips shown near a feature when it is first used.
- [ ] **Session convenience and security:** Add biometric unlock, clear session-expiry recovery, active-device management, and log-out-all-devices support.
- [ ] **Localization readiness:** Centralize copy and support localized currency, phone numbers, dates, timezones, addresses, pluralization, and right-to-left layouts.
- [ ] **Responsive device coverage:** Test keyboards, safe areas, landscape, tablets, foldables, display cutouts, font scaling, and Android navigation modes.
- [ ] **Interaction feedback:** Add restrained haptics and reduced-motion-aware animations for messages, offers, job transitions, completion, and failures.
- [ ] **Support case tracking:** Give support requests a reference number, status, expected response time, attachments, and conversation history.
- [ ] **Account privacy controls:** Add data export, deletion progress, blocked-user management, connected social accounts, and active-session controls.
- [ ] **Updates and maintenance:** Add optional and required update screens, maintenance notices, minimum supported versions, and graceful degraded-mode messaging.
- [ ] **Privacy-conscious product analytics:** Measure abandonment and failures across registration, onboarding, request posting, offer submission, messaging, and completion without collecting unnecessary personal data.
