# @tratto/email

Official Node.js SDK for [Tratto](https://tratto.email/en?utm_source=npm), an
email API hosted in the EU: transactional email, campaigns and automation flows
from one REST API. Data is stored in EU regions (Firestore `eur3`, BigQuery
`europe-west1`) and email is sent through AWS SES `eu-west-1`; every provider is
listed on the [sub-processors page](https://tratto.email/en/sub-processors?utm_source=npm).

[![npm](https://img.shields.io/npm/v/@tratto/email)](https://www.npmjs.com/package/@tratto/email)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Private beta.** Tratto is invite-only for now: invites go out in small
> batches, and invited accounts start on the Free plan. To get an API key,
> [request an invite](https://tratto.email/en?utm_source=npm#waitlist).

**Links:** [Documentation](https://docs.tratto.email/en/docs/sdk-nodejs) ·
[API reference](https://docs.tratto.email/en/docs/api-reference-intro) ·
[Python SDK](https://pypi.org/project/tratto-email/) ·
[Changelog](./CHANGELOG.md)

## Installation

```bash
npm install @tratto/email
# or
pnpm add @tratto/email
```

Requires **Node.js ≥ 18** (native `fetch` support).

---

## Quick start

```ts
import { Tratto } from '@tratto/email';

const tratto = new Tratto('tratto_live_...');

const { id } = await tratto.emails.send({
  from: 'Acme <hello@mail.acme.com>',
  to: 'user@example.com',
  subject: 'Welcome!',
  html: '<p>Thanks for signing up.</p>',
});

console.log('Sent email:', id);
```

Or write the email in [emailmd](https://www.emailmd.dev/) markdown — the API
renders it into responsive, email-safe HTML (plus a text part) server-side:

```ts
await tratto.emails.send({
  from: 'Acme <hello@mail.acme.com>',
  to: 'user@example.com',
  subject: 'Welcome!',
  markdown: '# Welcome, {{firstName}}\n\nGlad to have you on board.',
});
```

`markdown` is mutually exclusive with `html`. Templates accept it too:
`templates.create({ name, markdown })` creates a `format: 'emailmd'` template
whose HTML is rendered and pinned at save time.

---

## Setup

### Constructor

```ts
const tratto = new Tratto(apiKey, options?);
```

| Parameter | Type | Description |
|---|---|---|
| `apiKey` | `string` | Required. Create one at `https://app.tratto.email/settings/api-keys` (needs an invited account during the private beta). Supports both `tratto_live_…` and `tratto_test_…` keys. |
| `options.baseUrl` | `string` | Optional. Defaults to `https://api.tratto.email`. |
| `options.timeout` | `number` | Optional. Per-request timeout in milliseconds. Defaults to `60000` (60 s). A request that takes longer is aborted and throws a `TrattoError` with `code: 'timeout'` (requires `@tratto/email` 1.8.0 or later). |

---

## Test mode

Every workspace can create **test API keys** (`tratto_test_…`) alongside live ones. A test key runs the exact same pipeline — statuses, email timeline, webhooks — but **nothing is actually delivered**: no domain verification needed, no monthly quota consumed (test sends have their own daily cap).

```ts
const tratto = new Tratto('tratto_test_...');

// Works immediately, even with an unverified sender domain
const { id, livemode } = await tratto.emails.send({
  from: 'Acme <hello@any-domain.dev>',
  to: 'delivered@simulator.tratto.email',
  subject: 'Hello from test mode',
  html: '<p>It works!</p>',
});
// livemode === false
```

### Simulator addresses

The recipient address picks the outcome (any other address simulates a normal delivery):

| Recipient | Outcome |
|---|---|
| `delivered@simulator.tratto.email` | `delivered` event |
| `bounced@simulator.tratto.email` | permanent bounce → email ends `bounced` |
| `soft-bounced@simulator.tratto.email` | transient bounce → email also ends `bounced` |
| `complained@simulator.tratto.email` | spam complaint event |

### What to expect

- Responses and webhook payloads carry `livemode: false` so your integration can tell test traffic apart.
- A test key only ever sees test data: listing or fetching emails created with a live key returns 404/empty, and vice versa.
- Test emails are retained for 7 days.
- Endpoints that reach real recipients (campaign send, template test-send, flow activation) reject test keys with `403 TEST_MODE_NOT_SUPPORTED`.

Switching to production is a one-line change: swap the key for a `tratto_live_…` one (verified sender domain required).

---

## API Reference

All methods return `Promise<T>`. Use `async/await` or `.then()`.

### Emails

```ts
const { emails } = tratto;
```

#### `emails.send(params, idempotencyKey?)`

Send a transactional email. At least one of `html`, `text`, or `templateId` is required.

```ts
// Plain HTML
const { id } = await tratto.emails.send({
  from: 'Acme <hello@mail.acme.com>',
  to: 'user@example.com',
  subject: 'Welcome!',
  html: '<p>Hello world</p>',
});

// With a template and idempotency key
const { id } = await tratto.emails.send(
  {
    from: 'hello@mail.acme.com',
    to: ['alice@example.com', 'bob@example.com'],
    subject: 'Reset your password',
    templateId: 'tpl_abc123',
    variables: { name: 'Alice', link: 'https://...' },
  },
  'unique-idempotency-key',
);
```

You can omit `from` (requires `@tratto/email` 1.5.0 or later). The API then
uses the workspace's transactional sender, or the workspace default sender if
no transactional one is set, and answers 422 if neither is configured. See
[Senders](https://docs.tratto.email/en/docs/senders#transactional).

```ts
const { id } = await tratto.emails.send({
  to: 'user@example.com',
  subject: 'Welcome!',
  html: '<p>Hello world</p>',
});
```

#### `emails.sendBatch(emails, idempotencyKey?)`

Send up to 100 emails in one request (requires `@tratto/email` 1.6.0 or
later). Each email takes the same fields as `emails.send()`, except
`scheduledAt` (a batch is sent immediately). One
idempotency key covers the whole batch. See
[Send a batch](https://docs.tratto.email/en/docs/send-batch).

The call resolves whenever the API answers 202, **also when some emails
failed**: `failed` counts them and `emails` reports each one in request
order. A failed email has no `id`.

```ts
const batch = await tratto.emails.sendBatch(
  [
    { to: 'alice@example.com', subject: 'Your order shipped', html: '<p>On its way.</p>' },
    { to: 'bob@example.com', subject: 'Your order shipped', html: '<p>On its way.</p>' },
  ],
  crypto.randomUUID(),
);

if (batch.failed > 0) {
  for (const e of batch.emails) {
    if (e.status === 'failed') console.error(e.to, e.error.code, e.error.message);
  }
}
```

The SDK does not retry. When you do:

- **503 `SERVICE_UNAVAILABLE` or 500 `INTERNAL_ERROR`**: nothing was sent;
  repeat the same call with the **same** key.
- **429 `RATE_LIMITED`**: wait 1 second, then repeat with the **same** key.
- **429 `QUOTA_EXCEEDED`**: do not retry; nothing was sent.
- **409 `IDEMPOTENCY_IN_PROGRESS`**: the same request is still being
  processed; wait, then repeat with the **same** key.
- **202 with `failed > 0`**: send only the failed emails, in a **new** batch
  with a **new** key. Repeating the same key returns the same response.

A 422 tells you which email is wrong in `err.details`, for example
`[{ path: '/emails/3/to', message: '...' }]` (see
[Error handling](#error-handling)).

#### `emails.list(params?)`

```ts
const { data, pagination } = await tratto.emails.list({
  status: 'delivered',
  limit: 20,
});
```

#### `emails.get(id)`

```ts
const email = await tratto.emails.get('em_abc123');
console.log(email.events);
```

#### `emails.listEvents(id)`

```ts
const events = await tratto.emails.listEvents('em_abc123');
```

A `bounced` or `complained` event carries `recipient`, the address that
bounced or complained. Other event types do not have it.

A failed email carries `failureReason` (for example `template_not_found` or
`attachment_unavailable`), the same code as `data.reason` of the `failed`
webhook event. The set is open: handle unknown values.


#### `emails.cancel(id)` and `emails.reschedule(id, scheduledAt)`

Cancel or move an email sent with `scheduledAt` (requires `@tratto/email`
1.8.0 or later). Both work only while the email is still `scheduled`: any
other status answers 409 `CONFLICT`.

```ts
// Move it: a Date or an ISO string, in the future (422 otherwise)
const { scheduledAt } = await tratto.emails.reschedule('em_abc123', new Date('2030-01-01T09:00:00Z'));

// Cancel it: resolves with no value
await tratto.emails.cancel('em_abc123');
```

A scheduled email counts against the quota of the UTC month of its
`scheduledAt`. Canceling gives those emails back to that month. Rescheduling
into another month moves them, and answers 429 `QUOTA_EXCEEDED` if that month
has fewer left; nothing changes. Both can answer 429 `RATE_LIMITED` under
contention: retry after a short wait.

---

### Attachments

Requires `@tratto/email` 1.7.0 or later, and a paid plan (the Free plan answers
403 `PLAN_UPGRADE_REQUIRED`). Upload the file first, then reference it by id
from `emails.send()` or `emails.sendBatch()`. A full workspace storage answers
429 `QUOTA_EXCEEDED`: delete attachments you no longer need.

```ts
import { readFile } from 'node:fs/promises';

const file = await tratto.attachments.upload(await readFile('invoice.pdf'), {
  filename: 'invoice.pdf',
  contentType: 'application/pdf',
});

await tratto.emails.send({
  to: 'user@example.com',
  subject: 'Your invoice',
  html: '<p>Attached.</p>',
  attachments: [{ id: file.id }],
});

const meta = await tratto.attachments.get(file.id); // metadata only, never the bytes
await tratto.attachments.delete(file.id);
```

The content can be a `Buffer`, `Uint8Array`, `ArrayBuffer` or `Blob`. Live
attachments expire (`expiresAt`); an email queued with an attachment that was
deleted or expired fails with `failureReason: 'attachment_unavailable'`.

---

### Contacts

```ts
const { contacts } = tratto;
```

#### `contacts.create(params)`

```ts
const { id } = await tratto.contacts.create({
  email: 'alice@example.com',
  firstName: 'Alice',
  tags: ['vip'],
});
```

#### `contacts.list(params?)`

```ts
const { data } = await tratto.contacts.list({ status: 'subscribed', limit: 50 });

// Find a contact by address: `q` is a case-insensitive prefix search,
// so compare `email` on the results.
const { data: matches } = await tratto.contacts.list({ q: 'ann@example.com' });
const ann = matches.find((c) => c.email === 'ann@example.com');
```

#### `contacts.update(id, params)`

```ts
await tratto.contacts.update('con_abc123', { status: 'unsubscribed' });
```

#### `contacts.importCsv(csvText)`

Bulk-import contacts from a CSV string (async job). Poll `getImportJob` to track progress.

```ts
const csv = `email,first_name,last_name
alice@example.com,Alice,Smith
bob@example.com,Bob,Jones`;

const { jobId } = await tratto.contacts.importCsv(csv);
const status = await tratto.contacts.getImportJob(jobId);
console.log(status.processedRows);
```

---

### Audiences

```ts
// Create a dynamic segment
const { id } = await tratto.audiences.create({
  name: 'Power users',
  rules: [{ field: 'tags', operator: 'array_contains', value: 'vip' }],
});

// List
const { data } = await tratto.audiences.list();

// Add contacts (up to 500 IDs per call)
const result = await tratto.audiences.addContacts('aud_abc123', ['con_1', 'con_2']);
console.log(result.added);
```

---

### Campaigns

```ts
// Create a draft
const { id } = await tratto.campaigns.create({
  name: 'June Newsletter',
  templateId: 'tpl_abc123',
  audienceId: 'aud_abc123',
  fromName: 'Acme',
  fromEmail: 'news@mail.acme.com',
  replyTo: 'support@acme.com', // optional
  subjectA: 'Our June update',
});

// Edit a draft (409 on any other status); replyTo: null removes the Reply-To
const campaign = await tratto.campaigns.update(id, { replyTo: null });

// Send immediately
const { status } = await tratto.campaigns.send(id);

// Schedule for a future date
await tratto.campaigns.send(id, { scheduledAt: new Date('2025-07-01T09:00:00Z') });

// Delivery stats
const stats = await tratto.campaigns.getStats(id);
console.log(stats.rates.openRate);

// Cancel a scheduled send: back to draft, scheduledAt cleared
await tratto.campaigns.unschedule(id);

// 409 if it cannot: the send already started, the campaign is in another
// status, or it already sent a test wave to part of the list and is waiting
// for the bounce rate. Those emails cannot be recalled, so pause it instead.

// Pause
await tratto.campaigns.pause(id);

// Why a campaign is paused: 'quota_exceeded', 'schedule_missed',
// 'bounce_rate' (it stopped itself on too many permanent bounces),
// 'quota_unavailable' (the quota could not be read, an error on Tratto's
// side; resumable; typed from @tratto/email 1.8.0), 'template_unsafe'
// (the template failed HTML sanitization; fix it before resuming), or null
// when it was paused by hand.
const paused = await tratto.campaigns.get(id);
if (paused.pausedReason === 'bounce_rate') {
  console.log('Stopped: too many bounces. Clean the list before resuming.');
}

// Test send
const { emailId } = await tratto.campaigns.testSend(id, 'me@example.com');
```

---

### Templates

```ts
// Create
const tpl = await tratto.templates.create({ name: 'Welcome email', html: '<h1>Hi {{name}}!</h1>' });

// Update (auto-creates a new version)
await tratto.templates.update(tpl.id, { html: '<h1>Hello {{name}}!</h1>' });

// Version history
const versions = await tratto.templates.listVersions(tpl.id);
const v2 = await tratto.templates.getVersion(tpl.id, 2);

// Test send
await tratto.templates.testSend(tpl.id, 'me@example.com', { name: 'Alice' });

// Delete
await tratto.templates.delete(tpl.id);
```

Templates created from `markdown` come back with `format: 'emailmd'`, the
markdown in `source`, the rendered HTML in `html`, and — when part of the
markdown could not be rendered — a `renderWarnings: string[]` array on the
template object. The field is absent when there is nothing to report:

```ts
const tpl = await tratto.templates.create({ name: 'Welcome', markdown: '# Hi {{name}}' });
if (tpl.renderWarnings?.length) console.warn(tpl.renderWarnings);
```

---

### Webhooks

```ts
// Register — save the secret, it is shown only once
const { id, secret } = await tratto.webhooks.create({
  url: 'https://my-app.com/webhooks/tratto',
  events: ['delivered', 'bounced', 'complained'],
});

// List
const hooks = await tratto.webhooks.list();

// Delivery history
const { data } = await tratto.webhooks.listDeliveries(id, { limit: 20 });

// Test connectivity
await tratto.webhooks.test(id);

// Rotate signing secret
const { secret: newSecret } = await tratto.webhooks.rotateSecret(id);

// Delete
await tratto.webhooks.delete(id);
```

The `failed` event (an email that was not sent) is delivered only to webhooks
that list it in `events`. Its `data` is `{ reason, error }`, typed as
`FailedEventData`; `reason` is the same code as `failureReason` on
`emails.get()`.

#### Verify a webhook delivery

`verifyWebhook(payload, header, secret, options?)` checks the
`X-Tratto-Signature` header (requires `@tratto/email` 1.8.0 or later). Pass the
**raw** request body, a string or the bytes, before any JSON parsing: a
re-serialized body does not match. It returns `true` only for an authentic
delivery signed within the last 5 minutes (`toleranceSeconds`, default 300),
compares in constant time, and accepts any of several `v1` signatures (as
sent during a secret rotation). It throws only on an empty secret or a
negative tolerance.

```ts
import express from 'express';
import { verifyWebhook } from '@tratto/email';

app.post('/webhooks/tratto', express.raw({ type: 'application/json' }), (req, res) => {
  const ok = verifyWebhook(
    req.body, // Buffer, thanks to express.raw()
    req.header('x-tratto-signature'),
    process.env.TRATTO_WEBHOOK_SECRET!,
  );
  if (!ok) return res.status(401).end();

  const event = JSON.parse(req.body.toString('utf8'));
  res.status(200).end();
  // process event...
});
```

See [Webhook signature verification](https://docs.tratto.email/en/docs/webhook-verification).

---

### Domains

```ts
// Add domain — response contains the DNS records to publish
const domain = await tratto.domains.add('mail.acme.com');
console.log('Publish these DNS records:', domain.records);

// Trigger SPF/DKIM/DMARC verification
const verified = await tratto.domains.verify(domain.id);
console.log(verified.status);

// List / get
const { data } = await tratto.domains.list();
const detail = await tratto.domains.get(domain.id);

// Delete
const { deletedAt } = await tratto.domains.delete(domain.id);
```

---

### Analytics

```ts
// Aggregated summary
const summary = await tratto.analytics.getSummary('30d');
console.log('Open rate:', summary.openRate);

// Daily timeseries
const points = await tratto.analytics.getTimeseries('7d');
```

Supported periods: `'7d'` | `'30d'` | `'90d'` | `'180d'` | `'1y'` (default `'30d'`).
`'180d'` and `'1y'` read the long-term aggregate, which holds live data only:
they are rejected for test-mode keys. Results are cached server-side for 1 hour.

---

### Flows

```ts
// Create a draft flow
const { id } = await tratto.flows.create({ name: 'Welcome series' });

// Configure trigger and steps
await tratto.flows.update(id, {
  trigger: { type: 'contact_joins_audience', config: { audienceId: 'aud_abc123' } },
  steps: [
    { id: 'step_1', type: 'send_email', config: { templateId: 'tpl_abc123' } },
    { id: 'step_2', type: 'wait',       config: { delay: '3', unit: 'days' } },
    { id: 'step_3', type: 'send_email', config: { templateId: 'tpl_def456' } },
  ],
});

// Activate / deactivate
await tratto.flows.activate(id);
await tratto.flows.deactivate(id);

// Delete (draft or inactive only)
await tratto.flows.delete(id);
```

---

### Workspace

```ts
// Get current workspace
const ws = await tratto.workspace.get();
console.log(ws.name, ws.plan);
// Plan caps (from @tratto/email 1.8.0); null means no limit. domains counts
// every workspace of the account that owns this one.
console.log(ws.limits.domains, ws.limits.emailsPerMonth);

// Update settings
await tratto.workspace.update({ name: 'Acme Corp', timezone: 'Europe/Rome' });

// Preferences
await tratto.workspace.updatePreferences({
  locale: 'en',
  emailNotifications: { weeklyReport: true },
});

// Change a member's role (the userId is shown in the dashboard)
await tratto.workspace.updateMember('usr_abc123', { role: 'member' });
```

Members are invited and removed from the dashboard by the workspace owner;
the API refuses these calls for API keys, so `inviteMember()` and
`removeMember()` are deprecated.

---

## Error handling

Failed HTTP requests throw a `TrattoError` with `code`, `statusCode`, an optional `docs` URL and,
on validation errors (422), an optional `details` array that says which field is wrong
(requires `@tratto/email` 1.6.0 or later). When the API says what to do next, the error also carries
`suggestion`, a string; it is `undefined` when the API sends none (requires `@tratto/email` 1.8.0 or later).

A request that exceeds the `timeout` option throws a `TrattoError` with `code: 'timeout'` and
`statusCode: 0`: no response arrived, so the request may or may not have been processed. To retry an
email send safely, send it again with the same `idempotencyKey` argument.

```ts
import { Tratto, TrattoError } from '@tratto/email';

try {
  await tratto.emails.send({ from: '...', to: '...', subject: '...', html: '...' });
} catch (err) {
  if (err instanceof TrattoError) {
    console.error(`[${err.statusCode}] ${err.code}: ${err.message}`);
    if (err.suggestion) console.error('Next step:', err.suggestion);
    if (err.docs) console.error('Docs:', err.docs);
  } else {
    throw err;
  }
}
```

---

## TypeScript

Full type declarations are exported:

```ts
import type {
  SendEmailParams,
  BatchEmailParams,
  SendBatchResponse,
  EmailDetail,
  EmailEvent,
  PaginatedResponse,
  Contact,
  Audience,
  Campaign,
  CampaignPausedReason,
  CampaignStatsDetail,
  Template,
  Webhook,
  Domain,
  AnalyticsSummary,
  TimeseriesPoint,
  Flow,
  Workspace,
  WorkspaceLimits,
  WorkspaceMember,
} from '@tratto/email';
```

---

## Examples

See the [`examples/`](examples/) folder:

| File | Description |
|---|---|
| [`send-email.ts`](examples/send-email.ts) | Send transactional emails (HTML, template, with idempotency, in a batch), read the timeline |
| [`contacts.ts`](examples/contacts.ts) | Contact management and CSV bulk import |
| [`audiences.ts`](examples/audiences.ts) | Rule-based audiences, adding contacts to one |
| [`campaign.ts`](examples/campaign.ts) | Create, configure, send, unschedule and pause a marketing campaign |
| [`templates.ts`](examples/templates.ts) | Template life cycle: create, edit, versions, test send, delete |
| [`analytics.ts`](examples/analytics.ts) | Fetch delivery metrics and daily timeseries |
| [`webhook.ts`](examples/webhook.ts) | Register a webhook and inspect delivery history |
| [`domains.ts`](examples/domains.ts) | Add a sending domain, print its DNS records, verify it |
| [`flows.ts`](examples/flows.ts) | Automation flows (needs an API key with the `*` permission) |
| [`workspace.ts`](examples/workspace.ts) | Workspace settings, per-send-type senders, members |
| [`nextjs.ts`](examples/nextjs.ts) | Next.js App Router route handler sending a welcome email |
| [`express.ts`](examples/express.ts) | Express route sending a password-reset email |
| [`fastify.ts`](examples/fastify.ts) | Fastify route sending an order-confirmation email via template |
| [`smoke.ts`](examples/smoke.ts) | Runnable round-trip against a real API in test mode ([how to run](CONTRIBUTING.md#manual-smoke-test)) |

Every example is type-checked and linted with the rest of the repo, so a
renamed method breaks the build instead of a user's integration.

Run any example with [tsx](https://github.com/privatenumber/tsx):

```bash
TRATTO_API_KEY=tratto_live_... npx tsx examples/send-email.ts
```

The examples are written the way you would use the SDK, against real
resources: read them before you run them.

---

## Contributing

Issues and PRs welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
