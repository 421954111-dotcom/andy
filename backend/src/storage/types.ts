export type UserRole = "SALES" | "ADMIN";

export type User = {
  id: string;
  identifier: string;
  displayName?: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string; // ISO
};

export type Lead = {
  id: string;
  name: string;
  legalRep?: string;
  code?: string;
  region?: string;
  shareholders?: string;
  score: number;

  assignedToUserId?: string;
  assignedAt?: string; // ISO

  createdAt: string; // ISO
};

export type Event = {
  id: string;
  ownerUserId: string;

  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:mm
  customer: string;
  profile: string;
  score: number;

  leadId?: string;

  createdAt: string; // ISO
};

export type TrackingLink = {
  id: string;
  token: string;
  createdByUserId: string;
  documentName: string;
  leadId?: string;
  createdAt: string; // ISO
};

export type TrackingOpen = {
  id: string;
  trackingLinkId: string;
  openedAt: string; // ISO
  triggeredAt?: string; // ISO
};

export type AiExtraction = {
  id: string;
  ownerUserId: string;
  inputText: string;
  budget: string;
  painPoints: string;
  nextStep: string;
  createdEventId?: string;
  createdAt: string; // ISO
};

export type DB = {
  users: User[];
  leads: Lead[];
  events: Event[];
  trackingLinks: TrackingLink[];
  trackingOpens: TrackingOpen[];
  aiExtractions: AiExtraction[];
};

