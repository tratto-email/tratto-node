export { Tratto, TrattoError } from './client';
export type { TrattoOptions } from './client';
export { verifyWebhook } from './webhook';
export type { VerifyWebhookOptions } from './webhook';

export type {
  // Shared
  Pagination,
  PaginatedResponse,
  // Emails
  SendEmailParams,
  BatchEmailParams,
  BatchEmailResult,
  SendBatchResponse,
  ListEmailsParams,
  EmailSummary,
  EmailEvent,
  EmailDetail,
  EmailAttachment,
  EmailFailureReason,
  // Attachments
  Attachment,
  AttachmentContent,
  UploadAttachmentParams,
  // Contacts
  ContactStatus,
  Contact,
  CreateContactParams,
  UpdateContactParams,
  ListContactsParams,
  ImportJobStatus,
  // Audiences
  AudienceRuleOperator,
  AudienceRule,
  Audience,
  CreateAudienceParams,
  ListAudiencesParams,
  AddContactsToAudienceResult,
  // Campaigns
  CampaignStatus,
  CampaignPausedReason,
  CampaignStats,
  Campaign,
  CampaignStatsDetail,
  CreateCampaignParams,
  UpdateCampaignParams,
  ListCampaignsParams,
  SendCampaignParams,
  // Templates
  TemplateStatus,
  TemplateSummary,
  Template,
  CreateTemplateParams,
  UpdateTemplateParams,
  ListTemplatesParams,
  TemplateVersionSummary,
  TemplateVersion,
  // Webhooks
  WebhookEventType,
  FailedEventData,
  WebhookStatus,
  WebhookDeliveryStatus,
  Webhook,
  WebhookDelivery,
  CreateWebhookParams,
  ListWebhookDeliveriesParams,
  // Domains
  DomainStatus,
  DomainRecord,
  DomainSummary,
  Domain,
  ListDomainsParams,
  // API Keys
  // Analytics
  AnalyticsPeriod,
  AnalyticsSummary,
  TimeseriesPoint,
  // Flows
  FlowStatus,
  FlowTriggerType,
  FlowStepType,
  FlowTrigger,
  FlowStep,
  Flow,
  CreateFlowParams,
  UpdateFlowParams,
  ListFlowsParams,
  // Workspace
  WorkspacePlan,
  WorkspaceMemberRole,
  WorkspaceLocale,
  Workspace,
  WorkspaceLimits,
  SendType,
  Sender,
  Senders,
  WorkspaceMember,
  WorkspacePreferences,
  UpdateWorkspaceParams,
  UpdateWorkspacePreferencesParams,
  InviteMemberParams,
  UpdateMemberParams,
} from './types';
