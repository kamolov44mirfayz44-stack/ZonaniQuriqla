export type Language = 'uz' | 'ru' | 'en';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'user' | 'moderator' | 'authority' | 'admin';

export type AlertCategory =
  | 'earthquake'
  | 'fire'
  | 'flood'
  | 'severe_weather'
  | 'road_closure'
  | 'other';

export type RiskLevel = 'high' | 'warning' | 'safe' | 'unknown';
export type VerificationStatus = 'verified' | 'demo' | 'unverified';
export type ReportStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

export type SafeLocationType =
  | 'shelter'
  | 'hospital'
  | 'fire_station'
  | 'police_station'
  | 'assistance_point';

export type GuideCategory =
  | 'earthquake'
  | 'fire'
  | 'flood'
  | 'severe_weather'
  | 'road_emergency'
  | 'first_aid'
  | 'preparedness';

export type PageRoute =
  | 'home'
  | 'map'
  | 'alerts'
  | 'locations'
  | 'guides'
  | 'contacts'
  | 'report'
  | 'dashboard'
  | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  region: string;
  district?: string;
  mahalla?: string;
  photoUrl?: string;
  language: Language;
  role: UserRole;
  suspended: boolean;
  email?: string;
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnboardingProfile {
  displayName: string;
  photoDataOrUrl: string;
  phone?: string;
  region: string;
  district: string;
  mahalla: string;
  completedAt: string;
}

export interface EmergencyAlert {
  id: string;
  title: string;
  category: AlertCategory;
  region: string;
  locationName: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  description: string;
  sourceOrg: string;
  sourceUrl?: string;
  verificationStatus: VerificationStatus;
  riskLevel: RiskLevel;
  recommendedActions: string[];
  published: boolean;
  isDemo: boolean;
  expiresAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HazardReport {
  id: string;
  reporterUid: string;
  category: AlertCategory;
  description: string;
  region: string;
  locationName: string;
  lat: number;
  lng: number;
  photoUrl?: string;
  incidentDate: string;
  contactInfo?: string;
  status: ReportStatus;
  moderationNotes?: string;
  duplicateOfId?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SafeLocation {
  id: string;
  name: string;
  type: SafeLocationType;
  region: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  services: string[];
  verificationStatus: VerificationStatus;
  sourceOrg?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Waypoint {
  lat: number;
  lng: number;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  region: string;
  authorityName: string;
  description?: string;
  waypoints: Waypoint[];
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmergencyContact {
  id: string;
  countryCode: string;
  countryName: string;
  number: string;
  labelUz: string;
  labelRu: string;
  labelEn: string;
  descriptionUz?: string;
  descriptionRu?: string;
  descriptionEn?: string;
  priority: number;
  updatedAt: string;
}

export interface SafetyGuide {
  id: string;
  category: GuideCategory;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  summaryUz: string;
  summaryRu: string;
  summaryEn: string;
  stepsUz: string[];
  stepsRu: string[];
  stepsEn: string[];
  imageKey?: string;
  sourceOrg?: string;
  updatedAt: string;
}

export interface SavedLocation {
  id: string;
  userId: string;
  label: string;
  region: string;
  lat: number;
  lng: number;
  locationRefId?: string;
  createdAt: string;
}

export interface NotificationPreference {
  uid: string;
  browserEnabled: boolean;
  highRiskOnly: boolean;
  regions: string[];
  categories: AlertCategory[];
  updatedAt: string;
}

export interface AdminActivityLog {
  id: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}

export interface PlatformMeta {
  announcementUz?: string;
  announcementRu?: string;
  announcementEn?: string;
  dataMode: 'demo' | 'live';
  updatedAt: string;
}

export interface RegionInfo {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  lat: number;
  lng: number;
  zoom: number;
}
