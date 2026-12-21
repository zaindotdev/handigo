export interface ServiceRequestCreatedEvent {
  serviceRequestId: string;
  serviceId: string;
  customerId: string;

  latitude: number;
  longitude: number;

  urgencyLevel: "LOW" | "MEDIUM" | "HIGH";
  radiusKm: number;
}

export interface ServiceRequestChangedEvent {
  serviceRequestId: string;
  customerId: string;
  recipientUserIds: string[];
}

export interface BidCreatedEvent {
  bidId: string;
  serviceRequestId: string;
  technicianId: string;
  technicianUserId: string;
  customerId: string;
  customerUserId: string;
}

export interface BidUpdatedEvent {
  bidId: string;
  technicianId: string;
  technicianUserId: string;
  serviceRequestId: string;
  customerId: string;
  customerUserId: string;
}

export interface BidAcceptedEvent {
  bidId: string;
  serviceRequestId: string;
  technicianId: string;
  technicianUserId: string;
  customerId: string;
  customerUserId: string;
}

export interface BidRejectedEvent {
  bidId: string;
  serviceRequestId: string;
  technicianId: string;
  technicianUserId: string;
  customerId: string;
  customerUserId: string;
}

export interface BidDeletedEvent {
  bidId: string;
  serviceRequestId: string;
  technicianId: string;
  technicianUserId: string;
  customerId: string;
  customerUserId: string;
}

export interface MessageCreatedEvent {
  messageId: string;
  conversationId: string;
  content: string;
  createdAt: string; // ISO string
  senderId: string;
  recipientIds: string[]; // every other active participant, not just one
  attachments: MessageAttachmentEvent[];
}

export interface MessageAttachmentEvent {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface MessageStatusEvent {
  messageIds: string[];
  conversationId: string;
  senderId: string;
  recipientId: string;
  status: "DELIVERED" | "READ";
  occurredAt: string;
}

export interface JobStatusEvent {
  serviceRequestId: string;
  contractId: string;
  customerUserId: string;
  technicianUserId: string;
  occurredAt: string;
}

export interface NotificationCreatedEvent {
  notificationId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  createdAt: string;
}

export interface ConversationUpdatedEvent {
  userId: string;
  conversationId: string;
  action: "READ" | "UNREAD" | "PINNED" | "UNPINNED" | "CLEARED";
  pinnedAt: string | null;
  clearedAt: string | null;
  lastReadAt: string | null;
  markedUnread: boolean;
  updatedAt: string;
}

export interface HandigoEvents {
  "service-request.created": ServiceRequestCreatedEvent;
  "service-request.updated": ServiceRequestChangedEvent;
  "service-request.deleted": ServiceRequestChangedEvent;
  "bid.created": BidCreatedEvent;
  "bid.updated": BidUpdatedEvent;
  "bid.accepted": BidAcceptedEvent;
  "bid.rejected": BidRejectedEvent;
  "bid.deleted": BidDeletedEvent;
  "message.created": MessageCreatedEvent;
  "message.status": MessageStatusEvent;
  "conversation.updated": ConversationUpdatedEvent;
  "job.completion-requested": JobStatusEvent;
  "job.completion-rejected": JobStatusEvent;
  "job.completed": JobStatusEvent;
  "notification.created": NotificationCreatedEvent;
}
