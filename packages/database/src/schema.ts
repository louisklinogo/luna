import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const workspaceRole = pgEnum("workspace_role", ["owner", "admin", "member"]);
export const workspaceInvitationRole = pgEnum("workspace_invitation_role", ["owner", "manager"]);
export const conversationStatus = pgEnum("conversation_status", ["open", "waiting", "closed"]);
export const messageDirection = pgEnum("message_direction", ["inbound", "outbound"]);
export const bookingStatus = pgEnum("booking_status", ["requested", "confirmed", "cancelled", "completed"]);
export const whatsappConnectionStatus = pgEnum("whatsapp_connection_status", [
  "disconnected",
  "connecting",
  "pairing",
  "connected",
  "error",
]);
export const catalogItemKind = pgEnum("catalog_item_kind", ["product", "service"]);
export const catalogAvailability = pgEnum("catalog_availability", [
  "in_stock",
  "low_stock",
  "out_of_stock",
  "made_to_order",
]);
export const catalogItemStatus = pgEnum("catalog_item_status", ["active", "hidden", "archived"]);

export const staffChannelProvider = pgEnum("staff_channel_provider", ["telegram"]);
export const availabilityBlockKind = pgEnum("availability_block_kind", [
  "unavailable",
  "fitting_window",
  "travel",
  "production_focus",
]);
export const taskStatus = pgEnum("task_status", ["open", "in_progress", "done", "cancelled"]);
export const taskPriority = pgEnum("task_priority", ["low", "normal", "high", "urgent"]);
export const measurementCaptureMode = pgEnum("measurement_capture_mode", [
  "in_person",
  "virtual",
  "notion_import",
]);
export const orderKind = pgEnum("order_kind", ["individual", "group"]);
export const orderStatus = pgEnum("order_status", [
  "draft",
  "confirmed",
  "in_production",
  "ready",
  "delivered",
  "cancelled",
]);
export const garmentProductionStage = pgEnum("garment_production_stage", [
  "cutting",
  "sewing",
  "fitting",
  "finishing",
  "ready",
  "delivered",
]);
export const paymentMethod = pgEnum("payment_method", ["momo", "bank_transfer", "cash", "card"]);
export const expenseKind = pgEnum("expense_kind", ["business_expense", "owner_withdrawal"]);
export const pendingActionStatus = pgEnum("pending_action_status", [
  "pending",
  "confirmed",
  "rejected",
  "expired",
]);

export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("account_provider_account_unique").on(table.providerId, table.accountId)]);

export const verifications = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable("workspace", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  timezone: text("timezone").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceMembers = pgTable("workspace_member", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: workspaceRole("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("workspace_member_unique").on(table.workspaceId, table.userId),
]);

export const workspaceInvitations = pgTable("workspace_invitation", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  inviteeName: text("invitee_name"),
  role: workspaceInvitationRole("role").notNull(),
  tokenHash: text("token_hash").notNull(),
  invitedByUserId: text("invited_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedByUserId: text("accepted_by_user_id").references(() => users.id, { onDelete: "set null" }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("workspace_invitation_token_hash_unique").on(table.tokenHash),
  index("workspace_invitation_workspace_expiry_index").on(table.workspaceId, table.expiresAt),
]);

export const workspaceWhatsAppConnections = pgTable("workspace_whatsapp_connection", {
  workspaceId: uuid("workspace_id").primaryKey().references(() => workspaces.id, { onDelete: "cascade" }),
  status: whatsappConnectionStatus("status").notNull().default("disconnected"),
  phoneNumber: text("phone_number"),
  pairingQrCodeDataUrl: text("pairing_qr_code_data_url"),
  pairingQrExpiresAt: timestamp("pairing_qr_expires_at", { withTimezone: true }),
  lastError: text("last_error"),
  connectRequestedAt: timestamp("connect_requested_at", { withTimezone: true }),
  workerHeartbeatAt: timestamp("worker_heartbeat_at", { withTimezone: true }),
  connectedAt: timestamp("connected_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contacts = pgTable("contact", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  fullName: text("full_name"),
  phone: text("phone"),
  email: text("email"),
  whatsappChatId: text("whatsapp_chat_id"),
  labels: text("labels").array().notNull().default([]),
  notes: text("notes"),
  outreachConsent: boolean("outreach_consent").notNull().default(false),
  lastOutreachAt: timestamp("last_outreach_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("contact_workspace_phone_unique").on(table.workspaceId, table.phone),
  uniqueIndex("contact_workspace_whatsapp_chat_id_unique").on(table.workspaceId, table.whatsappChatId),
  uniqueIndex("contact_workspace_id_unique").on(table.workspaceId, table.id),
]);

export const conversations = pgTable("conversation", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").notNull(),
  status: conversationStatus("status").notNull().default("open"),
  assignedTo: text("assigned_to"),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "conversation_workspace_contact_fk",
    columns: [table.workspaceId, table.contactId],
    foreignColumns: [contacts.workspaceId, contacts.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "conversation_workspace_assignee_fk",
    columns: [table.workspaceId, table.assignedTo],
    foreignColumns: [workspaceMembers.workspaceId, workspaceMembers.userId],
  }).onDelete("no action"),
  uniqueIndex("conversation_workspace_id_unique").on(table.workspaceId, table.id),
  index("conversation_workspace_status_index").on(table.workspaceId, table.status),
]);

export const messages = pgTable("message", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  conversationId: uuid("conversation_id").notNull(),
  providerMessageId: text("provider_message_id"),
  direction: messageDirection("direction").notNull(),
  body: text("body").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "message_workspace_conversation_fk",
    columns: [table.workspaceId, table.conversationId],
    foreignColumns: [conversations.workspaceId, conversations.id],
  }).onDelete("cascade"),
  uniqueIndex("message_provider_id_unique").on(table.workspaceId, table.providerMessageId),
  index("message_conversation_sent_index").on(table.conversationId, table.sentAt),
]);

export const conversationReadStates = pgTable("conversation_read_state", {
  workspaceId: uuid("workspace_id").notNull(),
  conversationId: uuid("conversation_id").notNull(),
  userId: text("user_id").notNull(),
  lastReadAt: timestamp("last_read_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.workspaceId, table.conversationId, table.userId], name: "conversation_read_state_pk" }),
  foreignKey({
    name: "conversation_read_state_workspace_conversation_fk",
    columns: [table.workspaceId, table.conversationId],
    foreignColumns: [conversations.workspaceId, conversations.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "conversation_read_state_workspace_user_fk",
    columns: [table.workspaceId, table.userId],
    foreignColumns: [workspaceMembers.workspaceId, workspaceMembers.userId],
  }).onDelete("cascade"),
]);

export const catalogItems = pgTable("catalog_item", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  kind: catalogItemKind("kind").notNull().default("product"),
  name: text("name").notNull(),
  description: text("description"),
  sku: text("sku"),
  garmentCategory: text("garment_category"),
  fabricNotes: text("fabric_notes"),
  mediaKeys: text("media_keys").array().notNull().default([]),
  clientConsentApproved: boolean("client_consent_approved").notNull().default(false),
  priceMinor: integer("price_minor").notNull(),
  currency: text("currency").notNull(),
  availability: catalogAvailability("availability"),
  status: catalogItemStatus("status").notNull().default("active"),
  durationMinutes: integer("duration_minutes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("catalog_item_workspace_id_unique").on(table.workspaceId, table.id),
  index("catalog_item_workspace_status_index").on(table.workspaceId, table.status),
]);

export const catalogVariants = pgTable("catalog_variant", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull(),
  itemId: uuid("item_id").notNull(),
  name: text("name").notNull(),
  priceMinor: integer("price_minor"),
  availability: catalogAvailability("availability"),
  position: integer("position").notNull().default(0),
}, (table) => [
  foreignKey({
    name: "catalog_variant_workspace_item_fk",
    columns: [table.workspaceId, table.itemId],
    foreignColumns: [catalogItems.workspaceId, catalogItems.id],
  }).onDelete("cascade"),
  uniqueIndex("catalog_variant_workspace_id_unique").on(table.workspaceId, table.id),
  uniqueIndex("catalog_variant_workspace_item_name_unique").on(table.workspaceId, table.itemId, table.name),
]);

export const catalogEnquiries = pgTable("catalog_enquiry", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull(),
  itemId: uuid("item_id").notNull(),
  variantId: uuid("variant_id"),
  contactId: uuid("contact_id"),
  conversationId: uuid("conversation_id"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "catalog_enquiry_workspace_item_fk",
    columns: [table.workspaceId, table.itemId],
    foreignColumns: [catalogItems.workspaceId, catalogItems.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "catalog_enquiry_workspace_variant_fk",
    columns: [table.workspaceId, table.variantId],
    foreignColumns: [catalogVariants.workspaceId, catalogVariants.id],
  }).onDelete("set null"),
  foreignKey({
    name: "catalog_enquiry_workspace_contact_fk",
    columns: [table.workspaceId, table.contactId],
    foreignColumns: [contacts.workspaceId, contacts.id],
  }).onDelete("set null"),
  foreignKey({
    name: "catalog_enquiry_workspace_conversation_fk",
    columns: [table.workspaceId, table.conversationId],
    foreignColumns: [conversations.workspaceId, conversations.id],
  }).onDelete("set null"),
  uniqueIndex("catalog_enquiry_workspace_conversation_item_unique").on(table.workspaceId, table.conversationId, table.itemId),
  index("catalog_enquiry_workspace_item_index").on(table.workspaceId, table.itemId),
]);

export const appointments = pgTable("appointment", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").notNull(),
  catalogItemId: uuid("catalog_item_id"),
  serviceName: text("service_name").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: bookingStatus("status").notNull().default("requested"),
  notes: text("notes"),
  partySize: integer("party_size").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "appointment_workspace_contact_fk",
    columns: [table.workspaceId, table.contactId],
    foreignColumns: [contacts.workspaceId, contacts.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "appointment_workspace_catalog_item_fk",
    columns: [table.workspaceId, table.catalogItemId],
    foreignColumns: [catalogItems.workspaceId, catalogItems.id],
  }).onDelete("set null"),
  index("appointment_workspace_start_index").on(table.workspaceId, table.startsAt),
]);

export const automationRules = pgTable("automation_rule", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  version: integer("version").notNull().default(1),
  enabled: boolean("enabled").notNull().default(false),
  definition: jsonb("definition").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("automation_rule_workspace_index").on(table.workspaceId)]);

// ---------------------------------------------------------------------------
// Cimantikos Atelier OS Tables (Migration 0005)
// ---------------------------------------------------------------------------

export const staffChannelLinks = pgTable("staff_channel_link", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: staffChannelProvider("provider").notNull().default("telegram"),
  externalChatId: text("external_chat_id").notNull(),
  externalUsername: text("external_username"),
  pairingCode: text("pairing_code"),
  pairingExpiresAt: timestamp("pairing_expires_at", { withTimezone: true }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("staff_channel_link_provider_chat_unique").on(table.provider, table.externalChatId),
  uniqueIndex("staff_channel_link_workspace_user_provider_unique").on(table.workspaceId, table.userId, table.provider),
]);

export const availabilityBlocks = pgTable("availability_block", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  kind: availabilityBlockKind("kind").notNull().default("unavailable"),
  title: text("title").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("availability_block_workspace_start_index").on(table.workspaceId, table.startsAt),
]);

export const clientMeasurements = pgTable("client_measurement", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").notNull(),
  version: integer("version").notNull().default(1),
  dateTaken: timestamp("date_taken", { withTimezone: true }).notNull().defaultNow(),
  captureMode: measurementCaptureMode("capture_mode").notNull().default("in_person"),
  // Upper Body (Top) — 1:1 with Cimantikos Notion Measurements Vault
  neck: text("neck"),                   // Neck (NK)
  shoulder: text("shoulder"),           // Shoulder (SH)
  chest: text("chest"),                 // Chest (CH)
  bicepRound: text("bicep_round"),      // Bicep Round (RD)
  sleeveLength: text("sleeve_length"),  // Sleeve Length (SL)
  stomach: text("stomach"),             // Stomach (ST)
  topLength: text("top_length"),        // Top Length (LT) — supports slash notation e.g. "27/35/22"
  cuff: text("cuff"),                   // Cuff
  // Lower Body (Trousers)
  waist: text("waist"),                 // Waist (WT)
  hip: text("hip"),                     // Hip (HP)
  lap: text("lap"),                     // Lap (LP)
  calf: text("calf"),                   // Calf (CF)
  trouserLength: text("trouser_length"),// Trouser Length (LT)
  ankleRound: text("ankle_round"),      // Ankle Round (RD)
  // Metadata & Verification
  notes: text("notes"),
  measurementFileKey: text("measurement_file_key"),
  notionPageId: text("notion_page_id"),
  measuredBy: text("measured_by"),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("client_measurement_workspace_id_unique").on(table.workspaceId, table.id),
  unique("client_measurement_workspace_contact_version_unique").on(table.workspaceId, table.contactId, table.version),
  foreignKey({
    name: "client_measurement_workspace_contact_fk",
    columns: [table.workspaceId, table.contactId],
    foreignColumns: [contacts.workspaceId, contacts.id],
  }).onDelete("cascade"),
  index("client_measurement_workspace_contact_index").on(table.workspaceId, table.contactId),
]);

export const orders = pgTable("order", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  orderNumber: text("order_number").notNull(),
  orderKind: orderKind("order_kind").notNull().default("individual"),
  groupTitle: text("group_title"),
  contactId: uuid("contact_id").notNull(),
  conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
  eventDate: timestamp("event_date", { withTimezone: true }),
  status: orderStatus("status").notNull().default("confirmed"),
  totalMinor: integer("total_minor").notNull().default(0),
  currency: text("currency").notNull().default("GHS"),
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("order_workspace_id_unique").on(table.workspaceId, table.id),
  unique("order_workspace_number_unique").on(table.workspaceId, table.orderNumber),
  foreignKey({
    name: "order_workspace_contact_fk",
    columns: [table.workspaceId, table.contactId],
    foreignColumns: [contacts.workspaceId, contacts.id],
  }).onDelete("restrict"),
  index("order_workspace_status_index").on(table.workspaceId, table.status),
  index("order_workspace_contact_index").on(table.workspaceId, table.contactId),
]);

export const orderGarments = pgTable("order_garment", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull(),
  recipientContactId: uuid("recipient_contact_id").references(() => contacts.id, { onDelete: "set null" }),
  recipientLabel: text("recipient_label"),
  measurementId: uuid("measurement_id").references(() => clientMeasurements.id, { onDelete: "set null" }),
  catalogItemId: uuid("catalog_item_id").references(() => catalogItems.id, { onDelete: "set null" }),
  garmentType: text("garment_type").notNull(),
  quantity: integer("quantity").notNull().default(1),
  fabricNotes: text("fabric_notes"),
  assignedTailor: text("assigned_tailor"),
  unitPriceMinor: integer("unit_price_minor").notNull().default(0),
  unitCostMinor: integer("unit_cost_minor").notNull().default(0),
  productionStage: garmentProductionStage("production_stage").notNull().default("cutting"),
  targetDate: timestamp("target_date", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "order_garment_workspace_order_fk",
    columns: [table.workspaceId, table.orderId],
    foreignColumns: [orders.workspaceId, orders.id],
  }).onDelete("cascade"),
  index("order_garment_workspace_order_index").on(table.workspaceId, table.orderId),
  index("order_garment_workspace_stage_index").on(table.workspaceId, table.productionStage),
]);

export const payments = pgTable("payment", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull(),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull().default("GHS"),
  method: paymentMethod("method").notNull().default("momo"),
  reference: text("reference"),
  receiptFileKey: text("receipt_file_key"),
  reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
  reconciledBy: text("reconciled_by"),
  notes: text("notes"),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  recordedBy: text("recorded_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "payment_workspace_order_fk",
    columns: [table.workspaceId, table.orderId],
    foreignColumns: [orders.workspaceId, orders.id],
  }).onDelete("cascade"),
  index("payment_workspace_order_index").on(table.workspaceId, table.orderId),
  index("payment_workspace_received_index").on(table.workspaceId, table.receivedAt),
]);

export const expenseEntries = pgTable("expense_entry", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
  kind: expenseKind("kind").notNull().default("business_expense"),
  category: text("category").notNull(),
  description: text("description").notNull(),
  recipientName: text("recipient_name"),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull().default("GHS"),
  method: paymentMethod("method").notNull().default("momo"),
  reference: text("reference"),
  receiptFileKey: text("receipt_file_key"),
  incurredAt: timestamp("incurred_at", { withTimezone: true }).notNull().defaultNow(),
  recordedBy: text("recorded_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("expense_entry_workspace_incurred_index").on(table.workspaceId, table.incurredAt),
  index("expense_entry_workspace_kind_index").on(table.workspaceId, table.kind),
]);

export const tasks = pgTable("task", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
  assignedTo: text("assigned_to").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  status: taskStatus("status").notNull().default("open"),
  priority: taskPriority("priority").notNull().default("normal"),
  dueAt: timestamp("due_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("task_workspace_status_index").on(table.workspaceId, table.status),
  index("task_workspace_due_index").on(table.workspaceId, table.dueAt),
]);

export const pendingActions = pgTable("pending_action", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  proposedByUserId: text("proposed_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  channel: text("channel").notNull().default("pwa"),
  actionKind: text("action_kind").notNull(),
  summary: text("summary").notNull(),
  payload: jsonb("payload").notNull(),
  status: pendingActionStatus("status").notNull().default("pending"),
  resolvedByUserId: text("resolved_by_user_id"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resultRef: text("result_ref"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("pending_action_workspace_status_index").on(table.workspaceId, table.status),
  index("pending_action_user_status_index").on(table.proposedByUserId, table.status),
]);
