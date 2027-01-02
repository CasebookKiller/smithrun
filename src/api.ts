// src/api.ts

import { API_BASE } from './config';
import { reportClientError } from './lib/errorLog';

export interface User {
  id: string;
  email: string | null;
  username: string | null;
  displayName: string | null;
  role: Role;
}

export interface AuthProviderInfo {
  id: string;
  label: string;
  icon: string;
}

export interface ReferralInfo {
  code: string;
  link: string;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  invitedCount: number;
  /** Открывает ли код регистрацию сейчас (закрытая регистрация: только владелец). */
  usable?: boolean;
}

export type KnowledgeType = 'article' | 'term' | 'event' | 'person';
export type KnowledgeStatus = 'draft' | 'published';
export type KnowledgeRubric =
  | 'training'
  | 'beginner'
  | 'analysis'
  | 'person'
  | 'event'
  | 'term'
  | 'news'
  | 'afisha'
  | 'other';

export interface Announcement {
  id: string;
  kind: 'info' | 'help' | 'update';
  title: string;
  body: string;
  cta_label: string | null;
  cta_url: string | null;
  published_at: string;
}

export interface KnowledgeItem {
  id: string;
  type: KnowledgeType;
  slug: string;
  title: string;
  excerpt: string | null;
  body?: string;
  cover_url: string | null;
  tags: string[];
  rubric: KnowledgeRubric;
  status: KnowledgeStatus;
  published_at: string | null;
  editorial_approved_at: string | null;
  created_at?: string;
  updated_at: string;
  seo_title?: string | null;
  seo_description?: string | null;
  social_title?: string | null;
  social_text?: string | null;
}

export interface KnowledgeInput {
  type: KnowledgeType;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverUrl: string;
  tags: string;
  rubric: KnowledgeRubric;
  status: KnowledgeStatus;
  publishedAt: string;
  seoTitle: string;
  seoDescription: string;
  socialTitle: string;
  socialText: string;
}

export type RaceCatalogStatus =
  | 'candidate'
  | 'needs_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export interface RaceSourceLink {
  source: string;
  external_id: string;
  url: string | null;
}

export interface RaceCatalogItem {
  id: string;
  source: string;
  external_id: string;
  title: string;
  date: string;
  date_end: string | null;
  city: string | null;
  region: string | null;
  distances: string | null;
  event_type: string | null;
  url: string | null;
  official_url: string | null;
  status: RaceCatalogStatus;
  source_links: RaceSourceLink[];
  fingerprint: string | null;
  editor_note: string | null;
  editor_pick: boolean;
  score: number;
  verified_at: string | null;
  verified_by: string | null;
  needs_review_reason: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  fetched_at: string;
  last_seen_at: string | null;
  missing_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RaceCatalogStats {
  candidate: number;
  needs_review: number;
  approved: number;
  rejected: number;
  archived: number;
  queue: number;
  all: number;
}

export interface RaceCatalogFetchResult {
  source: string;
  ok: boolean;
  found: number;
  filtered: number;
  inserted: number;
  updated: number;
  error?: string;
}

export interface SocialAccount {
  id: string;
  platform: 'vk' | 'instagram' | 'telegram' | 'facebook' | string;
  external_id: string;
  handle: string | null;
  url: string;
  title: string | null;
  city: string | null;
  gender: string | null;
  kind: string;
  source: string;
  source_url: string | null;
  score: number;
  status:
    | 'candidate'
    | 'approved'
    | 'rejected'
    | 'followed'
    | 'follow_back'
    | 'no_follow_back'
    | 'unfollowed'
    | 'skipped';
  note: string | null;
  raw: Record<string, unknown>;
  followed_at: string | null;
  last_checked_at: string | null;
  last_post_at: string | null;
  activity_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VkAutopostSettings {
  enabled: boolean;
  runCards: boolean;
  requirePhoto: boolean;
  weekly: boolean;
  monthly: boolean;
  wall: boolean;
  story: boolean;
  delayMinutes: number;
  publishHour: number;
}

export interface VkAutopostOverview {
  ok: true;
  settings: VkAutopostSettings;
  latestRun: {
    trackId: string;
    date: string;
    distanceKm: number | null;
    hasPhoto: boolean;
  } | null;
  recentRuns: Array<{
    id: string;
    trackId: string;
    date: string;
    distanceKm: number | null;
    status: string;
    scheduledAt: string;
    sentAt: string | null;
    wallStatus: string | null;
    wallError: string | null;
    storyStatus: string | null;
    storyError: string | null;
    wallPostId: string | null;
  }>;
  recentPeriods: Array<{
    id: string;
    kind: string;
    periodKey: string;
    label: string;
    status: string;
    scheduledAt: string;
    sentAt: string | null;
    wallStatus: string | null;
    wallError: string | null;
    storyStatus: string | null;
    storyError: string | null;
  }>;
}

export interface RunPhotoInfo {
  trackId: string;
  mime: string;
  bytes: number;
  takenAt: string;
  uploadedAt: string;
}

export interface RunPublicationInfo {
  status: 'queued' | 'already_published' | 'skipped';
  reason?: string;
  publicationId?: string;
  scheduledAt?: string;
  cards?: string[];
  scheduledCount?: number;
}

export interface SocialDiscoveryStats {
  all: number;
  byStatus: Record<string, number>;
  byPlatform: Record<string, number>;
  friendsEdges?: number;
  capabilities: {
    vkUserToken: boolean;
    vkUserMeta?: {
      userId?: string | null;
      name?: string | null;
      screenName?: string | null;
      source?: string | null;
    } | null;
  };
}

export interface PublicRaceItem {
  id: string;
  title: string;
  date: string;
  city: string | null;
  region: string | null;
  distances: string | null;
  event_type: string | null;
  url: string | null;
  source: string;
  editor_note: string | null;
  editor_pick: boolean;
  verified_at: string | null;
}

export interface KnowledgeSearchItem extends KnowledgeItem {
  snippet?: string | null;
  rank?: number;
}

export interface KnowledgeSearchResult {
  ok: true;
  query: string;
  items: KnowledgeSearchItem[];
  groups: Record<KnowledgeType, KnowledgeSearchItem[]>;
  races: PublicRaceItem[];
  total: number;
}


export interface Tag {
  id: string;
  name: string;
  color: string | null;
  count?: number;
}

export type Role = 'owner' | 'admin' | 'user';

export interface AppConfig {
  ok: true;
  env: 'production' | 'development';
  testAccessOpen?: boolean;
  brandName: string;
  publicAppUrl?: string;
  ultraProfilesEnabled?: boolean;
  proPlansEnabled?: boolean;
  telegramLandingEnabled?: boolean;
  aboutPageEnabled?: boolean;
  coachContourEnabled?: boolean;
}

export interface AboutSection {
  title: string;
  body: string;
}

export interface AboutTimelineItem {
  label: string;
  text: string;
}

export interface AboutContent {
  kicker: string;
  title: string;
  subtitle: string;
  lead: string;
  photoUrl: string | null;
  sections: AboutSection[];
  timeline: AboutTimelineItem[];
  techTitle: string;
  techText: string;
  closing: string;
  updatedAt?: string | null;
}

export interface PersonalToken {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface ApiAuditEntry {
  id: string;
  tokenId: string | null;
  tokenName: string | null;
  tokenPrefix: string | null;
  kind: string;
  action: string;
  status: number;
  durationMs: number | null;
  ip: string | null;
  createdAt: string;
}

export interface BillingTariff {
  code: string;
  title: string;
  amountRub: number;
  periodDays: number | null;
  recurring: boolean;
  aiActions: number;
  active: boolean;
  sort: number;
  meta: Record<string, unknown>;
}

export interface BillingState {
  ok: true;
  plan: 'free' | 'pro' | 'founder';
  status: 'inactive' | 'active';
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  autoRenew: boolean;
  cancelAtPeriodEnd: boolean;
  trialUsed: boolean;
  isPro: boolean;
  isTrial: boolean;
  trialDays: number;
  trialDaysLeft: number | null;
  trialEligible: boolean;
  tariffCode: string | null;
  nextTariffCode: string | null;
  paymentMethodSaved: boolean;
  renewalError: string | null;
  renewalAttempts: number;
  source: string | null;
  ai: {
    monthlyLimit: number;
    monthlyUsed: number;
    extraLeft: number;
    totalLeft: number;
  };
  testMode: boolean;
  yookassaConfigured: boolean;
  proPlansEnabled?: boolean;
  hasProAccess?: boolean;
}

export interface MaxFunnelStatus {
  ok: true;
  configured: boolean;
  linked: boolean;
  botStarted: boolean;
  botStartedAt: string | null;
  channelSubscribed: boolean;
  channelCheckedAt: string | null;
  channelUrl: string;
  botUrl: string;
  botUsername: string;
  maxUsername: string | null;
}

export interface PublicProfileSettings {
  enabled: boolean;
  slug: string;
  indexable: boolean;
  city: string;
  bio: string;
  avatarUrl: string | null;
  showRecords: boolean;
  showSummary: boolean;
  showVolume: boolean;
  showMedals: boolean;
  suggestedSlug?: string;
}

export interface PublicProfileRecord {
  distanceKm: number;
  label: string;
  timeSec: number | null;
  date: string | null;
  name: string | null;
  source: 'run' | 'race' | null;
}

export interface PublicProfileMedalProgress {
  current: number;
  target: number;
  percent: number;
  label: string;
}

export interface PublicProfileMedal {
  key: string;
  title: string;
  description: string;
  group: string;
  category: 'record' | 'achievement';
  image: string;
  earned: boolean;
  awardedAt: string | null;
  achievedAt: string | null;
  metaText: string | null;
  progress: PublicProfileMedalProgress | null;
}

export interface PublicProfileData {
  slug: string;
  displayName: string;
  username: string | null;
  memberSince: string;
  indexable: boolean;
  city: string | null;
  bio: string | null;
  avatarUrl: string | null;
  showRecords: boolean;
  showSummary: boolean;
  showVolume: boolean;
  showMedals: boolean;
  summary: {
    runs: number;
    distanceKm: number;
    durationSec: number;
    longestKm: number;
    firstDate: string | null;
    lastDate: string | null;
  };
  records: PublicProfileRecord[];
  volume: Array<{ month: string; distanceKm: number; runs: number }>;
  medals: PublicProfileMedal[];
  totalMedals: number;
  earnedMedals: number;
}

export interface ClientErrorItem {
  id: string;
  user_id: string | null;
  user_email: string | null;
  username: string | null;
  message: string;
  stack: string | null;
  context: string | null;
  url: string | null;
  user_agent: string | null;
  status_code: number | null;
  method: string | null;
  path: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface ClientErrorsResponse {
  ok: true;
  items: ClientErrorItem[];
  counts: { total24h: number; total7d: number; open: number };
}

export interface ProviderSyncLogItem {
  id: string;
  provider: string;
  status: 'ok' | 'error';
  synced: number;
  error: string | null;
  trigger: string;
  duration_ms: number | null;
  created_at: string;
}

export interface FunnelAnalytics {
  ok: true;
  platform: 'telegram' | 'max';
  generatedAt: string;
  steps: {
    botStarted: number;
    channelSubscribed: number;
    bonusGranted: number;
    invitesSent: number;
  };
  conversion: {
    startToSubscribed: number;
    subscribedToBonus: number;
    startToBonus: number;
  };
  daily: Array<{
    date: string;
    botStarted: number;
    channelSubscribed: number;
    bonusGranted: number;
  }>;
  sources: Array<{
    source: string;
    botStarted: number;
    channelSubscribed: number;
    bonusGranted: number;
  }>;
  variants: Array<{
    variant: string;
    shown: number;
    clicks: number;
    clickRate: number;
    botStarted: number;
    channelSubscribed: number;
    bonusGranted: number;
  }>;
  recent: Array<{
    id: string;
    event: string;
    platform: string;
    userId: string | null;
    telegramUserId: string | null;
    userName: string | null;
    source: string | null;
    meta: Record<string, unknown>;
    createdAt: string;
  }>;
}

export interface ActivationCodeKindInfo {
  kind: string;
  title: string;
  short: string;
  days: number;
  aiActions: number;
}

export interface ActivationCodeView {
  id: string;
  code: string | null;
  hint: string;
  kind: string;
  title: string;
  days: number;
  aiActions: number;
  batch: string | null;
  status: 'unused' | 'used' | 'revoked' | 'expired';
  expiresAt: string | null;
  revokedAt: string | null;
  usedBy: string | null;
  usedByEmail: string | null;
  usedByName: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface TelegramFunnelStatus {
  ok: true;
  configured: boolean;
  linked: boolean;
  botStarted: boolean;
  botStartedAt: string | null;
  channelSubscribed: boolean;
  channelCheckedAt: string | null;
  channelUrl: string;
  botUrl: string;
  channelUsername: string;
  botUsername: string;
  telegramUsername: string | null;
  bonusDays: number;
  bonusGranted: boolean;
  bonusGrantedAt: string | null;
  bonusGrantedNow?: boolean;
}

export interface Identity {
  provider: string;
  created_at: string;
  meta: Record<string, unknown>;
}

export interface AdminUser {
  id: string;
  email: string | null;
  username: string | null;
  display_name: string | null;
  role: Role;
  created_at: string;
  last_login_at: string | null;
  subscription_plan?: string | null;
  subscription_status?: string | null;
  subscription_until?: string | null;
  subscription_source?: string | null;
  trial_used?: boolean | null;
}

export interface AdminTestingPeriod {
  ok: true;
  endsAt: string | null;
  daysLeft: number | null;
}

export interface AdminBillingReceipt {
  id: string;
  paymentId: string;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  serviceName: string;
  amountRub: number;
  status: string;
  source: string;
  receiptUuid: string | null;
  receiptUrl: string | null;
  error: string | null;
  attempts: number;
  emailSentAt: string | null;
  issuedAt: string | null;
  canceledAt: string | null;
  cancellationComment: string | null;
  createdAt: string;
  paidAt: string | null;
  tariffCode: string;
  purpose: string;
}

export interface AdminBillingReceipts {
  ok: true;
  items: AdminBillingReceipt[];
  counts: Record<string, number>;
  enabled: boolean;
  npd: {
    configured: boolean;
    inn: string | null;
    sessionFile: string;
  };
}

export interface AdminBillingReceiptEmailPreview {
  ok: true;
  subject: string;
  html: string;
  text: string;
  sample: boolean;
}

export interface AdminBillingPayment {
  id: string;
  providerPaymentId: string | null;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  tariffCode: string;
  tariffTitle: string | null;
  purpose: string;
  amountRub: number;
  refundedRub: number;
  pendingRefundRub: number;
  remainingRub: number;
  status: string;
  test: boolean;
  paidAt: string | null;
  createdAt: string;
  receiptStatus: string | null;
  receiptUuid: string | null;
  receiptUrl: string | null;
}

export interface AdminBillingRefund {
  id: string;
  paymentId: string;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  tariffCode: string;
  providerPaymentId: string | null;
  providerRefundId: string | null;
  amountRub: number;
  status: string;
  reason: string | null;
  revokeAccess: boolean;
  error: string | null;
  cancellationDetails: unknown;
  createdAt: string;
  succeededAt: string | null;
  canceledAt: string | null;
}

export interface AdminGarminUser extends AdminUser {
  allowed: boolean;
}

export interface AdminGarminAccess {
  ok: true;
  enabled: boolean;
  configured?: boolean;
  items: AdminGarminUser[];
}

export interface AdminReferralToken {
  code: string | null;
  hint: string;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  usable: boolean;
  invitedCount: number;
}

export interface AdminReferralUser {
  id: string;
  username: string | null;
  displayName: string | null;
  email: string | null;
  role: Role;
  createdAt: string;
  referral: AdminReferralToken | null;
  referredBy: {
    id: string;
    username: string | null;
    displayName: string | null;
    email: string | null;
  } | null;
}

export interface AdminReferrals {
  ok: true;
  totals: {
    users: number;
    referred: number;
    referralOwners: number;
    invited: number;
  };
  items: AdminReferralUser[];
}

export interface MethodologyVersionCurrent {
  key: string;
  label: string;
  version: string;
  hint: string;
}

export interface MethodologyVersionEntry {
  id: number;
  scope: string;
  scopeLabel: string;
  version: string;
  title: string;
  changes: string;
  affects: string | null;
  createdAt: string;
  author: string | null;
}

export interface AdminMethodologyVersions {
  ok: true;
  current: MethodologyVersionCurrent[];
  scopes: Array<{ value: string; label: string }>;
  items: MethodologyVersionEntry[];
}

export interface AdminSettings {
  ok: true;
  activeEnv: 'production' | 'development';
  brands: { production: string; development: string };
  registrationOpen: boolean;
  publicAppUrl: string;
}

export interface AiUsageRow {
  id: string;
  name: string | null;
  callsDay: number;
  tokensDay: number;
  costDay: number;
  callsWeek: number;
  tokensWeek: number;
  costWeek: number;
  callsMonth: number;
  tokensMonth: number;
  costMonth: number;
  callsTotal: number;
  tokensTotal: number;
  costTotal: number;
}

export interface AdminSystem {
  host: string;
  uptimeSec: number;
  load1: number;
  load5: number;
  load15: number;
  cpuCount: number;
  memTotalBytes: number;
  memFreeBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
  diskUsedBytes?: number;
  diskBreakdown?: Array<{ key: string; label: string; bytes: number }>;
  api: { uptimeSec: number; rssBytes: number; heapUsedBytes: number };
  db: { sizeBytes: number; connections: number; startedAt: string | null };
  counts: { users: number; entries: number; aiCalls: number };
  routesWorker?: {
    ok: boolean;
    lastSeenAt: string | null;
    ageSec: number | null;
  };
  telegramGateway?: {
    configured: boolean;
    mode: 'gateway' | 'direct';
    ok: boolean | null;
    latencyMs: number | null;
    error: string | null;
  };
}

export interface AdminCloudService {
  service: string;
  cost: number;
  costWithVat: number;
}

export interface AdminCloud {
  configured: boolean;
  periodStart?: string;
  periodEnd?: string;
  total?: number;
  totalWithVat?: number;
  byService?: AdminCloudService[];
  balance?: number | null;
  agreementActive?: boolean | null;
  balanceError?: string | null;
  error?: string;
}

export interface TrainingRunStrides {
  count: number;
  medianSec: number;
  segments: Array<{ m: number; sec: number }>;
  sampleSec: number;
}

export interface QualityCandidate {
  kind: 'intervals' | 'tempo' | 'fartlek' | 'progression' | 'hills';
  count: number;
  effortDistanceM: number;
  effortPaceSecPerKm: number;
  recoverySec: number | null;
  confidence: number;
}

export interface QualityPatterns {
  baselinePaceSecPerKm: number;
  blocks: Array<{
    startSec: number;
    endSec: number;
    durationSec: number;
    distanceM: number;
    paceSecPerKm: number;
    endMarkM: number;
  }>;
  candidates: QualityCandidate[];
}

export interface RunSplit {
  km: number;
  distanceM: number;
  durationSec: number;
  paceSecPerKm: number;
  gapPaceSecPerKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  elevationGain: number;
}

export interface RunIntervalStats {
  durationSec: number;
  distanceM: number;
  paceSecPerKm: number;
  gapPaceSecPerKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  elevationGain: number;
}

export interface RunIntervalGroup {
  repeat: number;
  work: RunIntervalStats;
  recovery: RunIntervalStats | null;
}

export interface RunIntervalSegment extends RunIntervalStats {
  type: 'work' | 'recovery';
  startSec: number;
  endSec: number;
}

export interface RunIntervals {
  kind: 'none' | 'intervals' | 'tempo' | 'strides' | 'fartlek';
  autoLaps: boolean;
  groups: RunIntervalGroup[];
  segments: RunIntervalSegment[];
}

export interface PaceModel {
  type: 'CS';
  criticalSpeedMps: number;
  criticalPaceSecPerKm: number;
  dPrimeM: number;
  r2: number;
  anchorDistances: number[];
}

export interface RunAnalytics {
  source: string;
  durationSec: number;
  avgHr: number | null;
  restingHr: number | null;
  maxHr: number | null;
  lthr: number | null;
  trimp: number | null;
  trainingLoad: number | null;
  paceLoad: number | null;
  intensity: number | null;
  hrZoneTimes: number[] | null;
  thresholdsHrZones: number[];
  gapPaceSec: number | null;
  paceZoneTimes: number[] | null;
  gapZoneTimes: number[] | null;
  bestEfforts: Array<{ d: number; t: number }> | null;
  hrCurve: Array<{ durationSec: number; hr: number }> | null;
  intervals: RunIntervals | null;
  splits: RunSplit[] | null;
  efficiencyFactor: number | null;
  decouplingPct: number | null;
  weatherGapPaceSec: number | null;
  weatherPenaltyPct: number | null;
  hrSpikesFixed: number;
  timeEfforts: Array<{
    durationSec: number;
    distanceM: number;
    paceSecPerKm: number;
    startSec: number;
  }> | null;
  thresholdPaceSec: number | null;
  thresholdSource: string | null;
  paceZoneDefs: Array<{
    key: string;
    label: string;
    fromPaceSecPerKm: number | null;
    toPaceSecPerKm: number | null;
  }>;
  paceModel: PaceModel | null;
}

export interface PaceCurvePoint {
  distanceM: number;
  timeSec: number;
  paceSecPerKm: number;
  speedMps: number;
  date: string;
  trackId: string;
}

export interface PaceCurveData {
  ok: true;
  days: number;
  from: string;
  to: string;
  runsCount: number;
  points: PaceCurvePoint[];
  paceModel: PaceModel | null;
  thresholdPaceSec: number | null;
  thresholdSource: 'profile' | 'critical_speed' | null;
}

export interface HrCurveData {
  ok: true;
  days: number;
  points: Array<{
    durationSec: number;
    hrBpm: number;
    date: string;
    trackId: string;
  }>;
}

export interface TotalsRow {
  key: string;
  from: string;
  to: string;
  runs: number;
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number | null;
  avgHr: number | null;
  elevationGain: number;
  trainingLoad: number;
  trimp: number;
  qualityRuns: number;
  ctlAvg: number | null;
  atlAvg: number | null;
}

export type TotalsGroupBy = 'day' | 'week' | 'month' | 'year' | 'all';

export interface RunTotalsData {
  ok: true;
  from: string;
  to: string;
  groupBy: TotalsGroupBy;
  totals: Omit<TotalsRow, 'key' | 'from' | 'to'>;
  rows: TotalsRow[];
}

export interface CompareRunsData {
  ok: true;
  a: {
    trackId: string;
    date: string;
    name: string | null;
    distanceKm: number;
    durationSec: number;
    paceSecPerKm: number | null;
    avgHr: number | null;
    maxHr: number | null;
    elevationGain: number | null;
    effort: string | null;
    source: string;
    metrics: {
      trainingLoad: number | null;
      intensity: number | null;
      gapPaceSec: number | null;
      paceLoad: number | null;
      trimp: number | null;
    };
    splits: RunSplit[];
  };
  b: CompareRunsData['a'];
  diff: {
    distanceKm: number;
    durationSec: number;
    paceSecPerKm: number | null;
    avgHr: number | null;
    trainingLoad: number | null;
    gapPaceSec: number | null;
  };
  splits: Array<{
    index: number;
    km: number | null;
    a: RunSplit | null;
    b: RunSplit | null;
    deltaPaceSec: number | null;
  }>;
}

export interface IntervalGrade {
  planWorkout: {
    id: string;
    date: string;
    type: string;
    note: string | null;
    targetPaceSec: number;
    distanceKm: number | null;
  };
  basis: 'intervals' | 'overall';
  targetPaceSecPerKm: number;
  actualPaceSecPerKm: number;
  deltaSecPerKm: number;
  deltaPct: number;
  status: 'faster' | 'on_target' | 'slower';
  groups: Array<{
    repeat: number;
    paceSecPerKm: number;
    deltaSecPerKm: number;
    deltaPct: number;
    status: 'faster' | 'on_target' | 'slower';
  }>;
}

export interface FormProjectionPoint {
  date: string;
  load: number;
  ctl: number;
  atl: number;
  tsb: number;
  rampRate: number;
}

export interface FormProjectionData {
  from: string;
  to: string;
  current: FormProjectionPoint | null;
  race:
    | (FormProjectionPoint & {
        id: string | null;
        name: string | null;
        date: string;
        distanceKm: number | null;
        targetTimeSec: number | null;
      })
    | null;
  peak: FormProjectionPoint | null;
  series: FormProjectionPoint[];
  loadModel: { easy: number; long: number; quality: number };
}

export interface TimeRecordData {
  ok: true;
  days: number;
  points: Array<{
    durationSec: number;
    distanceM: number;
    paceSecPerKm: number;
    date: string;
    trackId: string;
  }>;
}

export interface Shoe {
  id: string;
  name: string;
  brand: string | null;
  startedOn: string | null;
  retiredOn: string | null;
  initialKm: number;
  targetKm: number;
  notes: string | null;
  createdAt: string;
  runKm: number;
  runs: number;
  totalKm: number;
  remainingKm: number;
}

export interface TrainingRunDetail {
  summary: TrainingRun & {
    strides?: TrainingRunStrides | null;
    qualityPatterns?: QualityPatterns | null;
    shoeId?: string | null;
    shoeName?: string | null;
  };
  detail: {
    secT: (number | null)[];
    hr: (number | null)[];
    speedKmh: (number | null)[];
    elevationM: (number | null)[];
    cadence: (number | null)[];
    latlng?: Array<[number, number] | null>;
    splits: Array<{ km: number; durationSec: number }>;
  } | null;
  analytics?: RunAnalytics | null;
  intervalGrade?: IntervalGrade | null;
  cached: boolean;
  error?: string;
}

export interface MarathonShapeComponent {
  key: string;
  label: string;
  score: number;
  weight: number;
  value: number | null;
  target: number | null;
  detail: string;
}

export interface InsightConfidence {
  confidence: 'high' | 'medium' | 'low';
  dataQuality: {
    runsCount: number;
    withStreams: number;
    withHr: number;
    withZones: number;
    longRunsCount: number;
    spanDays: number;
    weeksCovered: number;
    lastRunDate: string | null;
    missing: string[];
    limitations: string[];
  };
  formulaVersion: string;
}

export interface DistributionBuckets {
  available: boolean;
  totalSec: number;
  easySec: number;
  moderateSec: number;
  hardSec: number;
  easyShare: number | null;
  moderateShare: number | null;
  hardShare: number | null;
}

export interface TrainingDistributionData extends InsightConfidence {
  ok: true;
  from: string;
  to: string;
  days: number;
  groupBy: 'week' | 'month';
  summary: {
    totalSec: number;
    easySec: number;
    moderateSec: number;
    hardSec: number;
    easyShare: number | null;
    moderateShare: number | null;
    hardShare: number | null;
    qualitySessions: number;
    runsCount: number;
    source: 'hr' | 'pace' | 'fallback';
  };
  verdict: string;
  score: number | null;
  status: {
    label: string;
    tone: string;
  } | null;
  scoreReasons: string[];
  scoreBreakdown: {
    easyShare: number;
    intensityShare: number;
    hardShare: number;
    easyPenalty: number;
    intensityPenalty: number;
    hardPenalty: number;
  } | null;
  zones: {
    hr: DistributionBuckets;
    pace: DistributionBuckets;
    primary: DistributionBuckets;
  };
  groups: Array<{
    key: string;
    from: string;
    to: string;
    totalSec: number;
    easySec: number;
    moderateSec: number;
    hardSec: number;
    easyShare: number | null;
    moderateShare: number | null;
    hardShare: number | null;
    runs: number;
    qualitySessions: number;
  }>;
  targets: {
    easyShareMin: number;
    easyShareMax: number;
    hardShareMax: number;
  };
  limitations: string[];
}

export interface DurabilityRun {
  trackId: string;
  date: string;
  durationSec: number;
  distanceKm: number;
  ef: number | null;
  decouplingPct: number | null;
  fadePct: number | null;
  hrDriftPct: number | null;
  weatherPenaltyPct: number | null;
  weatherGapPaceSec: number | null;
  score: number | null;
  hasStreams: boolean;
}

export interface DurabilityData extends InsightConfidence {
  ok: true;
  from: string;
  to: string;
  days: number;
  minMinutes: number;
  score: number | null;
  verdict: string;
  trend: {
    direction: 'improving' | 'stable' | 'worsening' | 'unknown';
    deltaPct: number | null;
    windowDays: number;
    recentScore: number | null;
    previousScore: number | null;
  };
  summary: {
    longRunsCount: number;
    withDecouplingRuns: number;
    withFadeRuns: number;
    avgEf: number | null;
    avgDecouplingPct: number | null;
    avgFadePct: number | null;
    longestRunMin: number;
    scores: {
      decoupling: number | null;
      fade: number | null;
      regularity: number | null;
    };
    weights: { decoupling: number; fade: number; regularity: number };
  };
  groups: Array<{
    key: string;
    from: string;
    to: string;
    runs: number;
    avgScore: number | null;
    avgDecouplingPct: number | null;
    avgFadePct: number | null;
  }>;
  runs: DurabilityRun[];
  limitations: string[];
}

export interface MarathonShapeData {
  ok: true;
  generatedAt: string;
  today: string;
  score: number;
  status: string;
  confidence?: InsightConfidence['confidence'];
  dataQuality?: InsightConfidence['dataQuality'];
  formulaVersion?: string;
  target: {
    id: string | null;
    date: string;
    daysLeft: number;
    distanceKm: number | null;
    name: string | null;
    priority: string | null;
    targetTimeSec: number | null;
    source: string;
  } | null;
  components: MarathonShapeComponent[];
  limitingFactor: {
    key: string;
    label: string;
    score: number;
    detail: string;
  } | null;
  recommendations: string[];
  metrics: {
    ctl: number | null;
    tsb: number | null;
    avgWeeklyKm: number;
    longRuns8w: number;
    longestRunMin: number;
    qualityRuns6w: number;
  };
}

export interface VdotPaceRange {
  label: string;
  minSecPerKm: number;
  maxSecPerKm: number;
}

export interface EffectiveVdotData {
  ok: true;
  days: number;
  from: string;
  to: string;
  vdot: number | null;
  effectiveVo2max: number | null;
  confidence: 'low' | 'medium' | 'high';
  dataQuality?: InsightConfidence['dataQuality'];
  formulaVersion?: string;
  basedOn: Array<{
    distanceM: number;
    label: string;
    timeSec: number;
    paceSecPerKm: number;
    date: string;
    trackId: string | null;
    source: string;
    vdot: number;
    weight: number;
  }>;
  paces: Record<
    'easy' | 'marathon' | 'threshold' | 'interval' | 'repetition',
    VdotPaceRange
  > | null;
  note: string;
}

export interface TrainingStatusData {
  ok: true;
  generatedAt: string;
  date: string;
  confidence?: InsightConfidence['confidence'];
  dataQuality?: InsightConfidence['dataQuality'];
  formulaVersion?: string;
  trainingStatus: {
    code: string;
    label: string;
    tone: string;
    summary: string;
    reasons: string[];
  };
  readiness: {
    score: number | null;
    label: string;
    tone: string;
    summary: string;
  };
  load: {
    acute7: number;
    chronicWeekly: number;
    acwr: number | null;
    acwrZone: string | null;
    ctl: number | null;
    atl: number | null;
    tsb: number | null;
    rampRate: number | null;
    ctl28DaysAgo: number | null;
    ctlChange28d: number | null;
    ctlTrendPct: number | null;
  };
  components: Array<{
    key: string;
    label: string;
    value: number | null;
    unit: string;
    score: number;
    weight: number;
    detail: string;
  }>;
}

export interface SeasonSummary {
  runs: number;
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number | null;
  avgHr: number | null;
  elevationGain: number;
  trainingLoad: number;
  qualityRuns: number;
  longestRunKm: number;
}

export interface SeasonComparisonData {
  ok: true;
  generatedAt: string;
  today: string;
  currentYear: number;
  confidence?: InsightConfidence['confidence'];
  dataQuality?: InsightConfidence['dataQuality'];
  formulaVersion?: string;
  years: Array<SeasonSummary & { year: number; partial: boolean }>;
  ytdCompare: {
    currentYear: number;
    previousYear: number;
    through: string;
    current: SeasonSummary;
    previous: SeasonSummary;
    delta: {
      runs: number;
      distanceKm: number;
      durationSec: number;
      trainingLoad: number;
      qualityRuns: number;
      paceSecPerKm: number | null;
    };
  } | null;
}

export interface FitnessPoint {
  date: string;
  load: number;
  trimp?: number;
  ctl: number;
  atl: number;
  tsb: number;
  rampRate: number;
}

export interface FitnessRunPoint {
  trackId: string;
  date: string;
  name: string | null;
  durationMin: number;
  avgHr: number | null;
  lthr: number;
  restingHr: number;
  maxHr: number;
  trainingLoad: number;
  trimp: number;
  intensity: number | null;
  relativeImpulse: number | null;
  zoneTimes: number[] | null;
}

export interface FitnessData {
  ok: true;
  model: string;
  days: number;
  thresholds: {
    sex: 'male' | 'female';
    lthr: number;
    maxHr: number;
    restingHr: number;
    hrZones: number[];
    thresholdPaceSec: number | null;
    tanakaHrMax?: number | null;
    sources: Record<string, string>;
  };
  current: FitnessPoint | null;
  series: FitnessPoint[];
  runs?: FitnessRunPoint[];
  summary: {
    runs: number;
    totalLoad: number;
    weekLoad: number;
    prevWeekLoad: number;
    maxCtl: number;
    avgWeeklyLoad: number;
  };
  recent: Array<{
    trackId: string;
    date: string;
    name: string | null;
    distanceKm: number;
    durationSec: number;
    avgHr: number | null;
    trainingLoad: number;
    intensity: number | null;
    trimp: number;
    source: string;
    hasStreams: boolean;
  }>;
}

export interface PeriodRecapDay {
  date: string;
  actualKm: number;
  planKm: number;
}

export type RecapPeriod = 'week' | 'month' | 'quarter' | 'half' | 'year';

export interface PeriodRecapWeek {
  start: string;
  end: string;
  label: string;
  actualKm: number;
  planKm: number;
}

export interface PeriodRecapMonth {
  start: string;
  end: string;
  label: string;
  actualKm: number;
  planKm: number;
}

export interface PeriodRecap {
  period: RecapPeriod;
  start: string;
  end: string;
  label: string;
  phase: string | null;
  km: number;
  seconds: number;
  runs: number;
  activeDays: number;
  daysTotal: number;
  avgPaceSec: number | null;
  avgHr: number | null;
  elevationGain: number;
  longestKm: number | null;
  longestDate: string | null;
  bestWeekKm: number | null;
  bestWeekLabel: string | null;
  bestMonthKm: number | null;
  bestMonthLabel: string | null;
  qualityRuns: number;
  planKm: number | null;
  completionPct: number | null;
  sessionsDone: number;
  sessionsPlan: number;
  qualityDone: number;
  qualityPlan: number;
  longDone: number;
  longPlan: number;
  prevKm: number | null;
  deltaPct: number | null;
  daily: PeriodRecapDay[];
  weeks: PeriodRecapWeek[];
  months: PeriodRecapMonth[];
}

export interface VideoRenderVideo {
  slug: string;
  title: string;
  subtitle?: string;
  description?: string;
  theme?: 'dark' | 'light' | 'tiktok' | string;
  file: string;
  poster: string;
  url: string;
  posterUrl: string;
  durationSec?: number;
  tags?: string[];
}
export interface VideoRenderJob {
  id: string;
  kind: 'run' | 'week' | 'month' | 'quarter' | 'half' | 'year';
  renderer?: 'cloud' | 'local' | string;
  params: Record<string, unknown>;
  themes: string[];
  status: 'queued' | 'rendering' | 'done' | 'failed' | string;
  progress: number;
  result: { baseUrl?: string; videos?: VideoRenderVideo[] } | null;
  error: string | null;
  worker: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}
export interface OwnerStudioTemplateField {
  key: string;
  label?: string;
  default?: string;
  multiline?: boolean;
  auto?: boolean;
}

export interface OwnerStudioTemplate {
  id: string;
  group?: string;
  title?: string;
  description?: string;
  kind?: string;
  layout?: string;
  period?: string;
  autoFill?: string;
  music?: string;
  musicGain?: number;
  voice?: { voice?: string; lengthScale?: number; deep?: boolean };
  text?: string;
  fields?: OwnerStudioTemplateField[];
}

export interface OwnerStudioMusic {
  slug: string;
  title: string;
  mood?: string;
  bpm?: number | null;
  duration?: number | null;
}

export interface OwnerStudioVoiceItem {
  id: string;
  file: string;
  url: string;
  templateId: string;
  text: string;
  duration: number;
  voice: string;
  music: string;
  deep: boolean;
  lengthScale: number;
  musicGain: number;
  createdAt: string;
}

export interface OwnerYearSlide {
  key: string;
  label: string;
  text: string;
  defaultText?: string;
  selected: boolean;
}

export interface OwnerYearSlidesPayload {
  ok: true;
  year: number;
  recap: Record<string, unknown>;
  slides: OwnerYearSlide[];
  options: Record<string, unknown>;
  voice: {
    sessionId: string;
    totalDuration: number;
    previewUrl: string;
    slides: Array<{ key: string; text: string; slideDuration: number }>;
  } | null;
  voiceDirty: boolean;
  videos: Array<{
    file: string;
    url: string;
    theme: string;
    duration: number;
    withVoice: boolean;
    createdAt?: string;
  }>;
  updatedAt?: string | null;
}

export interface OwnerStudioVoiceFile {
  id: string;
  file: string;
  url: string;
  templateId: string;
  music: string;
  duration: number;
  createdAt: string;
  sizeBytes: number;
  text: string;
  active: boolean;
}

export interface OwnerStudioVideoItem {
  theme: string;
  file: string;
  url: string;
  duration: number;
}

export interface OwnerStudioVideoJob {
  id: string;
  template_id: string;
  templateTitle?: string;
  params: Record<string, unknown>;
  themes: string[];
  status: 'queued' | 'rendering' | 'done' | 'failed' | string;
  progress: number;
  result: {
    jobId?: string;
    templateId?: string;
    audioFile?: string;
    baseUrl?: string;
    videos?: OwnerStudioVideoItem[];
  } | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface OwnerStudioOptions {
  ok: true;
  version: number;
  templates: OwnerStudioTemplate[];
  catalog: Record<string, unknown>;
  music: OwnerStudioMusic[];
  defaults: {
    voice: string;
    lengthScale: number;
    musicGain: number;
    deep: boolean;
  };
}

export interface YearRecapPersona {
  key: string;
  title: string;
  subtitle: string;
}

export interface YearRecap {
  year: number;
  start: string;
  end: string;
  km: number;
  runs: number;
  seconds: number;
  activeDays: number;
  daysTotal: number;
  avgPaceSec: number | null;
  avgHr: number | null;
  elevationGain: number;
  qualityRuns: number;
  planKm: number | null;
  completionPct: number | null;
  longest: {
    km: number;
    date: string | null;
    name: string | null;
    durationSec: number | null;
    elevationGain: number | null;
  } | null;
  bestWeek: { km: number; start: string; end: string } | null;
  bestMonth: { km: number; label: string } | null;
  streak: { days: number; start: string; end: string } | null;
  favoriteWeekday: { label: string; days: number } | null;
  timeOfDay: { key: string; label: string; share: number } | null;
  months: Array<{
    month: number;
    start: string;
    label: string;
    km: number;
    runs: number;
    planKm: number;
  }>;
  daily: Array<{ date: string; actualKm: number; planKm: number }>;
  races: Array<{
    date: string;
    name: string | null;
    distanceKm: number;
    timeSec: number;
    paceSec: number | null;
  }>;
  records: Array<{
    label: string;
    distanceKm: number;
    timeSec: number;
    paceSec: number;
    date: string;
    name: string | null;
  }>;
  prevYearKm: number | null;
  deltaPct: number | null;
  persona: YearRecapPersona;
  restingHrTrend: {
    points: Array<{
      month: number;
      label: string;
      avg: number | null;
      count: number;
    }>;
    average: number | null;
    first: { month: number; label: string; avg: number } | null;
    last: { month: number; label: string; avg: number } | null;
    delta: number | null;
    measurements: number;
  };
  weightTrend: {
    points: Array<{
      month: number;
      label: string;
      avg: number | null;
      count: number;
    }>;
    average: number | null;
    first: { month: number; label: string; avg: number } | null;
    last: { month: number; label: string; avg: number } | null;
    delta: number | null;
    measurements: number;
  };
}

export interface FormModelCheck {
  key: string;
  label: string;
  have: number;
  need: number;
  ok: boolean;
  hint: string;
}

export interface FormModelPrediction {
  target: number;
  weights: number[];
  seconds: number;
  paceSecPerKm: number;
  intervalPct: number | null;
  intervalLo: number | null;
  intervalHi: number | null;
  calibrated: boolean;
}

export interface FormSummaryPrediction {
  target: number;
  seconds: number;
  paceSecPerKm: number;
  intervalPct: number | null;
  calibrated: boolean;
}

export interface FormSummaryCheck {
  key: string;
  label: string;
  have: number;
  need: number;
  ok: boolean;
  hint: string;
}

export interface SandboxPlanResult {
  ok: true;
  currentSec: number;
  projectedSec: number;
  gainPct: number;
  intervalPct: number;
  peakKm: number;
  peakLongKm: number;
  breakdown: { volume: number; quality: number; long: number };
  weeks: Array<{
    week: number;
    phase: string;
    volumeKm: number;
    longKm?: number;
  }>;
}

export interface FormSummary {
  ok: true;
  predictions: FormSummaryPrediction[];
  targets: Array<{ target: number; status: string; reason: string | null }>;
  samples: number;
  dataQuality: 'ok' | 'partial' | 'insufficient' | null;
  checks: FormSummaryCheck[];
  lastRunDate: string | null;
  daysSinceRun: number | null;
}

export interface FormModelData {
  hrMax: number;
  hrMaxSource: 'profile' | 'observed' | 'tanaka' | 'default';
  daysSinceRun: number | null;
  durability: {
    value: number;
    csMps: number;
    dPrimeM: number;
    longRuns: number;
  } | null;
  detrainingPct: number;
  illnessUntil: string | null;
  illnessActive: boolean;
  penaltyPct: number;
  zones: {
    easyMax: number;
    tempoMax: number;
    source: 'universal' | 'karvonen' | 'rpe';
    ratings: number;
  };
  samples: number;
  composite: FormModelPrediction[];
  targets: Array<{
    target: number;
    status: 'direct' | 'approx' | 'none';
    samples: number;
    reason: string | null;
  }>;
  dataQuality: {
    level: 'ok' | 'partial' | 'insufficient';
    checks: FormModelCheck[];
  };
}

export interface PlanWorkout {
  id: string;
  workout_date: string;
  type: string;
  distance_km: string | null;
  duration_sec: number | null;
  target_pace_sec: number | null;
  target_pace_min_sec?: number | null;
  target_pace_max_sec?: number | null;
  status: 'planned' | 'done' | 'skipped' | 'missed' | 'moved';
  run_external_id: string | null;
  note: string | null;
}

export interface PlanPaceRange {
  minSecPerKm: number;
  maxSecPerKm: number;
}

export interface SavedPlan {
  id: string;
  version: number;
  createdAt: string;
  mainRaceId: string | null;
  plan: GlobalPlan;
  workouts: PlanWorkout[];
  paces?: {
    easy: PlanPaceRange | null;
    tempo: PlanPaceRange | null;
    intervals: PlanPaceRange | null;
  } | null;
  progress?: {
    total: number;
    done: number;
    missed: number;
    planned: number;
    percent: number;
  };
  /** Фактические качественные пробежки за последние N дней. */
  qualityRuns?: { days: number; count: number };
  stale?: { stale: boolean; reasons: string[] };
}

export interface ProgressionCriterion {
  key: string;
  label: string;
  have: number;
  need: number;
  unit: string;
  ok: boolean;
}

export interface ProgressionLevel {
  target: number;
  label: string;
  status: 'ready' | 'close' | 'not_yet';
  criteria: ProgressionCriterion[];
  readyCount: number;
  total: number;
}

export interface Progression {
  current: ProgressionLevel | null;
  next: ProgressionLevel | null;
  levels: ProgressionLevel[];
}

export interface MethodologySection {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

export interface RunNutrition {
  carbs?: number | null;
  fluid?: number | null;
  sodium?: number | null;
  gi?: boolean;
}

export interface PendingRpeRun {
  source: string;
  trackId: string;
  date: string;
  name: string | null;
  distanceKm: number | null;
  durationSec: number | null;
  paceSecPerKm: number | null;
  effort: string | null;
}

export interface RunFeedback {
  source: string;
  externalId: string;
  rating: number | null;
  note: string | null;
  nutrition?: RunNutrition | null;
  runDate: string;
  updatedAt?: string;
}

export interface RaceSession {
  id: string;
  name: string | null;
  distance_km: string | number;
  target_time_sec: number | null;
  checkpoint_every_km: number;
  cutoffs: unknown;
  status: string;
  session_type: 'training' | 'race';
  started_at: string;
  finished_at: string | null;
}

export interface RaceSplit {
  id: string;
  km: string | number;
  cumulative_sec: number;
  split_sec: number | null;
  hr: number | null;
  note: string | null;
}

export interface RaceAnalysis {
  elapsedSec: number;
  distanceKm: number;
  avgPaceSec: number | null;
  projectedFinishSec: number | null;
  targetTimeSec: number | null;
  deltaSec: number | null;
  trend: 'faster' | 'stable' | 'slower';
  avgHr: number | null;
  advice: string[];
  paceLabel: string | null;
  projectedLabel: string | null;
  ai?: boolean;
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type SessionTime = 'morning' | 'evening';

export interface AthleteSettings {
  trainingDays: DayKey[];
  longDay: DayKey;
  sessionsPerDay: 1 | 2;
  sessionTimes: SessionTime[];
  strengthDays: DayKey[];
  minLongKm: number;
  nutritionEnabled: boolean;
  advancedMode: boolean;
  peakLimitKm: number | null;
  periodization: 'linear' | 'block';
  deloadPattern: 'auto' | '1:1' | '2:1' | '3:1' | '4:1';
  planQualityTypes: string[];
  planMaxQuality: number;
  planStrength: boolean;
  /** Категории каталога, скрытые в пикере «Силовых». */
  hiddenCatalogs: string[];
  /** Какие качественные тренировки искать автоматически. */
  autoQualityKinds: string[];
  /** Показывать подсказку «с ускорениями». */
  stridesDetection: boolean;
  /** Запланированные пропуски: даты YYYY-MM-DD, когда не смогу бегать. */
  plannedSkips: string[];
  /** Порядок источников пробежек: первый — главный при дублях. */
  sourcePriority: string[];
}

export interface PlanSession {
  day: DayKey;
  type: 'long' | 'quality' | 'easy' | 'strength' | 'race';
  km: number | null;
  label?: string;
  actualKm?: number;
  status?: 'done' | 'partial' | 'missed';
}

export interface PlanWeek {
  week: number;
  startDate: string;
  endDate: string;
  phase: 'base' | 'build' | 'peak' | 'taper' | 'race';
  km: number;
  longKm: number;
  quality: string;
  qualitySessions?: { day: DayKey; label: string }[];
  sessions?: PlanSession[];
  note: string;
  longDay?: DayKey;
  qualityDay?: DayKey | null;
  strengthDays?: DayKey[];
  sessionsPerDay?: 1 | 2;
  sessionTimes?: SessionTime[];
}

export interface TrainingPlan {
  generatedFor: string;
  raceDate: string;
  distanceKm: number;
  weeksAvailable: number;
  currentWeeklyKm: number;
  currentLongKm: number;
  currentDaysPerWeek: number;
  peakKm: number;
  peakLongKm: number;
  projectedSec: number;
  projectedLabel: string;
  projectedOptimisticSec?: number;
  projectedOptimisticLabel?: string;
  improvementSec: number;
  improvementPct: number;
  optimisticImprovementSec?: number;
  optimisticImprovementPct?: number;
  projectionCeilingPct?: number;
  projectionCtlStart?: number;
  projectionCtlPeak?: number;
  projectionAssumption?: string;
  projectionVersion?: string;
  assumptions: string[];
  warnings: string[];
  weeks: PlanWeek[];
  curve: Array<{ week: number; date: string; projectedSec: number }>;
}

export interface ScenarioForecast {
  seconds: number;
  paceSecPerKm: number;
  intervalPct: number | null;
  calibrated: boolean;
  gainPct?: number;
}

export interface CalibrationSettings {
  personalEnabled: boolean;
}

export interface CalibrationData {
  ok: true;
  enough: boolean;
  personalAvailable: boolean;
  requirements: { usersWithRaces: number; raceResults: number };
  counts: {
    users: number;
    activeUsers: number;
    usersWithRaces: number;
    raceResults: number;
    runs: number;
    personalRaces: number;
    personalRuns: number;
  };
  correction: {
    available: boolean;
    percent: number;
    reason: string;
  };
  settings: CalibrationSettings;
}

export interface PlanImpactPoint {
  date: string;
  load: number;
  ctl: number;
  atl: number;
  tsb: number;
  source: 'actual' | 'plan' | 'empty';
}

export interface PlanImpactTotals {
  sessions: number;
  totalLoad: number;
  avgWeeklyLoad: number;
  peakDayLoad: number;
  peakDayDate: string | null;
  firstCtl: number | null;
  peakCtl: number;
  raceCtl: number | null;
  raceAtl: number | null;
  raceTsb: number | null;
}

export interface PlanImpactReadiness {
  score: number;
  level: 'ready' | 'almost' | 'low';
  components: {
    long: number;
    volume: number;
    regularity: number;
    target: number | null;
  };
  trace?: ReadinessTrace;
}

export interface PlanImpactSpeedSource {
  distanceKm: number;
  predictedSec: number;
  paceSecPerKm: number;
  calibrated: boolean;
  intervalPct: number | null;
  samples: number;
  bestEfforts: number;
  races: number;
  compositeTarget: number;
  examples: Array<{
    date: string;
    distanceKm: number;
    timeSec: number;
    race: boolean;
    weight90: number;
  }>;
  scales: Array<{
    tau: number;
    mode: 'best' | 'regression';
    n: number;
    A: number;
    k: number;
    weight: number | null;
    predictedSec: number;
  }>;
  weightedSec: number | null;
  penaltyPct: number;
  durabilityFloorSec: number | null;
  durability: {
    csMps: number;
    value: number;
    longRuns: number;
  } | null;
  csAnchors: Array<{
    target: number;
    timeSec: number;
    weight: number;
    efforts: number;
  }>;
  dPrimeM: number | null;
}

export interface PlanImpactResponse {
  ok: true;
  race: {
    id: string;
    name: string | null;
    date: string;
    distanceKm: number;
    targetTimeSec: number | null;
  };
  model: {
    thresholdPaceSec: number;
    loadRates: Record<string, number>;
    formula: string;
    todaysCtl: number;
    todaysAtl: number;
    todaysTsb: number;
  };
  forecast: {
    baseline: {
      currentSec: number | null;
      noPlanSec: number | null;
      modelPlanSec: number | null;
      modelPlanGainPct: number | null;
    };
    scenario: {
      currentSec: number | null;
      noPlanSec: number | null;
      modelPlanSec: number | null;
      manualSec: number | null;
      manualGainPct: number | null;
    };
    deltaSec: number | null;
    deltaPct: number | null;
  };
  readiness: {
    current: ScenarioReadinessScore | null;
    noPlan: ScenarioReadinessScore | null;
    baseline: PlanImpactReadiness | null;
    scenario: PlanImpactReadiness | null;
    deltaScore: number | null;
  };
  impact?: PlanScenarioResult['impact'];
  speedSource?: PlanImpactSpeedSource | null;
  planProjection?: {
    projectedSec: number | null;
    improvementPct: number | null;
    optimisticPct: number | null;
    ceilingPct: number | null;
    ctlStart: number | null;
    ctlPeak: number | null;
    assumption: string | null;
  } | null;
  baseline: {
    totals: PlanImpactTotals;
    series: PlanImpactPoint[];
    sessions: Array<{
      date: string;
      weekIndex: number;
      day: string;
      type: string;
      label: string | null;
      km: number;
      paceSecPerKm: number | null;
      durationSec: number;
      load: number;
    }>;
  };
  scenario: {
    totals: PlanImpactTotals;
    series: PlanImpactPoint[];
    sessions: Array<{
      date: string;
      weekIndex: number;
      day: string;
      type: string;
      label: string | null;
      km: number;
      paceSecPerKm: number | null;
      durationSec: number;
      load: number;
    }>;
  };
  delta: {
    totalLoad: number;
    avgWeeklyLoad: number;
    peakCtl: number;
    raceCtl: number | null;
    raceTsb: number | null;
  };
}

export interface PlanScenarioResult {
  ok: true;
  race: { date: string; distanceKm: number };
  current: ScenarioForecast | null;
  noPlan: ScenarioForecast | null;
  modelPlan: ScenarioForecast | null;
  manual: ScenarioForecast;
  inputs: {
    actualQuality: number;
    actualLong: number;
    simulatedQuality: number;
    simulatedLong: number;
    simulated25: number;
  };
  deltaSec: number | null;
  deltaPct: number | null;
  paces: Record<string, number>;
  version?: string;
  warnings: string[];
  readiness?: {
    current: ScenarioReadinessScore | null;
    noPlan: ScenarioReadinessScore | null;
    modelPlan: ScenarioReadinessScore | null;
    manual: ScenarioReadinessScore | null;
    deltaScore: number | null;
  };
  impact?: {
    steps: Array<{
      key: string;
      title: string;
      [key: string]: unknown;
    }>;
  };
}

export interface ScenarioReadinessScore {
  score: number;
  level: 'ready' | 'almost' | 'low';
  components: {
    long: number;
    volume: number;
    regularity: number;
    target: number | null;
  };
  trace?: {
    weightedSum?: number;
    totalWeight?: number;
    scoreExact?: number;
  };
}

export interface ManualPlanSummary {
  id: string;
  version: number;
  note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  weeks_count: number;
  total_km: string;
  race_name: string | null;
  race_date: string;
}

export interface ManualPlanItem {
  id: string;
  planned_race_id: string;
  version: number;
  is_active: boolean;
  weeks: PlanWeek[];
  paces: Record<string, number>;
  note: string | null;
  created_at: string;
  updated_at: string;
  race_name: string | null;
  race_date: string;
  distance_km: string;
  target_time_sec: number | null;
}

export interface PlannedRace {
  id: string;
  user_id: string;
  /** YYYY-MM-DD */
  date: string;
  distance_km: string | number;
  target_time_sec: number | null;
  name: string | null;
  priority: 'A' | 'B' | 'C';
  plan_role?: 'auto' | 'main' | 'checkpoint' | 'training';
  notes: string | null;
  /** Последний сохранённый анализ готовности. */
  readiness: Readiness | null;
  readiness_at: string | null;
  medical_ack_version?: string | null;
  medical_ack_at?: string | null;
  projection_stale?: boolean;
  /** Последний сгенерированный план подготовки. */
  training_plan: TrainingPlan | null;
  training_plan_at: string | null;
  created_at: string;
}

export interface RaceForecast {
  id: string;
  planned_race_id: string;
  race_date: string;
  distance_km: string | number;
  model_version: string;
  predicted_sec: number | null;
  interval_pct: string | number | null;
  status: string;
  actual_sec: number | null;
  error_pct: string | number | null;
  forecast_at?: string | null;
  evaluated_at: string | null;
  expected_sec?: number | null;
  optimistic_sec?: number | null;
  expected_gain_pct?: string | number | null;
  optimistic_gain_pct?: string | number | null;
  ceiling_pct?: string | number | null;
  projection_version?: string | null;
  scenario_at?: string | null;
  race_name: string | null;
  priority: string;
  is_current?: boolean;
}

export interface PlannedRaceInput {
  date?: string;
  distanceKm?: number;
  targetTimeSec?: number | null;
  name?: string | null;
  priority?: 'A' | 'B' | 'C';
  planRole?: 'auto' | 'main' | 'checkpoint' | 'training';
  notes?: string | null;
  medicalAck?: boolean;
}

export interface RaceResult {
  id: string;
  user_id: string;
  /** YYYY-MM-DD */
  date: string;
  distance_km: string | number;
  time_sec: number;
  start_time: string | null;
  name: string | null;
  notes: string | null;
  rating: number | null;
  source: string;
  /** ИИ использовался в этом забеге (анализ по ходу или прогноз перед стартом). */
  ai_used?: boolean;
  /** Название устройства/провайдера, например «Zepp». */
  device_label?: string | null;
  /** Участвует ли результат в прогнозах и синхронизации. */
  include_in_calc?: boolean;
  /** Владелец подтвердил реалистичность. */
  suspect_ack?: boolean;
  /** Похож на ошибку: быстрее ожидаемого по остальным результатам. */
  suspect?: boolean;
  /** Ожидаемое время по остальным результатам, сек. */
  expected_sec?: number | null;
  created_at: string;
}

export interface RaceResultMatch {
  type: 'race_session' | 'zepp' | 'race_result';
  id: string;
  date: string;
  distanceKm: number;
  timeSec: number;
  score?: number;
  reasons?: string[];
  label: string;
}

export interface RaceResultInput {
  date?: string;
  distanceKm?: number;
  timeSec?: number;
  name?: string | null;
  notes?: string | null;
  rating?: number | null;
  startTime?: string | null;
  timezone?: string;
  confirmDuplicate?: boolean;
  linkTo?: { type: RaceResultMatch['type']; id: string };
  includeInCalc?: boolean;
  suspectAck?: boolean;
}

export interface RaceResultSuggestion {
  raceId: string;
  trackId: string;
  date: string;
  distanceKm: number;
  timeSec: number;
  avgHr: number | null;
  score: number;
  reasons: string[];
}

export interface RaceResultRunMatch {
  runId: string;
  source: string | null;
  providerLabel: string;
  date: string;
  distanceKm: number;
  timeSec: number;
  avgHr: number | null;
  maxHr: number | null;
  score: number;
  reasons: string[];
}

export interface CompletedRace {
  date: string;
  distanceKm: number;
  timeSec: number;
  timeLabel: string;
  name: string | null;
}

export interface TrainingRun {
  date: string;
  trackId: string;
  source?: string;
  startTime: string;
  name: string | null;
  distanceKm: number;
  durationSec: number;
  paceSecPerKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  effort?: string | null;
  quality?: number | null;
  gapPace?: number | null;
  gapPaceSec?: number | null;
  elevationGain?: number | null;
  trainingLoad?: number | null;
  intensity?: number | null;
  trimp?: number | null;
  paceLoad?: number | null;
  hasStreams?: boolean;
  shoeId?: string | null;
  shoeName?: string | null;
  /** Сколько быстрых отрезков найдено. */
  stridesCount?: number;
  /** Средняя длина найденного отрезка, метры. */
  stridesAvgM?: number;
  /** Подтверждённый тип качественной тренировки. */
  qualityKind?:
    | 'intervals'
    | 'tempo'
    | 'fartlek'
    | 'progression'
    | 'hills'
    | 'other'
    | null;
  qualityParams?: Record<string, unknown> | null;
  qualityConfirmedAt?: string | null;
  weather?: {
    tempC?: number | null;
    humidity?: number | null;
    windKmh?: number | null;
    precipMm?: number | null;
    source?: string;
  } | null;
}

export interface TrainingLoadPoint {
  date: string;
  load: number;
  ctl: number;
  atl: number;
  tsb: number;
  rampRate: number;
}

export interface TrainingLoad {
  days: number;
  hrMax: number;
  current:
    | (TrainingLoadPoint & {
        status: { key: string; label: string };
      })
    | null;
  extras: {
    rampPct: number | null;
    monotony: number | null;
    strain: number | null;
    activeDays: number;
    available: boolean;
    reason: string | null;
  };
  series: TrainingLoadPoint[];
}

export interface DailyTracking {
  waterMl: number;
  caloriesKcal: number | null;
  calisthenics: Record<string, boolean>;
}

export interface MorningCheckin {
  sleepQuality: number | null;
  fatigue: number | null;
  soreness: number | null;
  mood: number | null;
  note: string | null;
}

export interface MorningReadiness {
  score: number | null;
  status: { key: string; label: string } | null;
  objectiveScore: number | null;
  subjectiveScore: number | null;
  sleepScore: number | null;
  rhrScore: number | null;
  tsb: number | null;
  tsbScore: number | null;
  rhrDelta: number | null;
  baselineRhr: number | null;
  sleepDurationMin: number | null;
  hasCheckin: boolean;
}

export interface SleepNight {
  day: string;
  duration_min: number | null;
  deep_min: number | null;
  rem_min: number | null;
  awake_min: number | null;
  score: number | null;
  resting_hr: number | null;
}

export interface SleepSummary {
  days: number;
  available: boolean;
  nights: number;
  week: {
    avgDurationMin: number | null;
    avgScore: number | null;
    avgRestingHr: number | null;
    deepMin: number | null;
    remMin: number | null;
  };
  series: SleepNight[];
}

export interface BodyMetricSummary {
  latest: number;
  latestDate: string | null;
  unit: string;
  year: {
    start: number;
    startDate: string;
    end: number;
    endDate: string;
    delta: number;
    points: number;
  } | null;
}

export interface TrainingSummary {
  days: number;
  runs: number;
  totalKm: number;
  totalHours: number;
  longest: {
    date: string;
    distanceKm: number;
    durationSec: number;
    paceSecPerKm: number | null;
  } | null;
  avgPaceSec: number | null;
  avgPaceLabel: string;
  paceFastSec: number | null;
  paceSlowSec: number | null;
  avgHr: number | null;
  maxHr: number | null;
  /** Наблюдаемый HRmax против расчётного по Танаке. */
  hrMax?: {
    observed: number | null;
    tanaka: number | null;
  } | null;
  /** Зоны за выбранный период: HRmax, пульс покоя, возраст. */
  zones?: {
    days: number;
    observedHrMax: number | null;
    /** Ручной HRmax из профиля — приоритетнее наблюдаемого. */
    manualHrMax: number | null;
    /** Итоговый HRmax и источник. */
    hrMax: number;
    hrMaxSource: 'profile' | 'observed' | 'tanaka' | 'default';
    tanakaHrMax: number | null;
    restingHr: number | null;
    restingSamples: number;
    age: number | null;
    thresholds?: FitnessData['thresholds'] | null;
  } | null;
  daysWithTraining: number;
  weeks: number;
  weeklyKm: number;
  weeklyRuns: number;
  daysPerWeek: number;
  weekly: Array<{
    weekStart: string;
    km: number;
    runs: number;
    avgPaceSec: number | null;
  }>;
  body?: {
    weight: BodyMetricSummary | null;
    restingHr: BodyMetricSummary | null;
  } | null;
  trend: {
    volumePct: number | null;
    pacePct: number | null;
    weeklyKmRecent: number;
    weeklyKmPrev: number;
    runsRecent: number;
    runsPrev: number;
  };
}

export interface PeriodRecommendation {
  days: 90 | 182 | 365;
  reason: string;
}

export interface ForecastHistoryItem {
  id: string;
  plannedRaceId: string | null;
  raceDate: string | null;
  distanceKm: number;
  source: string;
  modelVersion: string | null;
  methodologyVersion: string | null;
  predictedSec: number;
  projectionSec: number | null;
  targetTimeSec: number | null;
  intervalPct: number | null;
  calibrated: boolean | null;
  samples: number | null;
  dataQuality: string | null;
  prevPredictedSec: number | null;
  deltaPct: number | null;
  anomaly: boolean;
  createdAt: string;
}

export interface ReadinessTracePart {
  key: 'long' | 'volume' | 'regularity' | 'target';
  label: string;
  value: number | null;
  unit: string;
  target: number | null;
  targetUnit: string;
  score: number | null;
  weight: number;
  contribution: number | null;
  detail: string;
}

export interface ReadinessTrace {
  parts: ReadinessTracePart[];
  totalWeight: number;
  weightedSum: number;
  score: number;
  detail: string;
}

export interface ReadinessPlanSummary {
  weeks: number;
  totalKm: number;
  avgWeeklyKm: number;
  peakWeeklyKm: number;
  peakLongKm: number;
  qualityCount: number;
  qualityPerWeek: number;
}

export interface Readiness {
  distanceKm: number;
  /** Выбранный период истории: 90 / 182 / 365 дней. */
  days?: number;
  targetTimeSec: number | null;
  targetLabel: string;
  plannedRace: {
    id: string;
    name: string | null;
    date: string;
    priority: string;
    daysLeft: number | null;
  } | null;
  predictedSec: number;
  predictedLabel: string;
  heuristicLabel: string;
  isMainRace?: boolean;
  manualPlanVersion?: number | null;
  manualPlanId?: string | null;
  mainRace?: {
    id: string;
    name: string | null;
    date: string;
    distanceKm: number;
  } | null;
  predictionCalibrated?: boolean;
  dataQuality?: {
    level: 'ok' | 'partial' | 'insufficient';
    checks: FormModelCheck[];
  } | null;
  formState?: {
    penaltyPct: number;
    detrainingPct: number;
    illnessActive: boolean;
    daysSinceRun: number | null;
  } | null;
  projection: {
    weeks: number;
    projectedSec: number;
    projectedLabel: string;
    improvementSec: number;
    improvementPct: number;
    optimisticSec?: number;
    optimisticLabel?: string;
    optimisticImprovementPct?: number;
    ceilingPct?: number | null;
    ctlStart?: number | null;
    ctlPeak?: number | null;
    version?: string;
    assumption: string;
  } | null;
  projectionVersion?: string;
  projectionStale?: boolean;
  plan: TrainingPlan | null;
  ai: boolean;
  basis: string[];
  runsUsed: number;
  summary: TrainingSummary;
  planSummary?: ReadinessPlanSummary | null;
  score: number;
  level: 'ready' | 'almost' | 'low';
  scoreTrace?: ReadinessTrace | null;
  verdict: string;
  advice: string[];
  warnings?: string[];
  completedRaces: {
    count: number;
    recent: CompletedRace[];
    bestEquivalentSec: number | null;
    bestEquivalentLabel: string;
  };
  /** Когда анализ сохранён в planned_races (если сохранялся). */
  savedAt?: string | null;
  saved?: boolean;
}

export interface MedicalAckInfo {
  version: string;
  ackVersion: string | null;
  ackAt: string | null;
  acknowledged: boolean;
}

export interface AthleteProfile {
  sex: 'male' | 'female' | 'other' | null;
  age: number | null;
  birthDate: string | null;
  weightKg: number | null;
  maxHr: number | null;
  restingHr: number | null;
  lthr: number | null;
  hrZones: number[] | null;
  medicalAck: MedicalAckInfo;
}

export interface Device {
  provider: string;
  label: string | null;
  hint: string;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

export interface EntryStat {
  kind: string;
  count: number;
}

export interface EntryStep {
  id: string;
  title: string;
  done: boolean;
}

export interface Entry {
  id: string;
  occurredAt: string;
  kind: string;
  title: string | null;
  body: string;
  mood: number | null;
  energy: number | null;
  metrics: Record<string, unknown>;
  refs: unknown[];
  rev: number;
  createdAt: string;
  updatedAt: string;
  tags: Tag[];
}

export interface StravaImportJob {
  id: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  total: number;
  processed: number;
  imported: number;
  duplicates: number;
  racesLinked: number;
  skippedNotRun: number;
  skippedByPlan: number;
  missingFiles: number;
  importedWithStreams: number;
  importedWithGps: number;
  importedWithHr: number;
  importedWithoutGps: number;
  importedWithoutHr: number;
  importedFromCsvFallback: number;
  errorsCount: number;
  errorsByReason: Record<string, number>;
  errors: Array<{ file: string; error: string }>;
  message: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface RoutesVideoQuota {
  unlimited: boolean;
  isPro: boolean;
  plan: string;
  fullUsed: number;
  fullLimit: number | null;
  teaserUsed: number;
  teaserLimit: number | null;
  canFull: boolean;
  canTeaser: boolean;
}

export interface RoutesVideoAsset {
  id: string;
  jobId: string | null;
  tier: 'teaser' | 'full';
  status: 'active' | 'archived' | 'deleted';
  url: string | null;
  expiresAt: string | null;
  archiveExpiresAt: string | null;
  deletedAt: string | null;
  telegramDelivered: boolean;
  telegramSentAt: string | null;
  sizeBytes: number | null;
  createdAt: string;
}

export interface RoutesVideoJob {
  id: string;
  status: 'queued' | 'rendering' | 'done' | 'failed';
  progress: number;
  params: Record<string, unknown>;
  result: {
    url?: string;
    durationSec?: number;
    sizeBytes?: number;
    telegram?: { chatId: string | null; fileId: string; messageId: number | null } | null;
    telegramError?: string | null;
  } | null;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  asset: RoutesVideoAsset | null;
}

export interface RoutesVideoOptions {
  ok: true;
  quota: RoutesVideoQuota;
  music: Array<{ slug: string; label: string }>;
  defaultMusic: string;
  years: number[];
  activeDays: number;
  archiveDays: number;
  season: {
    active: boolean;
    year: number | null;
    nextYear: number | null;
    opensAt: string;
    closesAt: string;
  };
}

export class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

const TOKEN_KEY = 'smithrun_token';

function clientTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function requestBlob(path: string): Promise<Blob> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, `HTTP ${res.status}`, null);
  }
  return res.blob();
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init.headers as Record<string, string>) ?? {}),
  };

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    reportClientError({
      message: `Сеть: ${message}`,
      stack: err instanceof Error ? err.stack ?? null : null,
      context: 'api.network',
      method: init.method ?? 'GET',
      path,
    });
    throw new ApiError(0, message, null);
  }
  const text = await res.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!res.ok) {
    if (res.status === 401) setToken(null);
    const message =
      (payload as { error?: string })?.error ?? `HTTP ${res.status}`;
    if (res.status !== 401) {
      reportClientError({
        message,
        context: 'api.error',
        status: res.status,
        method: init.method ?? 'GET',
        path,
      });
    }
    throw new ApiError(res.status, message, payload);
  }
  return payload as T;
}

export interface MaxChannel {
  chat_id: string;
  title: string | null;
  username: string | null;
  is_channel: boolean;
  added_at: string;
  removed_at: string | null;
}

export interface MaxStatus {
  ok: true;
  configured: boolean;
  webhookSecretSet: boolean;
  bot: { name?: string; username?: string } | null;
  botError: string | null;
  subscriptions: Array<{ url?: string; update_types?: string[] }>;
  channels: MaxChannel[];
}

export interface PublicationAttachment {
  type: string;
  payload?: Record<string, unknown>;
}

export type PublicationPlatform = 'max' | 'telegram' | 'vk';

export interface PublicationChannel {
  id: string;
  platform: PublicationPlatform;
  external_id: string;
  title: string | null;
  username: string | null;
  meta: Record<string, unknown>;
  removed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicationChannelsStatus {
  ok: true;
  channels: PublicationChannel[];
  platforms: { max: boolean; telegram: boolean; vk: boolean };
  telegramUsername: string | null;
  maxBotUsername: string | null;
  appUrl: string;
}

export interface Publication {
  id: string;
  channel_id: string | null;
  channel_platform: PublicationPlatform | null;
  channel_external_id: string | null;
  channel_username: string | null;
  channel_title: string | null;
  topic_id: string | null;
  topic_title: string | null;
  rubric: string | null;
  planned_date: string | null;
  text: string;
  attachments: PublicationAttachment[];
  status:
    | 'draft'
    | 'pending_approval'
    | 'revision'
    | 'scheduled'
    | 'sending'
    | 'sent'
    | 'failed';
  approval_status?: 'pending' | 'approved' | 'revision';
  approval_comment?: string | null;
  approval_requested_at?: string | null;
  approved_at?: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  external_message_id: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface NutritionEntry {
  id: string;
  day: string;
  meal_type: MealType;
  food_name: string;
  calories: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  source: string;
  external_id: string | null;
  created_at: string;
}

export type RecipeUnit = 'g' | 'ml' | 'pcs';

export interface RecipeItem {
  foodName: string;
  calories: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  amount?: number | null;
  unit?: RecipeUnit | null;
}

export interface NutritionRecipe {
  id: string;
  title: string;
  servings: number;
  items: RecipeItem[];
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MenuSlot {
  date: string;
  mealType: MealType;
  portions: number;
  recipeId: string;
  title: string;
  recipeServings: number;
  items: RecipeItem[];
}

export interface MenuTemplateItem {
  weekday: number;
  mealType: MealType;
  recipeId: string;
  portions: number;
}

export interface MenuTemplate {
  id: string;
  title: string;
  items: MenuTemplateItem[];
  created_at: string;
  updated_at: string;
}

export interface NutritionGoals {
  calories: number | null;
  proteinG: number | null;
  waterMl: number | null;
  weightKg: number | null;
}

export interface NutritionProfile {
  sex: string | null;
  age: number | null;
  birthDate: string | null;
  weightKg: number | null;
  heightCm: number | null;
  goals: NutritionGoals;
}

export interface NutritionDay {
  ok: true;
  date: string;
  profile: NutritionProfile;
  entries: NutritionEntry[];
  eaten: {
    calories: number;
    proteinG: number;
    fatG: number;
    carbsG: number;
  };
  burned: {
    bmr: number;
    active: number;
    total: number;
    source: 'run-estimate' | 'none';
    runKcal: number;
    distanceKm: number;
  };
  balance: number;
  remaining: { calories: number | null; proteinG: number | null };
  water: { totalMl: number; goalMl: number; auto: boolean };
  weight: {
    latest: number | null;
    goal: number | null;
    deltaToGoal: number | null;
    trend7: number | null;
    trend30: number | null;
  };
  bmrSource: 'mifflin' | 'estimate' | 'none';
}

export interface CatalogItem {
  key: string;
  level: number;
  kind: 'progression' | 'named';
  label: string;
  nameRu: string | null;
  category: string;
  icuName: string | null;
  benchmark: string[];
  defaultDuration: string | null;
  defaultZone: number | null;
  hint: string | null;
  timeBased: boolean;
  pattern: string | null;
  muscles: string | null;
  technique: string | null;
  guideKeys: string | null;
  guideRest: string | null;
}

export interface SessionExercise {
  movementKey: string;
  level?: number;
  rung?: number;
  target?: string;
  actualSets?: number[];
  isTimeBased?: boolean;
  skipped?: boolean;
  note?: string;
  rawText?: string;
}

export interface WorkoutSession {
  id: string;
  workout_date: string;
  start_time: string | null;
  program_key: string | null;
  category: string | null;
  exercises: SessionExercise[];
  rpe: number | null;
  is_test: boolean;
  notes: string | null;
  source: string;
  external_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostComment {
  id: string;
  publication_id: string | null;
  publication_text: string | null;
  channel_id: string | null;
  post_message_id: string | null;
  external_id: string | null;
  author_id: string | null;
  author_name: string | null;
  text: string;
  created_at: string;
  sentiment: string | null;
  kind: string | null;
  topics: string[];
  needs_reply: boolean;
  analyzed_at: string | null;
  replied_at: string | null;
}

export interface CommentStats {
  total: number;
  negative: number;
  questions: number;
  unanswered: number;
}

export interface ContentTopic {
  id: string;
  title: string;
  rubric: string;
  geography: string | null;
  status: 'idea' | 'in_work' | 'used' | 'archived';
  notes: string | null;
  created_at: string;
  updated_at: string;
  used_at: string | null;
}

export interface CalendarPost {
  id: string;
  origin: 'max' | 'site';
  url: string | null;
  channel_id: string | null;
  channel_title: string | null;
  topic_id: string | null;
  topic_title: string | null;
  rubric: string | null;
  planned_date: string | null;
  text: string;
  status:
    | 'draft'
    | 'pending_approval'
    | 'revision'
    | 'scheduled'
    | 'sending'
    | 'sent'
    | 'failed'
    | 'published';
  scheduled_at: string | null;
  published_at: string | null;
  error: string | null;
}

export interface InviteInfo {
  ok: true;
  eventName: string | null;
  place: string | null;
  rank: string;
  expiresAt: string | null;
  remaining: number | null;
  login?: string | null;
  email?: string | null;
}

export interface InviteView {
  id: string;
  token: string | null;
  hint: string;
  maxUses: number | null;
  usedCount: number;
  remaining: number | null;
  expiresAt: string | null;
  revokedAt: string | null;
  rank: string;
  eventName: string | null;
  place: string | null;
  note: string | null;
  login?: string | null;
  email?: string | null;
  createdAt: string;
  usable: boolean;
}

export interface EntryInput {
  title?: string | null;
  body?: string;
  kind?: string;
  mood?: number | null;
  energy?: number | null;
  occurredAt?: string;
  tags?: string[];
  metrics?: Record<string, unknown>;
}


export interface PromotionAnalytics {
  ok: true;
  configured: {
    yandexWebmaster: boolean;
    yandexMetrika: boolean;
    googleSearchConsole: boolean;
    bingWebmaster: boolean;
  };
  metrika?: {
    days: number;
    visits: number | null;
    users: number | null;
    sources: Array<{ source: string; visits: number }>;
    pages?: Array<{
      path: string;
      visits: number;
      users: number;
      bounceRate: number;
      pageDepth: number;
    }>;
    searchPages?: Array<{ path: string; visits: number; users: number }>;
    error?: string;
  };
  webmaster?: {
    sqi: number | null;
    searchablePages: number | null;
    excludedPages: number | null;
    problems: Record<string, number>;
    indexedLatest: number | null;
    queriesCount: number | null;
    topQueries: Array<{
      query: string;
      impressions: number;
      clicks: number;
      ctr: number;
      demand: number;
    }>;
    error?: string;
  };
  googleSearchConsole?: {
    siteUrl: string | null;
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    position: number | null;
    topQueries: Array<{
      query: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }>;
    topPages?: Array<{
      page: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }>;
    error?: string;
  };
  bingWebmaster?: {
    siteUrl: string;
    verified: boolean | null;
    sitemap: {
      url: string;
      status: string | null;
      urlCount: number | null;
      lastCrawled: string | null;
    } | null;
    clicks: number | null;
    impressions: number | null;
    topQueries: Array<{ query: string; impressions: number; clicks: number }>;
    error?: string;
  };
  notes: string[];
}

export const api = {
  async login(login: string, password: string) {
    return request<{ ok: true; token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login, password }),
    });
  },
  async authProviders() {
    return request<{
      ok: true;
      providers: AuthProviderInfo[];
      telegramEnabled?: boolean;
      maxEnabled?: boolean;
      passwordEnabled?: boolean;
    }>('/auth/providers');
  },
  async oauthLinkStart(provider: string, redirect = '/#/account') {
    return request<{ ok: true; url: string }>(
      `/auth/oauth/${encodeURIComponent(provider)}/link-start`,
      { method: 'POST', body: JSON.stringify({ redirect }) }
    );
  },
  async oauthLinkConfirm(token: string) {
    return request<{
      ok: true;
      token: string;
      expiresAt: string;
      provider: string;
      user: User;
    }>('/auth/oauth/link/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },
  async oauthExchange(ticket: string) {
    return request<{
      ok: true;
      token: string;
      expiresAt: string;
      isNewUser: boolean;
      user: User;
    }>('/auth/oauth/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    });
  },
  async requestPasswordReset(login: string) {
    return request<{ ok: true }>('/auth/password/request', {
      method: 'POST',
      body: JSON.stringify({ login }),
    });
  },
  async resetPassword(token: string, password: string) {
    return request<{ ok: true }>('/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  },
  async accountConsents() {
    return request<{
      ok: true;
      version: string;
      accepted: Record<string, boolean>;
      allAccepted: boolean;
    }>('/account/consents');
  },
  async acceptConsents(documents?: string[]) {
    return request<{
      ok: true;
      version: string;
      accepted: Record<string, boolean>;
      allAccepted: boolean;
    }>('/account/consents/accept', {
      method: 'POST',
      body: JSON.stringify({ documents }),
    });
  },
  async telegramLogin(initData: string) {
    return request<{ ok: true; token: string; user: User }>('/auth/telegram', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    });
  },
  async createShareCard(input: {
    kind: 'run' | 'period' | 'year' | 'promo';
    title: string;
    description?: string;
    imageDataUrl: string;
    imageWidth: number;
    imageHeight: number;
    storyDataUrl?: string;
    storyWidth?: number;
    storyHeight?: number;
  }) {
    return request<{
      ok: true;
      token: string;
      url: string;
      imageUrl: string;
      storyUrl: string | null;
      telegramUrl: string;
      telegramStoryUrl: string | null;
    }>('/share/cards', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async prepareTelegramShare(token: string, initData?: string) {
    return request<{
      ok: true;
      preparedMessageId: string;
      expiresAt: number | null;
    }>('/share/telegram/prepare', {
      method: 'POST',
      body: JSON.stringify({ token, initData }),
    });
  },
  async shareCardEvent(token: string, type: 'chat' | 'story') {
    return request<{ ok: true }>(
      `/share/${encodeURIComponent(token)}/event`,
      {
        method: 'POST',
        body: JSON.stringify({ type }),
      }
    );
  },
  async telegramLoginStart(invite?: string) {
    return request<{ ok: true; token: string; url: string }>(
      '/auth/telegram/login-start',
      {
        method: 'POST',
        body: JSON.stringify({ invite: invite ?? '' }),
      }
    );
  },
  async telegramLoginStatus(token: string) {
    return request<
      | { ok: true; status: 'pending' | 'expired' }
      | {
          ok: true;
          status: 'confirmed';
          token: string;
          expiresAt: string;
          user: User;
        }
    >(`/auth/telegram/login-status?token=${encodeURIComponent(token)}`);
  },
  async linkTelegram(initData: string) {
    return request<{ ok: true }>('/account/identities/telegram/link', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    });
  },
  async maxLogin(initData: string) {
    return request<{ ok: true; token: string; user: User }>('/auth/max', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    });
  },
  async linkMax(initData: string) {
    return request<{ ok: true }>('/account/identities/max/link', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    });
  },
  async maxLinkStart() {
    return request<{ ok: true; url: string }>(
      '/account/identities/max/link-token',
      { method: 'POST' }
    );
  },
  async telegramLinkStart() {
    return request<{ ok: true; url: string }>(
      '/account/identities/telegram/link-token',
      { method: 'POST' }
    );
  },
  async accountTelegramFunnel() {
    return request<TelegramFunnelStatus>('/account/telegram-funnel');
  },
  async accountTelegramFunnelCheck() {
    return request<TelegramFunnelStatus>('/account/telegram-funnel/check', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async trackFunnelEvent(input: {
    event: 'onboarding_shown' | 'onboarding_click';
    platform?: 'telegram' | 'max';
    variant?: 'A' | 'B';
    meta?: Record<string, string | number | boolean>;
  }) {
    return request<{ ok: true }>('/funnel/event', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async accountMaxFunnel() {
    return request<MaxFunnelStatus>('/account/max-funnel');
  },
  async accountMaxFunnelCheck() {
    return request<MaxFunnelStatus>('/account/max-funnel/check', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async vkLogin(rawQuery: string) {
    return request<{ ok: true; token: string; user: User }>('/auth/vk', {
      method: 'POST',
      body: JSON.stringify({ rawQuery }),
    });
  },
  async linkVk(rawQuery: string) {
    return request<{ ok: true }>('/account/identities/vk/link', {
      method: 'POST',
      body: JSON.stringify({ rawQuery }),
    });
  },
  async inviteInfo(token: string) {
    return request<InviteInfo>(`/auth/invite/${encodeURIComponent(token)}`);
  },
  async register(input: {
    invite: string;
    email: string;
    username: string;
    password: string;
    displayName?: string;
  }) {
    return request<{ ok: true; token: string; user: User }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async nutritionDay(date: string) {
    return request<NutritionDay>(
      `/nutrition/day?date=${encodeURIComponent(date)}`
    );
  },
  async nutritionProfile() {
    return request<{ ok: true; profile: NutritionProfile }>(
      '/nutrition/profile'
    );
  },
  async nutritionSaveProfile(input: {
    heightCm?: number | null;
    birthDate?: string | null;
    goals?: {
      calories?: number | null;
      proteinG?: number | null;
      waterMl?: number | null;
      weightKg?: number | null;
    };
  }) {
    return request<{ ok: true; profile: NutritionProfile }>(
      '/nutrition/profile',
      { method: 'PUT', body: JSON.stringify(input) }
    );
  },
  async nutritionAddEntry(input: {
    date: string;
    mealType: MealType;
    foodName: string;
    calories?: number | null;
    proteinG?: number | null;
    fatG?: number | null;
    carbsG?: number | null;
  }) {
    return request<{ ok: true; item: NutritionEntry }>(
      '/nutrition/entries',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async nutritionUpdateEntry(
    id: string,
    input: {
      date: string;
      mealType: MealType;
      foodName: string;
      calories?: number | null;
      proteinG?: number | null;
      fatG?: number | null;
      carbsG?: number | null;
    }
  ) {
    return request<{ ok: true; item: NutritionEntry }>(
      `/nutrition/entries/${id}`,
      { method: 'PUT', body: JSON.stringify(input) }
    );
  },
  async nutritionDeleteEntry(id: string) {
    return request<{ ok: true }>(`/nutrition/entries/${id}`, {
      method: 'DELETE',
    });
  },
  async nutritionRecipes() {
    return request<{ ok: true; items: NutritionRecipe[] }>(
      '/nutrition/recipes'
    );
  },
  async nutritionRecipeCreate(input: {
    title: string;
    servings: number;
    items: RecipeItem[];
    notes?: string | null;
  }) {
    return request<{ ok: true; item: NutritionRecipe }>('/nutrition/recipes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async nutritionRecipeUpdate(
    id: string,
    input: {
      title: string;
      servings: number;
      items: RecipeItem[];
      notes?: string | null;
    }
  ) {
    return request<{ ok: true; item: NutritionRecipe }>(
      `/nutrition/recipes/${id}`,
      { method: 'PUT', body: JSON.stringify(input) }
    );
  },
  async nutritionRecipeDelete(id: string) {
    return request<{ ok: true }>(`/nutrition/recipes/${id}`, {
      method: 'DELETE',
    });
  },
  async nutritionMenu(week: string) {
    return request<{
      ok: true;
      weekStart: string;
      weekEnd: string;
      slots: MenuSlot[];
    }>(`/nutrition/menu?week=${encodeURIComponent(week)}`);
  },
  async nutritionMenuSetSlot(input: {
    date: string;
    mealType: MealType;
    recipeId: string | null;
    portions?: number;
  }) {
    return request<{ ok: true }>('/nutrition/menu/slot', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  async nutritionMenuFill(week: string, includePast = false) {
    return request<{ ok: true; filled: number; skipped: number }>(
      '/nutrition/menu/fill',
      { method: 'POST', body: JSON.stringify({ week, includePast }) }
    );
  },
  async nutritionMenuTemplates() {
    return request<{ ok: true; items: MenuTemplate[] }>(
      '/nutrition/menu/templates'
    );
  },
  async nutritionMenuSaveTemplate(input: { title: string; week: string }) {
    return request<{ ok: true; item: MenuTemplate }>(
      '/nutrition/menu/templates',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async nutritionMenuApplyTemplate(id: string, week: string) {
    return request<{ ok: true; applied: number; weekStart: string }>(
      `/nutrition/menu/templates/${id}/apply`,
      { method: 'POST', body: JSON.stringify({ week }) }
    );
  },
  async nutritionMenuDeleteTemplate(id: string) {
    return request<{ ok: true }>(`/nutrition/menu/templates/${id}`, {
      method: 'DELETE',
    });
  },
  async deleteAccount(password: string) {
    return request<{ ok: true }>('/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
  },
  async workoutCatalog() {
    return request<{ ok: true; items: CatalogItem[] }>('/workouts/catalog');
  },
  async workouts(from: string, to: string) {
    return request<{
      ok: true;
      from: string;
      to: string;
      items: WorkoutSession[];
    }>(`/workouts?from=${from}&to=${to}`);
  },
  async workoutCreate(input: {
    date: string;
    startTime?: string | null;
    programKey?: string | null;
    category?: string | null;
    exercises: SessionExercise[];
    rpe?: number | null;
    isTest?: boolean;
    notes?: string | null;
  }) {
    return request<{ ok: true; item: WorkoutSession }>('/workouts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async workoutUpdate(
    id: string,
    patch: {
      date?: string;
      startTime?: string | null;
      programKey?: string | null;
      category?: string | null;
      exercises?: SessionExercise[];
      rpe?: number | null;
      isTest?: boolean;
      notes?: string | null;
    }
  ) {
    return request<{ ok: true; item: WorkoutSession }>(`/workouts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  async workoutDelete(id: string) {
    return request<{ ok: true }>(`/workouts/${id}`, { method: 'DELETE' });
  },
  async adminTopics(status?: string) {
    return request<{ ok: true; items: ContentTopic[] }>(
      `/admin/topics${status ? `?status=${encodeURIComponent(status)}` : ''}`
    );
  },
  async adminCreateTopic(input: {
    title: string;
    rubric?: string;
    geography?: string | null;
    notes?: string | null;
  }) {
    return request<{ ok: true; item: ContentTopic }>('/admin/topics', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async adminUpdateTopic(
    id: string,
    patch: {
      title?: string;
      rubric?: string;
      geography?: string | null;
      status?: string;
      notes?: string | null;
    }
  ) {
    return request<{ ok: true; item: ContentTopic }>(`/admin/topics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  async adminDeleteTopic(id: string) {
    return request<{ ok: true }>(`/admin/topics/${id}`, { method: 'DELETE' });
  },
  async adminCalendar(from: string, to: string) {
    return request<{
      ok: true;
      from: string;
      to: string;
      items: CalendarPost[];
    }>(`/admin/calendar?from=${from}&to=${to}`);
  },
  async adminComments(filter: string) {
    return request<{
      ok: true;
      items: PostComment[];
      stats: CommentStats;
    }>(`/admin/comments?filter=${encodeURIComponent(filter)}`);
  },
  async adminAnalyzeComments(limit = 20) {
    return request<{ ok: true; analyzed: number }>(
      '/admin/comments/analyze',
      { method: 'POST', body: JSON.stringify({ limit }) }
    );
  },
  async adminReplyComment(id: string, text: string) {
    return request<{ ok: true }>(`/admin/comments/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },
  async adminMaxStatus() {
    return request<MaxStatus>('/admin/max/status');
  },
  async adminPublicationChannels() {
    return request<PublicationChannelsStatus>('/admin/channels');
  },
  async adminAddPublicationChannel(input: {
    platform: PublicationPlatform;
    externalId: string;
  }) {
    return request<{ ok: true; channel: PublicationChannel }>(
      '/admin/channels',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async adminRemovePublicationChannel(id: string) {
    return request<{ ok: true }>(`/admin/channels/${id}`, {
      method: 'DELETE',
    });
  },
  async adminMaxSubscribe(url?: string) {
    return request<{ ok: true; url: string }>('/admin/max/subscribe', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },
  async adminPublications() {
    return request<{ ok: true; items: Publication[] }>(
      '/admin/publications'
    );
  },
  async adminCreatePublication(input: {
    channelId?: number | null;
    topicId?: string | null;
    rubric?: string | null;
    plannedDate?: string | null;
    text: string;
    attachments?: PublicationAttachment[];
    scheduledAt?: string | null;
    forApproval?: boolean;
  }) {
    return request<{
      ok: true;
      item: Publication;
      approvalSent?: boolean;
      approvalError?: string | null;
    }>('/admin/publications', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async adminUpdatePublication(
    id: string,
    patch: {
      channelId?: number | null;
      topicId?: string | null;
      rubric?: string | null;
      plannedDate?: string | null;
      text?: string;
      attachments?: PublicationAttachment[];
      scheduledAt?: string | null;
    }
  ) {
    return request<{ ok: true; item: Publication }>(
      `/admin/publications/${id}`,
      { method: 'PUT', body: JSON.stringify(patch) }
    );
  },
  async adminDeletePublication(id: string) {
    return request<{ ok: true }>(`/admin/publications/${id}`, {
      method: 'DELETE',
    });
  },
  async adminPublishPublication(id: string) {
    return request<{ ok: true; error?: string }>(
      `/admin/publications/${id}/publish`,
      { method: 'POST' }
    );
  },
  async adminApprovePublication(id: string) {
    return request<{ ok: true }>(
      `/admin/publications/${id}/approve`,
      { method: 'POST' }
    );
  },
  async adminRevisePublication(id: string, comment = '') {
    return request<{ ok: true }>(
      `/admin/publications/${id}/revise`,
      {
        method: 'POST',
        body: JSON.stringify({ comment }),
      }
    );
  },
  async adminRequestPublicationApproval(id: string) {
    return request<{ ok: true; error?: string }>(
      `/admin/publications/${id}/request-approval`,
      { method: 'POST' }
    );
  },
  async adminInviteWaitlist(email: string) {
    return request<{
      ok: true;
      inviteId?: string;
      sent?: boolean;
      telegramSent?: boolean;
      maxSent?: boolean;
      alreadyInvited?: boolean;
    }>('/admin/waitlist/invite', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  async adminTestAccess() {
    return request<{ ok: true; open: boolean }>('/admin/test-access');
  },
  async adminSetTestAccess(open: boolean) {
    return request<{ ok: true; open: boolean }>('/admin/test-access', {
      method: 'PUT',
      body: JSON.stringify({ open }),
    });
  },
  async adminServiceAlerts(params: {
    q?: string;
    status?: string;
    monitor?: string;
    range?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    if (params.monitor) qs.set('monitor', params.monitor);
    if (params.range) qs.set('range', params.range);
    if (params.limit != null) qs.set('limit', String(params.limit));
    if (params.offset != null) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return request<{
      ok: true;
      items: Array<{
        id: string;
        source: string;
        monitor: string | null;
        status: string | null;
        message: string;
        created_at: string;
      }>;
      total: number;
      limit: number;
      offset: number;
      monitors: string[];
      telegramChatId: string | null;
    }>(`/admin/service-alerts${query ? `?${query}` : ''}`);
  },
  async adminTelegramBusinessStatus() {
    return request<TelegramBusinessStatus>('/admin/telegram-business/status');
  },
  async adminTelegramBusinessChats(params: {
    q?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.limit != null) qs.set('limit', String(params.limit));
    if (params.offset != null) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return request<{
      ok: true;
      total: number;
      chats: TelegramBusinessChat[];
    }>(`/admin/telegram-business/chats${query ? `?${query}` : ''}`);
  },
  async adminTelegramBusinessMessages(params: {
    chatId: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) {
    const qs = new URLSearchParams();
    qs.set('chatId', params.chatId);
    if (params.q) qs.set('q', params.q);
    if (params.limit != null) qs.set('limit', String(params.limit));
    if (params.offset != null) qs.set('offset', String(params.offset));
    return request<{
      ok: true;
      total: number;
      chat: {
        chatId: string;
        title: string | null;
        username: string | null;
      } | null;
      messages: TelegramBusinessMessage[];
    }>(`/admin/telegram-business/messages?${qs.toString()}`);
  },
  async adminTelegramBusinessDeleteChatMessages(chatId: string) {
    return request<{ ok: true; deleted: number }>(
      `/admin/telegram-business/chats/${encodeURIComponent(chatId)}/messages`,
      { method: 'DELETE' }
    );
  },
  async adminTelegramBusinessDeleteAll() {
    return request<{ ok: true; deleted: number }>(
      '/admin/telegram-business/messages',
      { method: 'DELETE' }
    );
  },
  async adminTelegramBusinessSettings() {
    return request<{ ok: true; retentionDays: number }>(
      '/admin/telegram-business/settings'
    );
  },
  async adminTelegramBusinessSaveSettings(retentionDays: number) {
    return request<{ ok: true; retentionDays: number }>(
      '/admin/telegram-business/settings',
      { method: 'PUT', body: JSON.stringify({ retentionDays }) }
    );
  },
  async adminTelegramBusinessCleanup() {
    return request<{ ok: true; deleted: number; retentionDays: number }>(
      '/admin/telegram-business/cleanup',
      { method: 'POST' }
    );
  },
  async adminPromotionAnalytics(days = 28) {
    return request<PromotionAnalytics>(
      `/admin/promotion/analytics?days=${encodeURIComponent(String(days))}`
    );
  },
  async accountPublicProfile() {
    return request<{ ok: true; settings: PublicProfileSettings }>(
      '/account/public-profile'
    );
  },
  async saveAccountPublicProfile(input: Partial<PublicProfileSettings>) {
    return request<{ ok: true; settings: PublicProfileSettings }>(
      '/account/public-profile',
      { method: 'PUT', body: JSON.stringify(input) }
    );
  },
  async publicProfile(slug: string) {
    return request<{ ok: true; profile: PublicProfileData }>(
      `/public/profiles/${encodeURIComponent(slug)}`
    );
  },
  async adminClientErrors(filter: 'open' | 'all' | 'resolved' = 'open') {
    return request<ClientErrorsResponse>(
      `/admin/client-errors?filter=${encodeURIComponent(filter)}`
    );
  },
  async adminResolveClientError(id: string, resolved: boolean) {
    return request<{ ok: true }>(
      `/admin/client-errors/${encodeURIComponent(id)}/resolve`,
      { method: 'POST', body: JSON.stringify({ resolved }) }
    );
  },
  async adminFunnelAnalytics(platform: 'telegram' | 'max' = 'telegram') {
    return request<FunnelAnalytics>(
      `/admin/funnel/analytics?platform=${encodeURIComponent(platform)}`
    );
  },
  async adminExperiments() {
    return request<{
      ok: true;
      ultraProfilesEnabled: boolean;
      proPlansEnabled: boolean;
      trialEnabled: boolean;
      telegramLandingEnabled: boolean;
      aboutPageEnabled: boolean;
      coachContourEnabled: boolean;
      manualEditorEnabled: boolean;
      manualEditorRoles: Array<'start' | 'pro' | 'trainer'>;
      authPasswordEnabled: boolean;
      authYandexEnabled: boolean;
      authVkEnabled: boolean;
      authTelegramEnabled: boolean;
      authMaxEnabled: boolean;
    }>('/admin/experiments');
  },
  async adminSaveExperiments(payload: {
    ultraProfilesEnabled?: boolean;
    proPlansEnabled?: boolean;
    trialEnabled?: boolean;
    telegramLandingEnabled?: boolean;
    aboutPageEnabled?: boolean;
    coachContourEnabled?: boolean;
    manualEditorEnabled?: boolean;
    manualEditorRoles?: Array<'start' | 'pro' | 'trainer'>;
    authPasswordEnabled?: boolean;
    authYandexEnabled?: boolean;
    authVkEnabled?: boolean;
    authTelegramEnabled?: boolean;
    authMaxEnabled?: boolean;
  }) {
    return request<{
      ok: true;
      ultraProfilesEnabled: boolean;
      proPlansEnabled: boolean;
      trialEnabled: boolean;
      telegramLandingEnabled: boolean;
      aboutPageEnabled: boolean;
      coachContourEnabled: boolean;
      manualEditorEnabled: boolean;
      manualEditorRoles: Array<'start' | 'pro' | 'trainer'>;
      authPasswordEnabled: boolean;
      authYandexEnabled: boolean;
      authVkEnabled: boolean;
      authTelegramEnabled: boolean;
      authMaxEnabled: boolean;
    }>('/admin/experiments', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async billingTariffs() {
    return request<{ ok: true; items: BillingTariff[] }>('/billing/tariffs');
  },
  async billingMe() {
    return request<BillingState>('/billing/me');
  },
  async billingRedeemCode(code: string) {
    return request<
      {
        ok: true;
        kind: string;
        title: string;
        days: number;
        aiActions: number;
        endsAt: string | null;
        state: BillingState;
      }
    >('/billing/codes/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },
  async accountTokens() {
    return request<{ ok: true; items: PersonalToken[]; scopes: string[] }>(
      '/account/tokens'
    );
  },
  async createAccountToken(
    name: string,
    scopes?: string[],
    expiresInDays?: number
  ) {
    return request<{
      ok: true;
      token: string;
      item: PersonalToken;
    }>('/account/tokens', {
      method: 'POST',
      body: JSON.stringify({ name, scopes, expiresInDays }),
    });
  },
  async accountAgentActivity(limit = 30) {
    return request<{ ok: true; items: ApiAuditEntry[] }>(
      `/account/agent-activity?limit=${limit}`
    );
  },
  async revokeAccountToken(id: string) {
    return request<{ ok: true }>(
      `/account/tokens/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async accountCalendarLink() {
    return request<{
      ok: true;
      token: string;
      url: string;
      item: PersonalToken;
    }>('/account/calendar-link', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async billingCreatePayment(tariffCode: string, channel?: 'max') {
    return request<{
      ok: true;
      paymentId: number;
      providerPaymentId: string;
      confirmationUrl: string;
      test: boolean;
    }>('/billing/payments', {
      method: 'POST',
      body: JSON.stringify({ tariffCode, channel }),
    });
  },
  async billingCreateTrial(tariffCode: string, channel?: 'max') {
    return request<{
      ok: true;
      paymentId: number;
      providerPaymentId: string;
      confirmationUrl: string;
      test: boolean;
    }>('/billing/trial', {
      method: 'POST',
      body: JSON.stringify({ tariffCode, channel }),
    });
  },
  async billingSyncPayment(providerPaymentId: string) {
    return request<BillingState & { ok: true; handled: boolean }>(
      `/billing/payments/${encodeURIComponent(providerPaymentId)}/sync`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },
  async billingCancelAutoRenew() {
    return request<BillingState>('/billing/subscription/cancel', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async billingResumeAutoRenew() {
    return request<BillingState>('/billing/subscription/resume', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async billingDetachCard() {
    return request<BillingState>('/billing/subscription/detach-card', {
      method: 'POST',
    });
  },
  async billingChangeSubscription(tariffCode: string) {
    return request<BillingState>('/billing/subscription/change', {
      method: 'POST',
      body: JSON.stringify({ tariffCode }),
    });
  },
  async testAccessRequest(input: {
    email: string;
    watchBrand: string;
    watchModel?: string;
    experience: string;
    raceDistances: string[];
    weeklySessions: string;
    helpMessage?: string;
    challengeId: string;
    answer: string;
  }) {
    return request<{ ok: true; alreadyRequested?: boolean }>('/waitlist/request', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async miniAppEarlyAccess(input: {
    platform: 'telegram' | 'max' | 'vk';
    initData?: string;
    rawQuery?: string;
    email: string;
    watchBrand: string;
    watchModel?: string;
    experience: string;
    raceDistances: string[];
    weeklySessions: string;
    helpMessage?: string;
  }) {
    return request<{ ok: true; alreadyRequested?: boolean }>(
      '/waitlist/mini-app',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async adminWaitlist() {
    return request<{
      ok: true;
      counts: {
        total: string;
        test: string;
        launch: string;
        unsubscribed: string;
      };
      items: Array<{
        email: string;
        wants_test: boolean;
        wants_launch: boolean;
        source: string | null;
        requested_access?: boolean;
        platform?: string | null;
        platform_user_id?: string | null;
        platform_username?: string | null;
        platform_display_name?: string | null;
        watch_brand?: string | null;
        watch_model?: string | null;
        experience?: string | null;
        race_distances?: string[] | null;
        weekly_sessions?: string | null;
        help_message?: string | null;
        requested_at?: string | null;
        invited_at?: string | null;
        invited_telegram_at?: string | null;
        invited_max_at?: string | null;
        created_at: string;
        test_notified_at: string | null;
        launch_notified_at: string | null;
        test_telegram_notified_at?: string | null;
        launch_telegram_notified_at?: string | null;
        test_max_notified_at?: string | null;
        launch_max_notified_at?: string | null;
        unsubscribed_at: string | null;
      }>;
    }>('/admin/waitlist');
  },
  async adminWaitlistNotify(input: {
    stage: 'test' | 'launch';
    subject: string;
    text: string;
    dryRun?: boolean;
  }) {
    return request<{
      ok: true;
      dryRun?: boolean;
      total?: number;
      sent?: number;
      failed?: number;
      telegramSent?: number;
      telegramFailed?: number;
      maxSent?: number;
      maxFailed?: number;
    }>('/admin/waitlist/notify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async adminInvites() {
    return request<{ ok: true; items: InviteView[]; registrationOpen: boolean }>(
      '/admin/invites'
    );
  },
  async adminCreateInvite(input: {
    maxUses?: number | null;
    expiresInDays?: number | null;
    rank?: string;
    eventName?: string | null;
    place?: string | null;
    note?: string | null;
    login?: string | null;
    email?: string | null;
  }) {
    return request<{ ok: true; invite: InviteView }>('/admin/invites', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async adminEmailInvite(id: string, to: string) {
    return request<{ ok: true }>(`/admin/invites/${id}/email`, {
      method: 'POST',
      body: JSON.stringify({ to }),
    });
  },
  async adminRevokeInvite(id: string) {
    return request<{ ok: true }>(`/admin/invites/${id}/revoke`, {
      method: 'POST',
    });
  },
  async trainingForecast(distanceKm: number, targetTimeSec?: number | null) {
    return request<{
      ok: true;
      forecast: {
        distanceKm: number;
        predictedSec: number;
        predictedLabel: string;
        heuristicLabel: string;
        source: 'v2' | 'heuristic';
        calibrated: boolean;
        intervalPct: number | null;
        intervalLoLabel: string | null;
        intervalHiLabel: string | null;
        scales: Array<{ tau: number; paceSecPerKm: number }>;
        dataQuality?: {
          level: 'ok' | 'partial' | 'insufficient';
          checks: FormModelCheck[];
        } | null;
        ai: boolean;
        basis: string[];
        advice: string[];
        runsUsed: number;
        riegelSec: number | null;
        riegelLabel: string;
        paceBasedSec: number | null;
        paceBasedLabel: string;
        avgPaceSec: number | null;
        avgPaceLabel: string;
        longestKm: number | null;
        longestSec: number | null;
        longestLabel: string;
        raceResultsUsed: number;
      };
    }>('/training/forecast', {
      method: 'POST',
      body: JSON.stringify({ distanceKm, targetTimeSec, timezone: clientTimeZone() }),
    });
  },
  async raceCreate(input: {
    name?: string;
    distanceKm: number;
    targetTimeSec?: number | null;
    checkpointEveryKm?: number;
    cutoffs?: unknown;
    sessionType?: 'training' | 'race';
  }) {
    return request<{ ok: true; session: RaceSession }>('/races', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async raceList() {
    return request<{ ok: true; items: RaceSession[] }>('/races');
  },
  async raceGet(id: string) {
    return request<{
      ok: true;
      session: RaceSession;
      splits: RaceSplit[];
      analysis: RaceAnalysis;
    }>(`/races/${id}`);
  },
  async raceSplit(id: string, input: { km: number; cumulativeSec: number; hr?: number | null }) {
    return request<{ ok: true; splits: RaceSplit[]; analysis: RaceAnalysis }>(
      `/races/${id}/splits`,
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async raceDeleteSplit(id: string, splitId: string) {
    return request<{ ok: true; splits: RaceSplit[]; analysis: RaceAnalysis }>(
      `/races/${id}/splits/${encodeURIComponent(splitId)}`,
      { method: 'DELETE' }
    );
  },
  async raceFinish(id: string) {
    return request<{
      ok: true;
      session: RaceSession;
      analysis: RaceAnalysis;
      entryId: string | null;
    }>(`/races/${id}/finish`, { method: 'POST' });
  },
  async raceAnalyze(id: string) {
    return request<{ ok: true; analysis: RaceAnalysis }>(
      `/races/${id}/analyze`,
      { method: 'POST' }
    );
  },
  async plannedRaces() {
    return request<{ ok: true; items: PlannedRace[] }>('/planned-races');
  },
  async trainingForecasts() {
    return request<{ ok: true; items: RaceForecast[] }>(
      '/training/forecasts'
    );
  },
  async plannedRaceCreate(input: PlannedRaceInput) {
    return request<{ ok: true; item: PlannedRace }>('/planned-races', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async plannedRaceUpdate(id: string, input: PlannedRaceInput) {
    return request<{ ok: true; item: PlannedRace }>(
      `/planned-races/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(input) }
    );
  },
  async plannedRaceDelete(id: string) {
    return request<{ ok: true }>(
      `/planned-races/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async raceResults() {
    return request<{
      ok: true;
      items: RaceResult[];
      hiddenAsUnreal?: number;
    }>('/race-results');
  },
  async raceResultCreate(input: RaceResultInput) {
    return request<{ ok: true; item: RaceResult }>('/race-results', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async raceResultUpdate(id: string, input: RaceResultInput) {
    return request<{ ok: true; item: RaceResult }>(
      `/race-results/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(input) }
    );
  },
  async raceResultSuggestions(timezone?: string) {
    const query = timezone ? `?timezone=${encodeURIComponent(timezone)}` : '';
    return request<{ ok: true; items: RaceResultSuggestion[] }>(
      `/race-results/match-suggestions${query}`
    );
  },
  async raceResultRunMatches(id: string) {
    return request<{ ok: true; items: RaceResultRunMatch[] }>(
      `/race-results/${encodeURIComponent(id)}/run-matches`
    );
  },
  async raceResultLinkRun(id: string, runId: string) {
    return request<{ ok: true; item: RaceResult }>(
      `/race-results/${encodeURIComponent(id)}/link-run`,
      { method: 'POST', body: JSON.stringify({ runId }) }
    );
  },
  async raceResultUnlinkRun(id: string) {
    return request<{ ok: true; item: RaceResult }>(
      `/race-results/${encodeURIComponent(id)}/link-run`,
      { method: 'DELETE' }
    );
  },
  async raceResultDelete(id: string) {
    return request<{ ok: true }>(
      `/race-results/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async createSyncToken(label = 'Prana-Bindu') {
    return request<{ ok: true; token: string; label: string }>(
      '/account/sync-token',
      { method: 'POST', body: JSON.stringify({ label }) }
    );
  },
  async revokeSyncToken() {
    return request<{ ok: true }>('/account/sync-token', { method: 'DELETE' });
  },
  async trainingMethodology() {
    return request<{
      ok: true;
      version: string;
      sections: MethodologySection[];
      generatedAt: string;
    }>('/training/methodology');
  },
  async trainingProgression() {
    return request<{ ok: true } & Progression>('/training/progression');
  },
  async setIllness(active: boolean, days = 7) {
    return request<{ ok: true; active: boolean; illnessUntil: string | null }>(
      '/training/illness',
      { method: 'POST', body: JSON.stringify({ active, days }) }
    );
  },
  async accountSurvey() {
    return request<{
      ok: true;
      enabled: boolean;
      completed: boolean;
      survey: Record<string, unknown> | null;
      prefill: {
        watch_brand?: string | null;
        watch_model?: string | null;
        experience?: string | null;
        race_distances?: string[] | null;
        weekly_sessions?: string | null;
        help_message?: string | null;
      } | null;
    }>('/account/survey');
  },
  async saveTesterSurvey(input: {
    skipped?: boolean;
    watchBrand?: string;
    watchModel?: string;
    experience?: string;
    raceDistances?: string[];
    weeklySessions?: string;
    goal?: string;
  }) {
    return request<{ ok: true }>('/account/survey', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async adminTesterSurvey() {
    return request<{
      ok: true;
      enabled: boolean;
      total: number;
      skipped: number;
      items: Array<{
        email: string;
        display_name: string | null;
        watch_brand: string | null;
        watch_model: string | null;
        experience: string | null;
        race_distances: string[] | null;
        weekly_sessions: string | null;
        goal: string | null;
        skipped: boolean;
        updated_at: string;
      }>;
    }>('/admin/tester-survey');
  },
  async adminSetTesterSurvey(enabled: boolean) {
    return request<{ ok: true; enabled: boolean }>('/admin/tester-survey', {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    });
  },
  async waitlistChallenge() {
    return request<{ ok: true; id: string; question: string }>(
      '/waitlist/challenge'
    );
  },
  async waitlistSubscribe(input: {
    email: string;
    wantsTest: boolean;
    wantsLaunch: boolean;
    challengeId: string;
    answer: string;
  }) {
    return request<{ ok: true }>('/waitlist', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async sandboxPlan(input: {
    distanceKm: number;
    paceSecPerKm: number;
    weeks: number;
    weeklyKm: number;
    longKm: number;
  }) {
    return request<SandboxPlanResult>('/sandbox/plan', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async trainingFormSummary() {
    return request<FormSummary>('/training/form-summary');
  },
  async trainingFormModel() {
    return request<{ ok: true; model: FormModelData }>(
      '/training/form-model'
    );
  },
  async trainingRuns(params: { limit?: number; before?: string | null } = {}) {
    const query = new URLSearchParams();
    query.set('limit', String(params.limit ?? 20));
    if (params.before) query.set('before', params.before);
    return request<{
      ok: true;
      from: string;
      to: string;
      items: TrainingRun[];
      nextBefore: string | null;
    }>(`/training/runs?${query.toString()}`);
  },
  async trainingRpePending() {
    return request<{ ok: true; items: PendingRpeRun[] }>(
      '/training/rpe-pending'
    );
  },
  async confirmRunQuality(
    trackId: string,
    kind:
      | 'intervals'
      | 'tempo'
      | 'fartlek'
      | 'progression'
      | 'hills'
      | 'other'
      | 'none',
    params?: Record<string, unknown>
  ) {
    return request<{ ok: true; item: unknown }>(
      `/training/runs/${encodeURIComponent(trackId)}/quality`,
      { method: 'POST', body: JSON.stringify({ kind, params }) }
    );
  },
  async trainingRunDetail(trackId: string) {
    return request<TrainingRunDetail & { ok: true }>(
      `/training/runs/${encodeURIComponent(trackId)}/detail`
    );
  },
  async trainingRecap(period: RecapPeriod, anchor?: string) {
    const query = new URLSearchParams({ period });
    if (anchor) query.set('anchor', anchor);
    return request<{ ok: true; recap: PeriodRecap }>(
      `/training/recap?${query.toString()}`
    );
  },
  async trainingYearRecap(year?: number) {
    const query = year ? `?year=${year}` : '';
    return request<{ ok: true; recap: YearRecap }>(
      `/training/year-recap${query}`
    );
  },
  async routesVideoOptions() {
    return request<RoutesVideoOptions>('/training/routes-video/options');
  },
  async routesVideoCreate(payload: {
    tier?: 'teaser' | 'full';
    year?: number;
    music?: string;
  }) {
    return request<{ ok: true; item: RoutesVideoJob; quota: RoutesVideoQuota }>(
      '/training/routes-video',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  async routesVideoList() {
    return request<{ ok: true; items: RoutesVideoJob[] }>(
      '/training/routes-video'
    );
  },
  async routesVideoGet(id: string) {
    return request<{ ok: true; item: RoutesVideoJob }>(
      `/training/routes-video/${encodeURIComponent(id)}`
    );
  },
  async routesVideoDelete(id: string) {
    return request<{ ok: true }>(
      `/training/routes-video/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async trainingSync() {
    return request<{ ok: true; synced: number; skipped: boolean }>(
      '/training/sync',
      { method: 'POST' }
    );
  },
  async trainingSyncHistory() {
    return request<{ ok: true; items: ProviderSyncLogItem[] }>(
      '/training/sync-history?limit=30'
    );
  },
  async trainingFeedback(from?: string, to?: string) {
    const query = new URLSearchParams();
    if (from) query.set('from', from);
    if (to) query.set('to', to);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<{ ok: true; items: RunFeedback[] }>(
      `/training/feedback${suffix}`
    );
  },
  async saveRunFeedback(
    externalId: string,
    payload: {
      rating: number | null;
      runDate: string;
      note?: string | null;
      nutrition?: RunNutrition | null;
    }
  ) {
    return request<{ ok: true; removed?: boolean; item?: RunFeedback }>(
      `/training/feedback/${encodeURIComponent(externalId)}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    );
  },
  async syncBodyFromDevices() {
    return request<{ ok: true; from: string; to: string; synced?: number }>(
      '/training/body/sync',
      { method: 'POST' }
    );
  },
  async addBodyMeasurement(input: {
    date: string;
    weightKg?: number | null;
    restingHr?: number | null;
  }) {
    return request<{ ok: true; date: string }>('/training/body', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async dailyTracking() {
    return request<{ ok: true; today: DailyTracking; week: unknown[]; averages: { waterMl: number | null; caloriesKcal: number | null } }>(
      '/training/daily'
    );
  },
  async updateDaily(input: {
    waterDelta?: number;
    waterMl?: number;
    caloriesKcal?: number | null;
    calisthenics?: Record<string, boolean>;
  }) {
    return request<{ ok: true; today: DailyTracking }>('/training/daily', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async trainingMorning() {
    return request<{ ok: true; checkin: MorningCheckin | null; readiness: MorningReadiness }>(
      '/training/morning'
    );
  },
  async saveMorning(input: MorningCheckin) {
    return request<{ ok: true; checkin: MorningCheckin | null; readiness: MorningReadiness }>(
      '/training/morning',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async trainingSleep(days = 14) {
    return request<SleepSummary>(`/training/sleep?days=${days}`);
  },
  async trainingLoad(days = 90) {
    return request<TrainingLoad>(`/training/load?days=${days}`);
  },
  async trainingFitness(days = 90) {
    return request<FitnessData>(`/training/fitness?days=${days}`);
  },
  async trainingPaceCurve(days = 365) {
    return request<PaceCurveData>(`/training/pace-curve?days=${days}`);
  },
  async trainingHrCurve(days = 365) {
    return request<HrCurveData>(`/training/hr-curve?days=${days}`);
  },
  async trainingTotals(params: {
    from?: string;
    to?: string;
    groupBy?: TotalsGroupBy;
  }) {
    const query = new URLSearchParams();
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.groupBy) query.set('groupBy', params.groupBy);
    return request<RunTotalsData>(`/training/totals?${query.toString()}`);
  },
  async trainingMarathonShape(targetDate?: string) {
    const query = new URLSearchParams();
    if (targetDate) query.set('targetDate', targetDate);
    const suffix = query.toString();
    return request<MarathonShapeData>(
      `/training/marathon-shape${suffix ? `?${suffix}` : ''}`
    );
  },
  async trainingVdot(days = 365) {
    return request<EffectiveVdotData>(`/training/vdot?days=${days}`);
  },
  async trainingStatus() {
    return request<TrainingStatusData>('/training/status');
  },
  async trainingSeasons(years = 3) {
    return request<SeasonComparisonData>(`/training/seasons?years=${years}`);
  },
  async trainingDistribution(days = 84, groupBy: 'week' | 'month' = 'week') {
    return request<TrainingDistributionData>(
      `/training/training-distribution?days=${days}&groupBy=${groupBy}`
    );
  },
  async trainingDurability(days = 120, minMinutes = 60) {
    return request<DurabilityData>(
      `/training/durability?days=${days}&minMinutes=${minMinutes}`
    );
  },
  async trainingCompare(a: string, b: string) {
    const query = new URLSearchParams({ a, b });
    return request<CompareRunsData>(`/training/compare?${query.toString()}`);
  },
  async trainingAnalyticsSync(options: {
    trackIds?: string[];
    limit?: number;
  } = {}) {
    return request<{
      ok: true;
      processed: number;
      withStreams: number;
      failed: number;
      remaining: number;
      syncedTrackIds?: string[];
    }>('/training/analytics/sync', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  },
  async trainingFitnessProjection(days = 366) {
    return request<{ ok: true; projection: FormProjectionData }>(
      `/training/fitness/projection?days=${days}`
    );
  },
  async trainingRecords(days = 365) {
    return request<TimeRecordData>(`/training/records?days=${days}`);
  },
  async trainingRunShoe(trackId: string, shoeId: string | null) {
    return request<{ ok: true; shoeId: string | null }>(
      `/training/runs/${encodeURIComponent(trackId)}/shoe`,
      {
        method: 'PATCH',
        body: JSON.stringify({ shoeId }),
      }
    );
  },
  async accountShoes() {
    return request<{ ok: true; items: Shoe[] }>('/account/shoes');
  },
  async createShoe(body: {
    name: string;
    brand?: string | null;
    initialKm?: number;
    targetKm?: number;
    startedOn?: string | null;
    notes?: string | null;
  }) {
    return request<{ ok: true; item: Shoe }>('/account/shoes', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  async updateShoe(
    id: string,
    body: Partial<{
      name: string;
      brand: string | null;
      initialKm: number;
      targetKm: number;
      startedOn: string | null;
      retiredOn: string | null;
      notes: string | null;
    }>
  ) {
    return request<{ ok: true; item: Shoe }>(
      `/account/shoes/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },
  async deleteShoe(id: string) {
    return request<{ ok: true }>(
      `/account/shoes/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async importRunFile(input: { filename: string; contentBase64: string }) {
    return request<{
      ok: true;
      imported?: number;
      skipped?: boolean;
      reason?: string;
      id?: string;
      run?: {
        date: string;
        distanceKm: number;
        durationSec: number;
        avgHr: number | null;
        maxHr: number | null;
        elevationGain: number | null;
      };
    }>('/training/import', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async importStravaArchive(
    blob: Blob,
    onProgress?: (percent: number) => void
  ) {
    const token = getToken();
    return new Promise<{ ok: true; job: StravaImportJob }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/training/import/strava`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / Math.max(1, event.total)) * 100));
        }
      };
      xhr.onload = () => {
        let payload: unknown = null;
        try {
          payload = JSON.parse(xhr.responseText || '{}');
        } catch {
          payload = null;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload as { ok: true; job: StravaImportJob });
        } else {
          if (xhr.status === 401) setToken(null);
          const message =
            (payload as { error?: string } | null)?.error ??
            `HTTP ${xhr.status}`;
          reject(new ApiError(xhr.status, message, payload));
        }
      };
      xhr.onerror = () => reject(new ApiError(0, 'network_error', null));
      xhr.send(blob);
    });
  },
  async stravaImportStatus(jobId: string) {
    return request<{ ok: true; job: StravaImportJob }>(
      `/training/import/strava/${encodeURIComponent(jobId)}`
    );
  },
  async trainingSummary(days = 90) {
    return request<{
      ok: true;
      from: string;
      to: string;
      summary: TrainingSummary;
      recommendation: PeriodRecommendation;
      recent: TrainingRun[];
    }>(`/training/summary?days=${days}`);
  },
  async trainingSettings() {
    return request<{
      ok: true;
      settings: AthleteSettings;
      medicalAck: MedicalAckInfo;
    }>('/training/settings');
  },
  async globalPlan() {
    return request<{ ok: true; plan: GlobalPlan }>(
      '/training/global-plan'
    );
  },
  async scenarioDraft(plannedRaceId: string) {
    return request<{
      ok: true;
      draft: {
        id: string;
        createdAt: string;
        plan: {
          weeks?: PlanWeek[];
          paces?: Record<string, number>;
          result?: unknown;
          savedAt?: string;
        };
      } | null;
    }>(`/training/plan/scenario/draft?plannedRaceId=${encodeURIComponent(plannedRaceId)}`);
  },
  async saveScenarioDraft(body: {
    plannedRaceId: string;
    weeks: PlanWeek[];
    paces?: Record<string, number>;
    result?: unknown;
  }) {
    return request<{ ok: true; id: string; createdAt: string }>(
      '/training/plan/scenario/draft',
      { method: 'POST', body: JSON.stringify(body) }
    );
  },
  async calibration() {
    return request<CalibrationData>('/admin/calibration');
  },
  async saveCalibration(settings: Partial<CalibrationSettings>) {
    return request<{ ok: true; settings: CalibrationSettings }>(
      '/admin/calibration',
      { method: 'PUT', body: JSON.stringify(settings) }
    );
  },
  async manualEditorAccess() {
    return request<{ ok: true; canUse: boolean }>(
      '/training/manual-editor/access'
    );
  },
  async planImpact(body: {
    plannedRaceId: string;
    weeks?: PlanWeek[];
    paces?: Record<string, number>;
  }) {
    return request<PlanImpactResponse>('/training/plan/impact', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  async planScenario(body: {
    plannedRaceId?: string;
    raceDate?: string;
    distanceKm?: number;
    targetTimeSec?: number | null;
    weeks: PlanWeek[];
    paces?: Record<string, number>;
  }) {
    return request<PlanScenarioResult>('/training/plan/scenario', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  async manualPlans(plannedRaceId: string) {
    return request<{ ok: true; items: ManualPlanSummary[] }>(
      `/training/manual-plans?plannedRaceId=${encodeURIComponent(plannedRaceId)}`
    );
  },
  async manualPlan(id: string) {
    return request<{ ok: true; item: ManualPlanItem }>(
      `/training/manual-plans/${encodeURIComponent(id)}`
    );
  },
  async saveManualPlan(input: {
    plannedRaceId: string;
    weeks: PlanWeek[];
    paces?: Record<string, number>;
    note?: string | null;
  }) {
    return request<{ ok: true; item: { id: string; version: number } }>(
      '/training/manual-plans',
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  async restoreManualPlan(id: string) {
    return request<{ ok: true; item: { id: string; version: number } }>(
      `/training/manual-plans/${encodeURIComponent(id)}/restore`,
      { method: 'POST', body: '{}' }
    );
  },
  async applyManualPlan(id: string) {
    return request<{ ok: true; plannedRaceId: string }>(
      `/training/manual-plans/${encodeURIComponent(id)}/apply`,
      { method: 'POST', body: '{}' }
    );
  },
  async deactivateManualPlan(plannedRaceId: string) {
    return request<{ ok: true }>('/training/manual-plans/deactivate', {
      method: 'POST',
      body: JSON.stringify({ plannedRaceId }),
    });
  },
  async trainingPlan() {
    return request<{ ok: true; plan: SavedPlan }>('/training/plan');
  },
  async saveTrainingPlan() {
    return request<{ ok: true; planId: string; version: number }>(
      '/training/plan',
      { method: 'POST' }
    );
  },
  async reviseTrainingPlan() {
    return request<{
      ok: true;
      planId: string;
      version: number;
      changes: {
        missed: number;
        oldPeakKm: number | null;
        newPeakKm: number;
        oldProjectedSec: number | null;
        newProjectedSec: number;
        weeks: number;
      };
    }>('/training/plan/revise', { method: 'POST' });
  },
  async planWorkoutReadiness(
    id: string,
    action: 'leave' | 'easier' | 'skip'
  ) {
    return request<{ ok: true; item: { id: string; action?: string } }>(
      `/training/plan/workouts/${encodeURIComponent(id)}/readiness`,
      { method: 'POST', body: JSON.stringify({ action }) }
    );
  },
  async updatePlanWorkout(
    id: string,
    status: 'planned' | 'done' | 'skipped' | 'missed' | 'moved'
  ) {
    return request<{ ok: true; item: { id: string; status: string } }>(
      `/training/plan/workouts/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) }
    );
  },
  async saveTrainingSettings(
    settings: AthleteSettings & { medicalAck?: boolean }
  ) {
    return request<{
      ok: true;
      settings: AthleteSettings;
      medicalAck: MedicalAckInfo;
    }>('/training/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
  async trainingReadiness(input: {
    distanceKm?: number;
    plannedRaceId?: string;
    targetTimeSec?: number | null;
    days?: number;
  }) {
    return request<{ ok: true; readiness: Readiness }>('/training/readiness', {
      method: 'POST',
      body: JSON.stringify({ ...input, timezone: clientTimeZone() }),
    });
  },
  async trainingForecastHistory(params: {
    plannedRaceId?: string;
    distanceKm?: number;
    limit?: number;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.plannedRaceId) qs.set('plannedRaceId', params.plannedRaceId);
    if (params.distanceKm != null) qs.set('distanceKm', String(params.distanceKm));
    if (params.limit != null) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ ok: true; items: ForecastHistoryItem[] }>(
      `/training/forecast-history${suffix}`
    );
  },
  async me() {
    return request<{ ok: true; user: User }>('/auth/me');
  },
  async referral() {
    return request<{ ok: true; referral: ReferralInfo }>('/auth/referral');
  },
  async logout() {
    return request<{ ok: true }>('/auth/logout', { method: 'POST' });
  },
  async entryStats() {
    return request<{
      ok: true;
      items: EntryStat[];
      total: number;
      latest: {
        id: string;
        kind: string;
        title: string | null;
        occurred_at: string;
      } | null;
    }>('/entries/stats');
  },
  async listEntries(params: { before?: string | null; tag?: string | null; kind?: string | null }) {
    const q = new URLSearchParams();
    q.set('limit', '20');
    if (params.before) q.set('before', params.before);
    if (params.tag) q.set('tag', params.tag);
    if (params.kind) q.set('kind', params.kind);
    return request<{ ok: true; items: Entry[]; nextBefore: string | null }>(
      `/entries?${q.toString()}`
    );
  },
  async createEntry(input: EntryInput) {
    return request<{ ok: true; item: Entry }>('/entries', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  async updateEntry(id: string, rev: number, input: EntryInput) {
    return request<{ ok: true; item: Entry }>(`/entries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ rev, ...input }),
    });
  },
  async deleteEntry(id: string) {
    return request<{ ok: true }>(`/entries/${id}`, { method: 'DELETE' });
  },
  async listTags() {
    return request<{ ok: true; items: Tag[] }>('/tags');
  },
  async account() {
    return request<{
      ok: true;
      user: User;
      devices: Device[];
      garminAvailable?: boolean;
      corosAvailable?: boolean;
      polarAvailable?: boolean;
      polarConfigured?: boolean;
      suuntoAvailable?: boolean;
      suuntoConfigured?: boolean;
    }>('/account');
  },
  async profile() {
    return request<{ ok: true; profile: AthleteProfile }>('/account/profile');
  },
  async saveProfile(profile: AthleteProfile) {
    return request<{ ok: true; profile: AthleteProfile }>('/account/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
  },
  async linkDevice(
    provider: string,
    secret: string,
    label?: string,
    meta?: Record<string, unknown>
  ) {
    return request<{ ok: true; device: Device }>(
      `/account/devices/${encodeURIComponent(provider)}`,
      { method: 'PUT', body: JSON.stringify({ secret, label, meta }) }
    );
  },
  async zeppLogin(email: string, password: string) {
    return request<{ ok: true; device: Device }>(
      '/account/devices/zepp-direct/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    );
  },
  async intervalsConnect(apiKey: string, athleteId?: string) {
    return request<{ ok: true; device: Device }>(
      '/account/devices/intervals-icu/connect',
      {
        method: 'POST',
        body: JSON.stringify({ apiKey, athleteId: athleteId ?? '' }),
      }
    );
  },
  async garminLogin(email: string, password: string) {
    return request<{
      ok: true;
      mfaRequired: boolean;
      method?: string;
      device?: Device | null;
    }>('/account/devices/garmin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  async garminMfa(code: string) {
    return request<{ ok: true; device: Device | null }>(
      '/account/devices/garmin/mfa',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      }
    );
  },
  async corosConnectStart(region: 'eu' | 'us' | 'cn') {
    return request<{
      ok: true;
      authorizeUrl: string;
      region: 'eu' | 'us' | 'cn';
    }>('/account/devices/coros/connect', {
      method: 'POST',
      body: JSON.stringify({ region }),
    });
  },
  async polarConnectStart() {
    return request<{ ok: true; authorizeUrl: string }>(
      '/account/devices/polar/connect',
      { method: 'POST', body: JSON.stringify({}) }
    );
  },
  async suuntoConnectStart() {
    return request<{ ok: true; authorizeUrl: string }>(
      '/account/devices/suunto/connect',
      { method: 'POST', body: JSON.stringify({}) }
    );
  },
  async unlinkDevice(provider: string) {
    return request<{ ok: true }>(
      `/account/devices/${encodeURIComponent(provider)}`,
      { method: 'DELETE' }
    );
  },
  async announcementsUnread() {
    return request<{ ok: true; items: Announcement[] }>(
      '/announcements/unread'
    );
  },
  async markAnnouncementRead(id: string) {
    return request<{ ok: true }>(
      `/announcements/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    );
  },
  async knowledgeList(params: {
    type?: KnowledgeType;
    rubric?: string;
    tag?: string;
    q?: string;
    limit?: number;
  } = {}) {
    const query = new URLSearchParams();
    if (params.type) query.set('type', params.type);
    if (params.rubric) query.set('rubric', params.rubric);
    if (params.tag) query.set('tag', params.tag);
    if (params.q) query.set('q', params.q);
    if (params.limit) query.set('limit', String(params.limit));
    const suffix = query.toString();
    return request<{ ok: true; items: KnowledgeItem[] }>(
      `/knowledge${suffix ? `?${suffix}` : ''}`
    );
  },
  async knowledgeSearch(q: string, limit = 120) {
    const query = new URLSearchParams({ q, limit: String(limit) });
    return request<KnowledgeSearchResult>(`/knowledge/search?${query.toString()}`);
  },
  async knowledgeEntry(slug: string) {
    return request<{ ok: true; item: KnowledgeItem }>(
      `/knowledge/${encodeURIComponent(slug)}`
    );
  },
  async knowledgeAdminList() {
    return request<{ ok: true; items: KnowledgeItem[] }>(
      '/knowledge/admin/list'
    );
  },
  async knowledgeAdminGet(id: string) {
    return request<{ ok: true; item: KnowledgeItem }>(
      `/knowledge/admin/${encodeURIComponent(id)}`
    );
  },
  async knowledgeSave(id: string | null, input: KnowledgeInput) {
    return request<{ ok: true; item: KnowledgeItem }>(
      id
        ? `/knowledge/admin/${encodeURIComponent(id)}`
        : '/knowledge/admin',
      {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }
    );
  },
  async knowledgeDelete(id: string) {
    return request<{ ok: true }>(
      `/knowledge/admin/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async knowledgeSetApproval(id: string, approved: boolean) {
    return request<{ ok: true; item: KnowledgeItem }>(
      `/knowledge/admin/${encodeURIComponent(id)}/approval`,
      {
        method: 'PUT',
        body: JSON.stringify({ approved }),
      }
    );
  },
  async adminRaceCatalog(params: {
    status?: string;
    q?: string;
    from?: string;
    to?: string;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const suffix = qs.toString();
    return request<{
      ok: true;
      items: RaceCatalogItem[];
      stats: RaceCatalogStats;
    }>(`/admin/race-catalog${suffix ? `?${suffix}` : ''}`);
  },
  async adminRaceCatalogFetch(sources?: string[]) {
    return request<{
      ok: true;
      results: RaceCatalogFetchResult[];
      stats: RaceCatalogStats;
    }>('/admin/race-catalog/fetch', {
      method: 'POST',
      body: JSON.stringify(sources ? { sources } : {}),
    });
  },
  async adminRaceCatalogSetStatus(
    id: string,
    status: RaceCatalogStatus,
    reason?: string | null
  ) {
    return request<{ ok: true; item: RaceCatalogItem }>(
      `/admin/race-catalog/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ status, reason: reason ?? null }),
      }
    );
  },
  async adminRaceCatalogUpdateEditorial(
    id: string,
    patch: { editorNote?: string | null; editorPick?: boolean }
  ) {
    return request<{ ok: true; item: RaceCatalogItem }>(
      `/admin/race-catalog/${encodeURIComponent(id)}/editorial`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    );
  },
  async raceCalendarUpcoming(params: {
    from?: string;
    to?: string;
    q?: string;
    limit?: number;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.q) qs.set('q', params.q);
    if (params.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString();
    return request<{ ok: true; generatedAt: string; items: PublicRaceItem[] }>(
      `/race-calendar${suffix ? `?${suffix}` : ''}`
    );
  },
  async appConfig() {
    return request<AppConfig>('/app-config', { cache: 'no-store' });
  },
  async aboutPage() {
    return request<{ ok: true; content: AboutContent }>('/about');
  },
  async adminAboutPage() {
    return request<{ ok: true; enabled: boolean; content: AboutContent }>(
      '/admin/about'
    );
  },
  async adminSaveAboutPage(payload: {
    enabled?: boolean;
    content?: AboutContent;
  }) {
    return request<{ ok: true; enabled: boolean; content: AboutContent }>(
      '/admin/about',
      { method: 'PUT', body: JSON.stringify(payload) }
    );
  },
  async adminSocial(params: {
    status?: string;
    platform?: string;
    gender?: string;
    activeOnly?: boolean;
    q?: string;
  } = {}) {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.platform) qs.set('platform', params.platform);
    if (params.gender) qs.set('gender', params.gender);
    if (params.activeOnly) qs.set('activeOnly', '1');
    if (params.q) qs.set('q', params.q);
    const suffix = qs.toString();
    return request<{
      ok: true;
      items: SocialAccount[];
      stats: SocialDiscoveryStats;
    }>(`/admin/social${suffix ? `?${suffix}` : ''}`);
  },
  async adminSocialDiscover(payload: {
    source: 'probeg_clubs' | 'manual' | 'vk_search';
    text?: string;
    query?: string;
    onlyNew?: boolean;
  }) {
    return request<{
      ok: true;
      result: Record<string, number>;
      stats: SocialDiscoveryStats;
    }>('/admin/social/discover', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminSocialUpdate(
    id: string,
    payload: { status?: SocialAccount['status']; note?: string | null }
  ) {
    return request<{
      ok: true;
      item: SocialAccount;
      stats: SocialDiscoveryStats;
    }>(`/admin/social/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async adminSocialFollow(id: string) {
    return request<{
      ok: true;
      item: SocialAccount;
      action: string;
      stats: SocialDiscoveryStats;
    }>(`/admin/social/${encodeURIComponent(id)}/follow`, {
      method: 'POST',
    });
  },
  async adminSocialVkStatus() {
    return request<{
      ok: true;
      configured: boolean;
      meta: {
        userId?: string | null;
        name?: string | null;
        screenName?: string | null;
        source?: string | null;
      } | null;
      apiAccess?: boolean | null;
      apiError?: string | null;
      redirectUri: string;
      appConfigured: boolean;
    }>('/admin/social/vk/status');
  },
  async adminSocialCheckActivity(limit = 25) {
    return request<{
      ok: true;
      result: { checked: number; withRecentPosts: number; errors: number };
      stats: SocialDiscoveryStats;
    }>('/admin/social/check-activity', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    });
  },
  async adminSocialCheckFollows(days = 30) {
    return request<{
      ok: true;
      result: { checked: number; mutual: number; noFollowBack: number };
      stats: SocialDiscoveryStats;
    }>('/admin/social/check-follows', {
      method: 'POST',
      body: JSON.stringify({ days }),
    });
  },
  async adminSocialSyncFriends(limit = 10, maxFriends = 100) {
    return request<{
      ok: true;
      result: {
        accountsProcessed: number;
        mutual: number;
        skipped: number;
        edgesFound: number;
        edgesAdded: number;
        candidatesAdded: number;
        candidatesUpdated: number;
        clubsProcessed: number;
        clubMembersFound: number;
        clubCandidatesAdded: number;
        clubCandidatesUpdated: number;
        errors: Array<{ id: string; title: string | null; error: string }>;
      };
      stats: SocialDiscoveryStats;
    }>('/admin/social/vk/sync-friends', {
      method: 'POST',
      body: JSON.stringify({ limit, maxFriends }),
    });
  },
  async adminVideoJobs() {
    return request<{ ok: true; items: VideoRenderJob[] }>('/admin/videos');
  },
  async adminVideoCreate(payload: {
    kind: 'run' | 'week' | 'month' | 'quarter' | 'half' | 'year';
    renderer?: 'cloud' | 'local';
    themes?: Array<'dark' | 'light' | 'tiktok'>;
    year?: number;
    slide?: string;
    anchor?: string;
    trackId?: string;
    template?: string;
    metric?: string;
    format?: string;
    view?: string;
    background?: string;
    photo?: string;
    title?: string;
    music?: string;
    minimalInfo?: boolean;
    withoutLogo?: boolean;
    hideTrackEnds?: boolean;
  }) {
    return request<{ ok: true; item: VideoRenderJob }>('/admin/videos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminVideoDelete(id: string) {
    return request<{ ok: true }>(`/admin/videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  async adminOwnerStudioOptions() {
    return request<OwnerStudioOptions>('/admin/owner-studio/options');
  },
  async adminOwnerStudioAutofill(payload: { templateId: string; mode?: string }) {
    return request<{
      ok: true;
      templateId: string;
      fields: Record<string, string>;
      asOf: string;
      summary: string;
    }>('/admin/owner-studio/autofill', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminOwnerStudioVoice(payload: {
    templateId: string;
    text: string;
    music: string;
    deep: boolean;
    lengthScale: number;
    musicGain: number;
  }) {
    return request<{ ok: true; item: OwnerStudioVoiceItem }>(
      '/admin/owner-studio/voice',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  async adminOwnerStudioVideos() {
    return request<{ ok: true; items: OwnerStudioVideoJob[] }>(
      '/admin/owner-studio/videos'
    );
  },
  async adminOwnerStudioYearRecap(year: number) {
    return request<OwnerYearSlidesPayload>(
      `/admin/owner-studio/year-slides/recap?year=${encodeURIComponent(year)}`
    );
  },
  async adminOwnerStudioYearDraft(payload: {
    year: number;
    selected: Record<string, boolean>;
    texts: Record<string, string>;
    options: Record<string, unknown>;
  }) {
    return request<{ ok: true; year: number; updatedAt: string }>(
      '/admin/owner-studio/year-slides/draft',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  async adminOwnerStudioYearVoice(payload: {
    year: number;
    slides: Array<{ key: string; text: string }>;
    deep: boolean;
    lengthScale: number;
  }) {
    return request<{
      ok: true;
      sessionId: string;
      totalDuration: number;
      previewUrl: string;
      slides: Array<{
        key: string;
        label: string;
        duration: number;
        slideDuration: number;
        url: string;
      }>;
    }>('/admin/owner-studio/year-slides/voice', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminOwnerStudioVoices() {
    return request<{
      ok: true;
      items: OwnerStudioVoiceFile[];
      totalBytes: number;
    }>('/admin/owner-studio/voices');
  },
  async adminOwnerStudioDeleteVoice(file: string) {
    return request<{ ok: true; deletedBytes: number }>(
      `/admin/owner-studio/voices/${encodeURIComponent(file)}`,
      { method: 'DELETE' }
    );
  },
  async adminOwnerStudioCleanupVoices() {
    return request<{
      ok: true;
      deleted: number;
      kept: number;
      freedBytes: number;
    }>('/admin/owner-studio/voices/cleanup', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async adminOwnerStudioBuildVideo(payload: {
    templateId: string;
    audioFile: string;
    withVoice?: boolean;
    music?: string;
    musicGain?: number;
    fields: Record<string, string>;
    finalText: string;
    title?: string;
    themes: string[];
    outputName?: string;
    year?: number;
    sessionId?: string;
    slides?: string[];
  }) {
    return request<{ ok: true; item: OwnerStudioVideoJob }>(
      '/admin/owner-studio/videos',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },
  async adminOwnerStudioDeleteVideo(id: string) {
    return request<{ ok: true }>(
      `/admin/owner-studio/videos/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  async adminOwnerStudioQueuePublication(
    id: string,
    payload: { videoUrl?: string; text?: string; scheduledAt?: string } = {}
  ) {
    return request<{
      ok: true;
      items: Array<{
        id: string;
        channelId: string;
        channelPlatform: string;
        status: string;
        approvalStatus: string;
        approvalSent: boolean;
        approvalError: string | null;
      }>;
      scheduledAt: string;
    }>(`/admin/owner-studio/videos/${encodeURIComponent(id)}/publication`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminSocialVkAutopost() {
    return request<VkAutopostOverview>('/admin/social/vk/autopost');
  },
  async saveAdminSocialVkAutopost(patch: Partial<VkAutopostSettings>) {
    return request<{ ok: true; settings: VkAutopostSettings }>(
      '/admin/social/vk/autopost',
      { method: 'PUT', body: JSON.stringify(patch) }
    );
  },
  async adminSocialVkPublishPeriod(
    kind: 'week' | 'month',
    anchor?: string
  ) {
    return request<{ ok: true; kind: string; queued: boolean; periodKey: string }>(
      '/admin/social/vk/autopost/period',
      {
        method: 'POST',
        body: JSON.stringify({ kind, anchor }),
      }
    );
  },
  async adminSocialVkPublishRun(trackId: string, force = true) {
    return request<{ ok: true; publication: RunPublicationInfo }>(
      `/admin/social/vk/autopost/run/${encodeURIComponent(trackId)}`,
      { method: 'POST', body: JSON.stringify({ force }) }
    );
  },
  async trainingRunPhoto(trackId: string) {
    return requestBlob(`/training/runs/${encodeURIComponent(trackId)}/photo`);
  },
  async uploadTrainingRunPhoto(
    trackId: string,
    dataUrl: string,
    takenAt?: string | null,
    cards?: { post?: string[]; story?: string[] }
  ) {
    return request<{
      ok: true;
      photo: RunPhotoInfo;
      publication: RunPublicationInfo | null;
      publishError?: string | null;
    }>(`/training/runs/${encodeURIComponent(trackId)}/photo`, {
      method: 'POST',
      body: JSON.stringify({ dataUrl, takenAt: takenAt ?? null, cards }),
    });
  },
  async uploadTrainingRunPhotoAuto(dataUrl: string, takenAt?: string | null) {
    return request<{
      ok: true;
      photo: RunPhotoInfo;
      matchedBy: string;
      publication: RunPublicationInfo | null;
    }>('/training/runs/photo/auto', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, takenAt: takenAt ?? null }),
    });
  },
  async adminSocialVkOAuthStart() {
    return request<{ ok: true; url: string; redirectUri: string }>(
      '/admin/social/vk/oauth/start',
      { method: 'POST' }
    );
  },
  async adminSocialVkSaveToken(
    token: string,
    source: 'mini_app' | 'manual' = 'manual'
  ) {
    return request<{ ok: true; stats: SocialDiscoveryStats }>(
      '/admin/social/vk/token',
      { method: 'PUT', body: JSON.stringify({ token, source }) }
    );
  },
  async adminSocialVkClearToken() {
    return request<{ ok: true; stats: SocialDiscoveryStats }>(
      '/admin/social/vk/token',
      { method: 'DELETE' }
    );
  },
  async adminSocialExport(platforms = 'instagram,telegram') {
    return request<{
      ok: true;
      items: Array<{
        id: string;
        platform: string;
        url: string;
        title: string | null;
        city: string | null;
        status: string;
        score: number;
      }>;
      text: string;
    }>(`/admin/social/export?platforms=${encodeURIComponent(platforms)}`);
  },
  async adminSocialFollowApproved(limit = 10) {
    return request<{
      ok: true;
      result: {
        processed: number;
        followed: number;
        errors: Array<{ id: string; title: string | null; error: string }>;
      };
      stats: SocialDiscoveryStats;
    }>('/admin/social/follow-approved', {
      method: 'POST',
      body: JSON.stringify({ limit }),
    });
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return request<{ ok: true }>('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  async identities() {
    return request<{ ok: true; items: Identity[] }>('/account/identities');
  },
  async unlinkIdentity(provider: string) {
    return request<{ ok: true }>(
      `/account/identities/${encodeURIComponent(provider)}`,
      { method: 'DELETE' }
    );
  },
  async adminUsers() {
    return request<{ ok: true; items: AdminUser[] }>('/admin/users');
  },
  async transferOwner(userId: string, password: string) {
    return request<{ ok: true; ownerId: string }>('/admin/transfer-owner', {
      method: 'POST',
      body: JSON.stringify({ userId, password }),
    });
  },
  async adminSetRole(id: string, role: Role) {
    return request<{ ok: true }>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },
  async adminTestingPeriod() {
    return request<AdminTestingPeriod>('/admin/testing-period');
  },
  async adminSetTestingPeriod(endsAt: string | null) {
    return request<AdminTestingPeriod>('/admin/testing-period', {
      method: 'PUT',
      body: JSON.stringify({ endsAt }),
    });
  },
  async adminGrantTestingProAll() {
    return request<{
      ok: true;
      endsAt: string | null;
      granted: number;
      skipped: number;
    }>('/admin/testing-period/grant-all', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async adminGrantUserPro(userId: string, days = 30) {
    return request<{
      ok: true;
      granted: boolean;
      endsAt: string | null;
    }>(`/admin/users/${encodeURIComponent(userId)}/grant-pro`, {
      method: 'POST',
      body: JSON.stringify({ days }),
    });
  },
  async adminActivationCodes() {
    return request<{
      ok: true;
      items: ActivationCodeView[];
      kinds: ActivationCodeKindInfo[];
    }>('/admin/activation-codes');
  },
  async adminCreateActivationCodes(input: {
    kind: string;
    count: number;
    batch?: string | null;
    expiresInDays?: number | null;
  }) {
    return request<{ ok: true; items: ActivationCodeView[] }>(
      '/admin/activation-codes',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  },
  async adminRevokeActivationCode(id: string) {
    return request<{ ok: true }>(
      `/admin/activation-codes/${encodeURIComponent(id)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },
  async adminBillingReceipts(limit = 100) {
    return request<AdminBillingReceipts>(
      `/admin/billing/receipts?limit=${limit}`
    );
  },
  async adminSetBillingReceiptsEnabled(enabled: boolean) {
    return request<{ ok: true; enabled: boolean }>(
      '/admin/billing/receipts/settings',
      {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      }
    );
  },
  async adminBillingReceiptEmailPreview() {
    return request<AdminBillingReceiptEmailPreview>(
      '/admin/billing/receipts/email-preview'
    );
  },
  async adminBillingPayments(query = '', limit = 50) {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    params.set('limit', String(limit));
    return request<{ ok: true; items: AdminBillingPayment[] }>(
      `/admin/billing/payments?${params.toString()}`
    );
  },
  async adminBillingRefunds(limit = 100) {
    return request<{
      ok: true;
      items: AdminBillingRefund[];
      counts: Record<string, number>;
    }>(`/admin/billing/refunds?limit=${limit}`);
  },
  async adminCreateBillingRefund(
    paymentId: string,
    payload: {
      amountRub?: number;
      reason?: string;
      revokeAccess?: boolean;
    }
  ) {
    return request<{ ok: true; refund: AdminBillingRefund }>(
      `/admin/billing/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  async adminSyncBillingRefund(id: string) {
    return request<{ ok: true; refund: AdminBillingRefund }>(
      `/admin/billing/refunds/${encodeURIComponent(id)}/sync`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
  },
  async adminNpdAuth(inn: string, password: string) {
    return request<{ ok: true; configured: boolean; inn: string }>(
      '/admin/billing/npd/auth',
      {
        method: 'POST',
        body: JSON.stringify({ inn, password }),
      }
    );
  },
  async adminProcessBillingReceipts() {
    return request<{
      ok: true;
      processed: number;
      created: number;
      sent: number;
      failed: number;
    }>('/admin/billing/receipts/process', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async adminManualBillingReceipt(
    id: string,
    payload: { receiptUrl: string; receiptUuid?: string }
  ) {
    return request<{ ok: true; item: AdminBillingReceipt }>(
      `/admin/billing/receipts/${encodeURIComponent(id)}/manual`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  async adminCancelBillingReceipt(id: string, comment?: string) {
    return request<{ ok: true; status: string }>(
      `/admin/billing/receipts/${encodeURIComponent(id)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ comment }),
      }
    );
  },
  async adminSettings() {
    return request<AdminSettings>('/admin/settings');
  },
  async adminWeeklySummaryPreview() {
    return request<{
      ok: true;
      subject: string;
      text: string;
      html: string;
      summary: {
        weekLabel: string;
        km: number;
        planKm: number | null;
        completionPct: number | null;
      };
    }>('/admin/weekly-summary/preview');
  },
  async adminSendWeeklySummary() {
    return request<{
      ok: true;
      sent: boolean;
      to: string;
      subject: string;
    }>('/admin/weekly-summary/send', { method: 'POST' });
  },
  async adminAiUsage() {
    return request<{
      ok: true;
      items: AiUsageRow[];
      generatedAt: string;
    }>('/admin/ai-usage');
  },
  async adminSystem() {
    return request<{
      ok: true;
      system: AdminSystem;
      generatedAt: string;
    }>('/admin/system');
  },
  async adminCloud() {
    return request<{
      ok: true;
      configured: boolean;
      periodStart?: string;
      periodEnd?: string;
      total?: number;
      totalWithVat?: number;
      byService?: AdminCloudService[];
      balance?: number | null;
      agreementActive?: boolean | null;
      balanceError?: string | null;
      error?: string;
      generatedAt?: string;
    }>('/admin/cloud');
  },
  async adminGarminAccess() {
    return request<AdminGarminAccess>('/admin/garmin-access');
  },
  async adminSaveGarminAccess(payload: {
    enabled: boolean;
    userIds: string[];
  }) {
    return request<{ ok: true; enabled: boolean; userIds: string[] }>(
      '/admin/garmin-access',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },
  async adminReferrals() {
    return request<AdminReferrals>('/admin/referrals');
  },
  async adminMethodologyVersions() {
    return request<AdminMethodologyVersions>('/admin/methodology-versions');
  },
  async adminAddMethodologyVersion(payload: {
    scope: string;
    version: string;
    title?: string;
    changes: string;
    affects?: string;
  }) {
    return request<{ ok: true; id: number }>('/admin/methodology-versions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminDeleteMethodologyVersion(id: number) {
    return request<{ ok: true; removed: number }>(
      `/admin/methodology-versions/${id}`,
      { method: 'DELETE' }
    );
  },
  async adminProviderAccess(provider: 'garmin' | 'coros' | 'polar' | 'suunto') {
    return request<AdminGarminAccess>(`/admin/${provider}-access`);
  },
  async adminSaveProviderAccess(
    provider: 'garmin' | 'coros' | 'polar' | 'suunto',
    payload: { enabled: boolean; userIds: string[] }
  ) {
    return request<{ ok: true; enabled: boolean; userIds: string[] }>(
      `/admin/${provider}-access`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },
  async adminSaveSettings(payload: {
    activeEnv?: 'production' | 'development';
    brands?: { production?: string; development?: string };
    registrationOpen?: boolean;
    publicAppUrl?: string;
  }) {
    return request<{ ok: true }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};

export interface GlobalPlanRace {
  id: string;
  name: string | null;
  date: string;
  distanceKm: number;
  priority: string;
  targetTimeSec: number | null;
}

export interface GlobalPlanWeek extends PlanWeek {
  races: GlobalPlanRace[];
  isMainRace: boolean;
}

export interface GlobalPlan {
  generatedFor: string;
  mainRace: GlobalPlanRace;
  races: GlobalPlanRace[];
  weeks: GlobalPlanWeek[];
  curve?: Array<{ week: number; date: string; projectedSec: number }>;
  peakKm: number;
  peakLongKm: number;
  projectedSec?: number;
  projectedLabel?: string;
  projectedOptimisticSec?: number;
  projectedOptimisticLabel?: string;
  improvementPct?: number;
  optimisticImprovementSec?: number;
  optimisticImprovementPct?: number;
  projectionCeilingPct?: number;
  projectionCtlStart?: number;
  projectionCtlPeak?: number;
  projectionAssumption?: string;
  projectionVersion?: string;
  assumptions: string[];
  warnings: string[];
  plannedSkips?: string[];
}

export interface TelegramBusinessConnection {
  id: string;
  isEnabled: boolean;
  rights: Record<string, boolean>;
  updatedAt: string;
}

export interface TelegramBusinessStatus {
  ok: true;
  connections: TelegramBusinessConnection[];
  totalMessages: number;
  retentionDays: number;
}

export interface TelegramBusinessChat {
  chatId: string;
  title: string | null;
  username: string | null;
  lastText: string | null;
  lastMediaType: string | null;
  lastSentAt: string;
  lastDirection: 'in' | 'out';
  messageCount: number;
}

export interface TelegramBusinessMessage {
  id: string;
  chatId: string;
  direction: 'in' | 'out';
  fromId: string | null;
  fromName: string | null;
  fromUsername: string | null;
  text: string | null;
  mediaType: string | null;
  replyToMessageId: string | null;
  edited: boolean;
  sentAt: string;
  editedAt: string | null;
}
