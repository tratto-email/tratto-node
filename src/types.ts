// Public types for the Tratto REST API v1.

// ── Shared ────────────────────────────────────────────────────────────────────

export interface Pagination {
  hasMore: boolean;
  nextCursor: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

// ── Emails ────────────────────────────────────────────────────────────────────

export interface SendEmailParams {
  /**
   * Optional. When omitted, the API picks the sender from the workspace:
   * first `senders.transactional` (its `fromEmail`/`fromName`, and its
   * `replyTo` when the request carries none), then the workspace-wide
   * `defaultFromEmail` (with `defaultFromName` when set). If neither is
   * configured the API answers 422 `VALIDATION_ERROR`. With a live key the
   * resolved sender's domain must be verified, or the API answers 403.
   * Requires API >= 0.18.0.
   */
  from?: string;
  to: string | string[];
  subject: string;
  html?: string;
  /**
   * emailmd markdown, rendered server-side into responsive email HTML
   * (plus a text part). Mutually exclusive with `html` — the API rejects
   * requests carrying both.
   */
  markdown?: string;
  text?: string;
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  templateId?: string;
  variables?: Record<string, unknown>;
  tags?: string[];
  scheduledAt?: Date | string;
  headers?: Record<string, string>;
  /**
   * Files uploaded with `attachments.upload()`, by id, each at most once.
   * Content plus attachments must fit the size limit (422). Not available on
   * the Free plan (403 `PLAN_UPGRADE_REQUIRED`). An id of another workspace
   * is 404; an attachment of the other mode (live/test), or one expiring
   * less than an hour after the send, is 422.
   */
  attachments?: { id: string }[];
}

/**
 * One email of `emails.sendBatch()`: the fields of `SendEmailParams` except
 * `scheduledAt` (a batch is sent immediately). Type-level only: the API is
 * the one that checks.
 */
export type BatchEmailParams = Omit<SendEmailParams, 'scheduledAt'> & {
  scheduledAt?: never;
};

/** Outcome of one email in a batch, in the same position as in the request. */
export type BatchEmailResult =
  | { status: 'queued'; id: string; to: string[] }
  | { status: 'failed'; to: string[]; error: { code: string; message: string } };

export interface SendBatchResponse {
  batchId: string;
  livemode: boolean;
  accepted: number;
  /** Always present. A 202 with `failed > 0` resolves: check `emails[i].status`. */
  failed: number;
  emails: BatchEmailResult[];
}

export interface ListEmailsParams {
  after?: string;
  limit?: number;
  status?: string;
  domainId?: string;
  tags?: string;
  dateFrom?: Date | string;
  dateTo?: Date | string;
}

export interface EmailSummary {
  id: string;
  from: string;
  to: string[];
  subject: string;
  status: string;
  createdAt: string;
  sentAt: string | null;
  scheduledAt: string | null;
  tags?: string[];
  /**
   * Why a failed email was not sent, the same code as `data.reason` of the
   * `failed` webhook event. Absent on emails that failed before the field
   * existed. An open set: handle unknown values.
   */
  failureReason?: EmailFailureReason;
}

/**
 * Known codes of `failureReason`. `interrupted` is the only one that is not
 * final: the email may still become delivered, bounced or complained.
 */
export type EmailFailureReason =
  | 'interrupted'
  | 'tenant_not_active'
  | 'sender_domain_unverified'
  | 'template_not_found'
  | 'template_not_published'
  | 'template_empty'
  | 'provider_rejected'
  | 'attachment_unavailable'
  | (string & {});

export interface EmailEvent {
  type: string;
  occurredAt: string;
  /** Present only on `bounced` and `complained` events: the address that bounced or complained. */
  recipient?: string;
  data?: Record<string, unknown>;
}

export interface EmailDetail extends EmailSummary {
  html?: string;
  text?: string;
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  templateId?: string;
  headers?: Record<string, string>;
  /** The attachments sent with the email, as they were when it was accepted. */
  attachments?: EmailAttachment[];
  events: EmailEvent[];
}

export interface EmailAttachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
}

// ── Attachments ───────────────────────────────────────────────────────────────

/** File bytes for `attachments.upload()`. A Node `Buffer` is a `Uint8Array`. */
export type AttachmentContent = Uint8Array | ArrayBuffer | Blob;

export interface UploadAttachmentParams {
  /** As the recipient will see it. Non-ASCII names are supported. */
  filename: string;
  /** Stored as declared, without parameters, e.g. `application/pdf`. */
  contentType: string;
}

export interface Attachment {
  /** `att_` followed by 21 characters. */
  id: string;
  /** As the recipient will see it, after sanitising. */
  filename: string;
  contentType: string;
  /** Bytes. */
  size: number;
  /** Hex SHA-256 of the bytes. */
  sha256: string;
  livemode: boolean;
  /** After this instant the attachment can no longer be sent. */
  expiresAt: string;
}

// ── Contacts ──────────────────────────────────────────────────────────────────

export type ContactStatus = 'subscribed' | 'unsubscribed' | 'bounced' | 'complained';

export interface Contact {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: ContactStatus;
  tags: string[];
  customFields: Record<string, unknown>;
  createdAt: string;
}

export interface CreateContactParams {
  email: string;
  firstName?: string;
  lastName?: string;
  status?: ContactStatus;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

export interface UpdateContactParams {
  firstName?: string;
  lastName?: string;
  status?: ContactStatus;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

export interface ListContactsParams {
  /**
   * Email prefix search, case-insensitive. A prefix, not an exact match:
   * `q: 'ann@example.com'` also returns `ann@example.com.au`, so compare
   * `email` on the results when you are looking for one address. Combines
   * with `status` only: the API answers 400 when it is sent together with
   * `audienceId` or `tag`.
   */
  q?: string;
  status?: ContactStatus;
  audienceId?: string;
  tag?: string;
  after?: string;
  limit?: number;
}

export interface ImportJobStatus {
  jobId: string;
  status: 'processing' | 'completed' | 'failed';
  totalRows: number;
  processedRows: number;
  failedRows: number;
  errors: string[];
  completedAt: string | null;
}

// ── Audiences ─────────────────────────────────────────────────────────────────

export type AudienceRuleOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'array_contains';

export interface AudienceRule {
  field: string;
  operator: AudienceRuleOperator;
  value: string | number | boolean;
}

export interface Audience {
  id: string;
  name: string;
  description: string;
  contactCount: number;
  rules: AudienceRule[];
  createdAt: string;
}

export interface CreateAudienceParams {
  name: string;
  description?: string;
  rules?: AudienceRule[];
}

export interface ListAudiencesParams {
  after?: string;
  limit?: number;
}

export interface AddContactsToAudienceResult {
  added: number;
  alreadyInAudience: number;
  notFound: number;
}

// ── Campaigns ─────────────────────────────────────────────────────────────────

export type CampaignStatus = 'draft' | 'sending' | 'scheduled' | 'paused' | 'completed';

/**
 * Why a paused campaign is paused. `null` for a manual pause, or for a
 * campaign that was never paused.
 *
 * - `quota_exceeded` — the dispatcher hit the monthly plan cap mid-send.
 * - `schedule_missed` — the scheduled send window passed without dispatch.
 * - `bounce_rate` — too many permanent bounces, the campaign stopped itself.
 * - `quota_unavailable`: the monthly quota could not be read (an error on
 *   Tratto's side, not an exhausted quota). The campaign can be resumed.
 * - `template_unsafe` — the campaign's template failed HTML sanitization, so
 *   nothing was sent. Fix the template before resuming.
 */
export type CampaignPausedReason =
  | 'quota_exceeded'
  | 'schedule_missed'
  | 'bounce_rate'
  | 'quota_unavailable'
  | 'template_unsafe';

export interface CampaignStats {
  total: number;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
}

export interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  /** Set whenever `status` is `paused`, `null` otherwise. */
  pausedReason: CampaignPausedReason | null;
  templateId: string;
  audienceId: string;
  fromName: string;
  fromEmail: string;
  /** Reply-To address of every email of the campaign, `null` when none. */
  replyTo: string | null;
  subjectA: string;
  subjectB: string | null;
  scheduledAt: string | null;
  sentAt: string | null;
  stats: CampaignStats;
  createdAt: string;
  /**
   * The editable markdown of an emailmd campaign (its own copy — editing it
   * never touches the template). Returned by `get()` only: `list()` omits
   * `source` and `renderWarnings` to keep the payload small.
   */
  source?: string;
  /** Markdown that could not be rendered. Returned by `get()` only, absent when empty. */
  renderWarnings?: string[];
}

export interface CampaignStatsDetail {
  campaignId: string;
  status: CampaignStatus;
  stats: CampaignStats;
  rates: {
    deliveryRate: number;
    openRate: number;
    clickRate: number;
    bounceRate: number;
  };
}

export interface CreateCampaignParams {
  name: string;
  templateId: string;
  audienceId: string;
  fromName: string;
  fromEmail: string;
  /** Reply-To address of every email of the campaign. */
  replyTo?: string;
  subjectA: string;
  subjectB?: string;
}

/**
 * Edit a `draft` campaign (any other status answers 409). Send only the
 * fields to change; an empty object answers 422.
 */
export interface UpdateCampaignParams {
  name?: string;
  templateId?: string;
  html?: string;
  /** New markdown for an emailmd campaign. Mutually exclusive with `html`. */
  markdown?: string;
  /** `null` targets every contact in the workspace. */
  audienceId?: string | null;
  fromName?: string;
  fromEmail?: string;
  /** `null` removes the Reply-To. Not re-resolved when `fromEmail` changes. */
  replyTo?: string | null;
  subjectA?: string;
  /** `null` removes the B variant (no A/B test). */
  subjectB?: string | null;
}

export interface ListCampaignsParams {
  status?: CampaignStatus;
  after?: string;
  limit?: number;
}

export interface SendCampaignParams {
  scheduledAt?: Date | string;
}

// ── Templates ─────────────────────────────────────────────────────────────────

export type TemplateFormat = 'html' | 'emailmd';

export type TemplateStatus = 'draft' | 'published';

export interface TemplateSummary {
  id: string;
  name: string;
  status: TemplateStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Template extends TemplateSummary {
  /** Always the pinned, ready-to-send HTML — for emailmd templates it is derived from `source`. */
  html: string;
  /** 'html' for templates created before formats existed. Immutable after creation. */
  format: TemplateFormat;
  /** The markdown source of truth for emailmd templates. */
  source?: string;
  renderWarnings?: string[];
}

export interface CreateTemplateParams {
  name: string;
  html?: string;
  /**
   * emailmd markdown source. Creates a `format: 'emailmd'` template whose
   * HTML is rendered server-side at save time. Mutually exclusive with
   * `html` — sending both (or `html` on an emailmd template) is rejected.
   */
  markdown?: string;
}

export interface UpdateTemplateParams {
  name?: string;
  html?: string;
  /** New markdown source for an emailmd template (re-rendered at save). */
  markdown?: string;
  status?: TemplateStatus;
}

export interface ListTemplatesParams {
  limit?: number;
  after?: string;
  status?: TemplateStatus;
}

export interface TemplateVersionSummary {
  version: number;
  savedAt: string;
}

export interface TemplateVersion extends TemplateVersionSummary {
  html: string;
}

// ── Webhooks ──────────────────────────────────────────────────────────────────

export type WebhookEventType =
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'complained'
  | 'unsubscribed'
  /** The email was not sent. Delivered only to webhooks that list it. */
  | 'failed';

/** `data` of a `failed` webhook event. */
export interface FailedEventData {
  /** Same code as `failureReason` on `emails.get()`. */
  reason: EmailFailureReason;
  error: string;
}

export type WebhookStatus = 'active' | 'disabled';
export type WebhookDeliveryStatus = 'success' | 'failed' | 'scheduled';

export interface Webhook {
  id: string;
  url: string;
  events: WebhookEventType[];
  status: WebhookStatus;
  secretPrefix: string;
  failureCount: number;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventType: string;
  status: WebhookDeliveryStatus;
  httpStatus: number | null;
  responseBody: string | null;
  retryCount: number;
  attemptedAt: string;
}

export interface CreateWebhookParams {
  url: string;
  events: WebhookEventType[];
}

export interface ListWebhookDeliveriesParams {
  after?: string;
  limit?: number;
}

// ── Domains ───────────────────────────────────────────────────────────────────

export type DomainStatus = 'pending' | 'verified' | 'failed';

export interface DomainRecord {
  type: string;
  host: string;
  value: string;
  verified: boolean;
}

export interface DomainSummary {
  id: string;
  domain: string;
  status: DomainStatus;
  dkimSelector: string;
  createdAt: string;
  updatedAt: string;
  verifiedAt: string | null;
}

export interface Domain extends DomainSummary {
  records: DomainRecord[];
}

export interface ListDomainsParams {
  after?: string;
  limit?: number;
}

// ── API Keys ──────────────────────────────────────────────────────────────────

// ── Analytics ─────────────────────────────────────────────────────────────────

/** `'180d'` and `'1y'` read the long-term aggregate (live data only) and are rejected for test-mode keys. */
export type AnalyticsPeriod = '7d' | '30d' | '90d' | '180d' | '1y';

export interface AnalyticsSummary {
  period: AnalyticsPeriod;
  totalSent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
}

export interface TimeseriesPoint {
  date: string;
  sent: number;
  delivered: number;
  opened: number;
  bounced: number;
}

// ── Flows ─────────────────────────────────────────────────────────────────────

export type FlowStatus = 'draft' | 'active' | 'inactive';

export type FlowTriggerType =
  | 'contact_joins_audience'
  | 'contact_tag_added'
  | 'contact_tag_removed'
  | 'email_event'
  | 'manual';

export type FlowStepType =
  | 'send_email'
  | 'wait'
  | 'branch'
  | 'update_contact'
  | 'webhook_call';

export interface FlowTrigger {
  type: FlowTriggerType;
  /**
   * String values; unknown keys are ignored without an error. An omitted key
   * matches any value.
   * - `contact_joins_audience`: `audienceId`
   * - `contact_tag_added`, `contact_tag_removed`: `tagName`
   * - `email_event`: `eventType`, `emailId`
   * - `manual`: none
   */
  config: Record<string, string>;
}

export interface FlowStep {
  id: string;
  type: FlowStepType;
  /**
   * String values; unknown keys are ignored without an error.
   * - `send_email`: `templateId`, `subject`, `from`, `fromName`, `replyTo`
   * - `wait`: `delay` (a number, default `'5'`) and `unit` (`seconds`,
   *   `minutes`, `hours` or `days`, default `minutes`)
   * - `branch`: `conditionField`, `conditionOperator` (`equals`, `not_equals`,
   *   `exists`, `not_exists`, `contains`), `conditionValue`, `trueNextStep` and
   *   `falseNextStep` (zero-based step indexes)
   * - `update_contact`: `action` (`set_field`, the default, with `field` and
   *   `value`; or `add_tag` / `remove_tag` with `tag`)
   * - `webhook_call`: `url`, `method` (default `POST`), `secret`
   */
  config: Record<string, string>;
}

export interface Flow {
  id: string;
  name: string;
  status: FlowStatus;
  trigger: FlowTrigger;
  steps: FlowStep[];
  enrollments: number;
  /** Enrollments that stopped as failed (a step failed for good, e.g. webhook_call retries exhausted). Counted in `enrollments`. Always present with API 0.31.0 or later. */
  failedEnrollments?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFlowParams {
  name: string;
}

export interface UpdateFlowParams {
  name?: string;
  trigger?: FlowTrigger;
  steps?: FlowStep[];
}

export interface ListFlowsParams {
  after?: string;
  limit?: number;
}

// ── Workspace ─────────────────────────────────────────────────────────────────

/** The plan of the account that owns the workspace. `'scale'` requires API 0.27.0 or later. */
export type WorkspacePlan = 'free' | 'starter' | 'growth' | 'scale';
export type WorkspaceMemberRole = 'owner' | 'admin' | 'member';
export type WorkspaceLocale = 'it' | 'en';

export type SendType = 'marketing' | 'automation' | 'transactional';

/**
 * Sender for one send type. `fromEmail` must be on a domain already verified
 * for the workspace; `replyTo` is a response header, not the envelope sender,
 * so it needs no verified domain.
 */
export interface Sender {
  fromEmail: string;
  fromName: string;
  replyTo?: string | null;
}

/**
 * Default sender per send type (API >= 0.5.7).
 *
 * `null` on a type means it is not configured and **inherits** the
 * workspace-wide `defaultFromEmail`/`defaultFromName` — it is never a reason
 * for a send to be refused.
 *
 * Which type applies where: `marketing` for campaigns and template test sends,
 * `automation` for the emails a flow sends (resolved when the flow is
 * activated), `transactional` for `emails.send()` calls that omit `from`
 * (its `replyTo` applies only when the call carries no `replyTo` either).
 * A call that passes `from` does not use it.
 */
export type Senders = Record<SendType, Sender | null>;

/** Caps of the workspace plan, as `workspace.get()` returns them. */
export interface WorkspaceLimits {
  /**
   * Max sending domains across every workspace of the account that owns this
   * one, pending and failed included. `null` means no limit.
   */
  domains: number | null;
  /** Max emails per UTC month (each address in to, cc and bcc counts as one). `null` means no limit. */
  emailsPerMonth: number | null;
  /** Max distinct people across every workspace of the account, owner and pending invites included. 1 means the plan does not invite. */
  membersPerAccount: number;
  /** Same number as `membersPerAccount`. */
  membersPerWorkspace: number;
  /** Max workspaces the account may own, active and suspended. */
  workspaces: number;
  /** Whether the plan includes webhooks. */
  webhooks: boolean;
  /** Max test sends per workspace per UTC day, template and campaign together. */
  testSendsPerDay: number;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  locale: WorkspaceLocale;
  plan: WorkspacePlan;
  limits: WorkspaceLimits;
  /** Workspace default sender, used when a send does not specify one. */
  defaultFromName: string | null;
  defaultFromEmail: string | null;
  /**
   * Per-send-type senders. Optional: an API older than 0.5.7 does not send
   * the field at all, so read it defensively rather than assuming three keys.
   */
  senders?: Partial<Senders>;
  /**
   * Tenant-hosted unsubscribe/preference page. When set, {{unsubscribe_url}}
   * resolves here instead of the Tratto-hosted page.
   */
  customUnsubscribeUrl: string | null;
  /**
   * Keep the "Sent using Tratto" branded footer on every HTML send even on a
   * paid plan. On the free plan the branded footer is always applied
   * regardless of this flag.
   */
  keepTrattoBranding: boolean;
  createdAt: string;
}

export interface WorkspaceMember {
  userId: string;
  email: string;
  displayName: string | null;
  role: WorkspaceMemberRole;
  joinedAt: string;
}

export interface WorkspacePreferences {
  locale: WorkspaceLocale;
  emailNotifications: {
    bounces: boolean;
    weeklyReport: boolean;
    billingAlerts: boolean;
  };
}

export interface UpdateWorkspaceParams {
  name?: string;
  slug?: string;
  timezone?: string;
  locale?: WorkspaceLocale;
  defaultFromName?: string;
  defaultFromEmail?: string;
  /**
   * Partial write: sending only `marketing` leaves the other two untouched,
   * and `{ marketing: null }` puts that type back to inheriting the
   * workspace-wide default. Both halves of a sender travel together — a
   * `fromEmail` without a `fromName` is refused.
   */
  senders?: Partial<Record<SendType, Sender | null>>;
  /** Set to null to clear and fall back to the Tratto-hosted page. */
  customUnsubscribeUrl?: string | null;
  /**
   * Opt in to keep the branded footer on paid plans. Accepted on any plan
   * (no effect on free, where branding is mandatory) and never auto-reset
   * by plan changes.
   */
  keepTrattoBranding?: boolean;
}

export interface UpdateWorkspacePreferencesParams {
  locale?: WorkspaceLocale;
  emailNotifications?: {
    bounces?: boolean;
    weeklyReport?: boolean;
    billingAlerts?: boolean;
  };
}

export interface InviteMemberParams {
  email: string;
  role: 'admin' | 'member';
}

export interface UpdateMemberParams {
  role: WorkspaceMemberRole;
}
