import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Tratto } from '../client';
import type { CampaignPausedReason } from '../types';

const API_KEY = 'tratto_test_key';
const BASE = 'https://api.tratto.email';
const mock = (data: unknown, status = 200) =>
  vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, statusText: 'OK', json: () => Promise.resolve(data) });
const fetchCalls = () => (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;

const CAMPAIGN = { id: 'cmp_1', name: 'Test', status: 'draft', templateId: 'tpl_1', audienceId: 'aud_1', fromName: 'Acme', fromEmail: 'a@b.com', replyTo: null, subjectA: 'Hello', subjectB: null, scheduledAt: null, sentAt: null, stats: {}, createdAt: '' };

describe('CampaignsResource', () => {
  let tratto: Tratto;
  beforeEach(() => { tratto = new Tratto(API_KEY); });
  afterEach(() => vi.unstubAllGlobals());

  it('create() POSTs to /v1/campaigns', async () => {
    vi.stubGlobal('fetch', mock({ data: { id: 'cmp_1' } }));
    const result = await tratto.campaigns.create({ name: 'Test', templateId: 'tpl_1', audienceId: 'aud_1', fromName: 'Acme', fromEmail: 'a@b.com', subjectA: 'Hi' });
    const [url, init] = fetchCalls()[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/v1/campaigns`);
    expect(init.method).toBe('POST');
    expect(result).toEqual({ id: 'cmp_1' });
  });

  it('create() sends replyTo in the POST body', async () => {
    vi.stubGlobal('fetch', mock({ data: { id: 'cmp_1' } }));
    await tratto.campaigns.create({ name: 'Test', templateId: 'tpl_1', audienceId: 'aud_1', fromName: 'Acme', fromEmail: 'a@b.com', replyTo: 'support@b.com', subjectA: 'Hi' });
    const [, init] = fetchCalls()[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({ replyTo: 'support@b.com' });
  });

  it('update() PATCHes /v1/campaigns/:id and returns the campaign with replyTo', async () => {
    vi.stubGlobal('fetch', mock({ data: { ...CAMPAIGN, replyTo: 'support@b.com' } }));
    const campaign = await tratto.campaigns.update('cmp_1', { replyTo: 'support@b.com' });
    const [url, init] = fetchCalls()[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1`);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ replyTo: 'support@b.com' });
    // Typed read, no cast: fails typecheck if replyTo leaves Campaign.
    const replyTo: string | null = campaign.replyTo;
    expect(replyTo).toBe('support@b.com');
  });

  it('update() sends replyTo: null to remove it', async () => {
    vi.stubGlobal('fetch', mock({ data: CAMPAIGN }));
    const campaign = await tratto.campaigns.update('cmp_1', { replyTo: null });
    const [, init] = fetchCalls()[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ replyTo: null });
    expect(campaign.replyTo).toBeNull();
  });

  it('list() GETs /v1/campaigns with status filter', async () => {
    const page = { data: [CAMPAIGN], pagination: { hasMore: false, nextCursor: null } };
    vi.stubGlobal('fetch', mock(page));
    const result = await tratto.campaigns.list({ status: 'draft' });
    const [url] = fetchCalls()[0] as [string];
    expect(url).toContain('status=draft');
    expect(result.data).toHaveLength(1);
  });

  it('get() GETs /v1/campaigns/:id', async () => {
    vi.stubGlobal('fetch', mock({ data: CAMPAIGN }));
    const result = await tratto.campaigns.get('cmp_1');
    const [url] = fetchCalls()[0] as [string];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1`);
    expect((result as { id: string }).id).toBe('cmp_1');
  });

  // Reading `pausedReason` off the returned Campaign without a cast is the
  // point: if the field leaves the type, `npm run typecheck` fails here.
  it('get() exposes pausedReason on a self-paused campaign', async () => {
    vi.stubGlobal('fetch', mock({ data: { ...CAMPAIGN, status: 'paused', pausedReason: 'bounce_rate' } }));
    const campaign = await tratto.campaigns.get('cmp_1');
    expect(campaign.pausedReason).toBe('bounce_rate');
  });

  it('get() types the quota_unavailable pause reason', async () => {
    vi.stubGlobal('fetch', mock({ data: { ...CAMPAIGN, status: 'paused', pausedReason: 'quota_unavailable' } }));
    const campaign = await tratto.campaigns.get('cmp_1');
    const reason: CampaignPausedReason | null = 'quota_unavailable';
    expect(campaign.pausedReason).toBe(reason);
  });

  it('get() types the template_unsafe pause reason', async () => {
    vi.stubGlobal('fetch', mock({ data: { ...CAMPAIGN, status: 'paused', pausedReason: 'template_unsafe' } }));
    const campaign = await tratto.campaigns.get('cmp_1');
    const reason: CampaignPausedReason | null = 'template_unsafe';
    expect(campaign.pausedReason).toBe(reason);
  });

  it('getStats() GETs /v1/campaigns/:id/stats', async () => {
    vi.stubGlobal('fetch', mock({ data: { campaignId: 'cmp_1', status: 'completed', stats: {}, rates: {} } }));
    await tratto.campaigns.getStats('cmp_1');
    const [url] = fetchCalls()[0] as [string];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1/stats`);
  });

  it('send() POSTs to /v1/campaigns/:id/send', async () => {
    vi.stubGlobal('fetch', mock({ data: { status: 'sending' } }));
    const result = await tratto.campaigns.send('cmp_1');
    const [url, init] = fetchCalls()[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1/send`);
    expect(init.method).toBe('POST');
    expect(result).toEqual({ status: 'sending' });
  });

  it('send() serialises scheduledAt Date to ISO string in body', async () => {
    vi.stubGlobal('fetch', mock({ data: { status: 'scheduled' } }));
    const date = new Date('2025-07-01T09:00:00.000Z');
    await tratto.campaigns.send('cmp_1', { scheduledAt: date });
    const [, init] = fetchCalls()[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body['scheduledAt']).toBe('2025-07-01T09:00:00.000Z');
  });

  it('send() passes scheduledAt through unchanged when it is already a string', async () => {
    vi.stubGlobal('fetch', mock({ data: { status: 'scheduled' } }));
    await tratto.campaigns.send('cmp_1', { scheduledAt: '2025-07-01T09:00:00.000Z' });
    const [, init] = fetchCalls()[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body['scheduledAt']).toBe('2025-07-01T09:00:00.000Z');
  });

  it('unschedule() POSTs to /v1/campaigns/:id/unschedule and unwraps the envelope', async () => {
    vi.stubGlobal('fetch', mock({ data: { id: 'cmp_1', status: 'draft', scheduledAt: null } }));
    const result = await tratto.campaigns.unschedule('cmp_1');
    const [url, init] = fetchCalls()[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1/unschedule`);
    expect(init.method).toBe('POST');
    expect(result).toEqual({ id: 'cmp_1', status: 'draft', scheduledAt: null });
  });

  // The route has three different 409s (send already started, test wave in
  // flight, any other status) and they share one code: whatever they say, the
  // SDK must surface it as a TrattoError the caller can branch on.
  it('unschedule() surfaces a 409 as a TrattoError carrying the API message', async () => {
    vi.stubGlobal('fetch', mock({ error: { code: 'CONFLICT', message: 'This campaign has already sent a test wave of 500 emails and is waiting for its bounce rate before sending the rest. It can no longer be unscheduled.' } }, 409));
    await expect(tratto.campaigns.unschedule('cmp_1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
      message: expect.stringContaining('test wave'),
    });
  });

  it('pause() POSTs to /v1/campaigns/:id/pause', async () => {
    vi.stubGlobal('fetch', mock({ data: { status: 'paused' } }));
    await tratto.campaigns.pause('cmp_1');
    const [url] = fetchCalls()[0] as [string];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1/pause`);
  });

  it('testSend() POSTs to /v1/campaigns/:id/test-send', async () => {
    vi.stubGlobal('fetch', mock({ data: { emailId: 'em_1' } }));
    const result = await tratto.campaigns.testSend('cmp_1', 'me@example.com');
    const [url, init] = fetchCalls()[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/v1/campaigns/cmp_1/test-send`);
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body['to']).toBe('me@example.com');
    expect(result).toEqual({ emailId: 'em_1' });
  });
});
