import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  db,
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from './firebase';
import type {
  AdminActivityLog,
  EmergencyAlert,
  EmergencyContact,
  EvacuationRoute,
  HazardReport,
  Language,
  NotificationPreference,
  PlatformMeta,
  ReportStatus,
  SafeLocation,
  SafetyGuide,
  SavedLocation,
  UserProfile,
  UserRole,
} from '../types';
import {
  DEFAULT_CONTACTS,
  DEFAULT_GUIDES,
  DEMO_ALERTS,
  DEMO_LOCATIONS,
  DEMO_ROUTES,
} from '../data/seedData';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export async function ensureUserProfile(uid: string, email: string | null, displayName: string | null): Promise<UserProfile> {
  const path = `profiles/${uid}`;
  try {
    const ref = doc(db, 'profiles', uid);
    const snap = await getDoc(ref);
    const isBootAdmin = (email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let role: UserRole = isBootAdmin ? 'admin' : 'user';
    try {
      const grantSnap = await getDoc(doc(db, 'role_grants', uid));
      if (grantSnap.exists()) {
        const gRole = grantSnap.data().role;
        if (gRole === 'admin' || gRole === 'moderator' || gRole === 'authority') {
          role = gRole;
        }
      }
    } catch {
      // Ignore if role_grants doc does not exist
    }

    if (!snap.exists()) {
      const safeName = (displayName || email?.split('@')[0] || 'SafeZone User').slice(0, 100);
      await setDoc(ref, {
        uid,
        displayName: safeName,
        region: 'tashkent',
        language: 'uz',
        role: 'user', // Rules enforce 'user' on self-create; elevated privileges checked via role_grants / bootstrap email
        suspended: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'profiles', uid, 'private', 'info'), {
        uid,
        email: (email || '').slice(0, 200),
        phone: '',
        updatedAt: serverTimestamp(),
      });

      return {
        uid,
        displayName: safeName,
        region: 'tashkent',
        language: 'uz',
        role,
        suspended: false,
        email: email || '',
        phone: '',
      };
    }

    const data = snap.data();
    let privatePhone = '';
    let privateEmail = email || '';
    try {
      const privSnap = await getDoc(doc(db, 'profiles', uid, 'private', 'info'));
      if (privSnap.exists()) {
        privatePhone = String(privSnap.data().phone || '');
        privateEmail = String(privSnap.data().email || email || '');
      }
    } catch {
      // Private info optional
    }

    return {
      uid,
      displayName: String(data.displayName || 'SafeZone User'),
      region: String(data.region || 'tashkent'),
      district: data.district ? String(data.district) : undefined,
      mahalla: data.mahalla ? String(data.mahalla) : undefined,
      photoUrl: data.photoUrl ? sanitizeUrl(String(data.photoUrl)) : undefined,
      language: (data.language as Language) || 'uz',
      role: isBootAdmin ? 'admin' : role !== 'user' ? role : (data.role as UserRole) || 'user',
      suspended: Boolean(data.suspended),
      email: privateEmail,
      phone: privatePhone,
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName: string;
    region: string;
    district?: string;
    mahalla?: string;
    photoUrl?: string;
    language: Language;
    phone?: string;
  },
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    const cleanPhoto = sanitizeUrl(updates.photoUrl);
    await updateDoc(doc(db, 'profiles', uid), {
      displayName: updates.displayName.trim().slice(0, 100),
      region: updates.region.slice(0, 64),
      ...(updates.district !== undefined ? { district: updates.district.trim().slice(0, 100) } : {}),
      ...(updates.mahalla !== undefined ? { mahalla: updates.mahalla.trim().slice(0, 120) } : {}),
      ...(cleanPhoto ? { photoUrl: cleanPhoto.slice(0, 500) } : {}),
      language: updates.language,
      updatedAt: serverTimestamp(),
    });
    if (updates.phone !== undefined) {
      await setDoc(
        doc(db, 'profiles', uid, 'private', 'info'),
        {
          uid,
          email: (auth.currentUser?.email || '').slice(0, 200),
          phone: updates.phone.trim().slice(0, 40),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicData(includeUnpublished = false) {
  const alertsPath = 'alerts';
  try {
    const alertsQuery = includeUnpublished
      ? query(collection(db, alertsPath), orderBy('updatedAt', 'desc'), limit(50))
      : query(collection(db, alertsPath), where('published', '==', true), limit(50));

    const [alertsSnap, locsSnap, routesSnap, contactsSnap, guidesSnap, metaSnap] =
      await Promise.all([
        getDocs(alertsQuery),
        getDocs(query(collection(db, 'safe_locations'), limit(50))),
        getDocs(query(collection(db, 'evacuation_routes'), limit(30))),
        getDocs(query(collection(db, 'emergency_contacts'), limit(30))),
        getDocs(query(collection(db, 'safety_guides'), limit(20))),
        getDoc(doc(db, 'meta', 'status')),
      ]);

    const alerts: EmergencyAlert[] = alertsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        category: data.category,
        region: String(data.region || 'tashkent'),
        locationName: String(data.locationName || ''),
        lat: Number(data.lat || 41.2995),
        lng: Number(data.lng || 69.2401),
        radiusMeters: Number(data.radiusMeters || 1500),
        description: String(data.description || ''),
        sourceOrg: String(data.sourceOrg || ''),
        sourceUrl: sanitizeUrl(data.sourceUrl),
        verificationStatus: data.verificationStatus || 'unverified',
        riskLevel: data.riskLevel || 'unknown',
        recommendedActions: Array.isArray(data.recommendedActions) ? data.recommendedActions : [],
        published: Boolean(data.published),
        isDemo: Boolean(data.isDemo),
        expiresAt: data.expiresAt ? String(data.expiresAt) : undefined,
        createdBy: String(data.createdBy || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const locations: SafeLocation[] = locsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        type: data.type,
        region: String(data.region || 'tashkent'),
        address: String(data.address || ''),
        lat: Number(data.lat || 41.2995),
        lng: Number(data.lng || 69.2401),
        phone: data.phone ? String(data.phone) : undefined,
        services: Array.isArray(data.services) ? data.services : [],
        verificationStatus: data.verificationStatus || 'unverified',
        sourceOrg: data.sourceOrg ? String(data.sourceOrg) : undefined,
        isDemo: Boolean(data.isDemo),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const routes: EvacuationRoute[] = routesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        region: String(data.region || 'tashkent'),
        authorityName: String(data.authorityName || ''),
        description: data.description ? String(data.description) : undefined,
        waypoints: Array.isArray(data.waypoints) ? data.waypoints : [],
        verificationStatus: data.verificationStatus || 'unverified',
        isDemo: Boolean(data.isDemo),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const contacts: EmergencyContact[] = contactsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          countryCode: String(data.countryCode || 'UZ'),
          countryName: String(data.countryName || 'Uzbekistan'),
          number: String(data.number || ''),
          labelUz: String(data.labelUz || ''),
          labelRu: String(data.labelRu || ''),
          labelEn: String(data.labelEn || ''),
          descriptionUz: data.descriptionUz ? String(data.descriptionUz) : undefined,
          descriptionRu: data.descriptionRu ? String(data.descriptionRu) : undefined,
          descriptionEn: data.descriptionEn ? String(data.descriptionEn) : undefined,
          priority: Number(data.priority || 10),
          updatedAt: toIso(data.updatedAt),
        };
      })
      .sort((a, b) => a.priority - b.priority);

    const guides: SafetyGuide[] = guidesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        category: data.category,
        titleUz: String(data.titleUz || ''),
        titleRu: String(data.titleRu || ''),
        titleEn: String(data.titleEn || ''),
        summaryUz: String(data.summaryUz || ''),
        summaryRu: String(data.summaryRu || ''),
        summaryEn: String(data.summaryEn || ''),
        stepsUz: Array.isArray(data.stepsUz) ? data.stepsUz : [],
        stepsRu: Array.isArray(data.stepsRu) ? data.stepsRu : [],
        stepsEn: Array.isArray(data.stepsEn) ? data.stepsEn : [],
        imageKey: data.imageKey ? String(data.imageKey) : undefined,
        sourceOrg: data.sourceOrg ? String(data.sourceOrg) : undefined,
        updatedAt: toIso(data.updatedAt),
      };
    });

    const meta: PlatformMeta | null = metaSnap.exists()
      ? {
          announcementUz: metaSnap.data().announcementUz,
          announcementRu: metaSnap.data().announcementRu,
          announcementEn: metaSnap.data().announcementEn,
          dataMode: metaSnap.data().dataMode || 'demo',
          updatedAt: toIso(metaSnap.data().updatedAt),
        }
      : null;

    return { alerts, locations, routes, contacts, guides, meta };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, alertsPath);
  }
}

export async function fetchMyReports(uid: string): Promise<HazardReport[]> {
  const path = 'hazard_reports';
  try {
    const q = query(collection(db, path), where('reporterUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReport(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllReportsForStaff(): Promise<HazardReport[]> {
  const path = 'hazard_reports';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReport(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapReport(id: string, data: Record<string, unknown>): HazardReport {
  return {
    id,
    reporterUid: String(data.reporterUid || ''),
    category: data.category as HazardReport['category'],
    description: String(data.description || ''),
    region: String(data.region || 'tashkent'),
    locationName: String(data.locationName || ''),
    lat: Number(data.lat || 41.2995),
    lng: Number(data.lng || 69.2401),
    photoUrl: sanitizeUrl(data.photoUrl as string | undefined),
    incidentDate: String(data.incidentDate || ''),
    contactInfo: data.contactInfo ? String(data.contactInfo) : undefined,
    status: (data.status as ReportStatus) || 'pending',
    moderationNotes: data.moderationNotes ? String(data.moderationNotes) : undefined,
    duplicateOfId: data.duplicateOfId ? String(data.duplicateOfId) : undefined,
    isDemo: Boolean(data.isDemo),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function submitHazardReport(input: {
  category: HazardReport['category'];
  description: string;
  region: string;
  locationName: string;
  lat: number;
  lng: number;
  photoUrl?: string;
  incidentDate: string;
  contactInfo?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');
  const path = 'hazard_reports';
  try {
    const cleanPhoto = sanitizeUrl(input.photoUrl);
    const docRef = await addDoc(collection(db, path), {
      reporterUid: uid,
      category: input.category,
      description: input.description.trim().slice(0, 1500),
      region: input.region.slice(0, 64),
      locationName: input.locationName.trim().slice(0, 160),
      lat: Number(input.lat),
      lng: Number(input.lng),
      ...(cleanPhoto ? { photoUrl: cleanPhoto.slice(0, 500) } : {}),
      incidentDate: input.incidentDate.slice(0, 40),
      ...(input.contactInfo?.trim() ? { contactInfo: input.contactInfo.trim().slice(0, 120) } : {}),
      status: 'pending',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moderateReport(
  reportId: string,
  status: ReportStatus,
  moderationNotes: string,
  duplicateOfId?: string,
): Promise<void> {
  const path = `hazard_reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'hazard_reports', reportId), {
      status,
      moderationNotes: moderationNotes.trim().slice(0, 800),
      ...(duplicateOfId ? { duplicateOfId: duplicateOfId.slice(0, 128) } : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('MODERATE_REPORT', 'hazard_report', reportId, `Set status to ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSavedLocations(uid: string): Promise<SavedLocation[]> {
  const path = 'saved_locations';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      userId: String(d.data().userId || uid),
      label: String(d.data().label || ''),
      region: String(d.data().region || 'tashkent'),
      lat: Number(d.data().lat || 0),
      lng: Number(d.data().lng || 0),
      locationRefId: d.data().locationRefId ? String(d.data().locationRefId) : undefined,
      createdAt: toIso(d.data().createdAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSavedLocation(input: {
  label: string;
  region: string;
  lat: number;
  lng: number;
  locationRefId?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');
  const path = 'saved_locations';
  try {
    const docRef = await addDoc(collection(db, path), {
      userId: uid,
      label: input.label.trim().slice(0, 120),
      region: input.region.slice(0, 64),
      lat: Number(input.lat),
      lng: Number(input.lng),
      ...(input.locationRefId ? { locationRefId: input.locationRefId.slice(0, 128) } : {}),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedLocation(id: string): Promise<void> {
  const path = `saved_locations/${id}`;
  try {
    await deleteDoc(doc(db, 'saved_locations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchNotificationPrefs(uid: string): Promise<NotificationPreference | null> {
  const path = `notification_preferences/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'notification_preferences', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid,
      browserEnabled: Boolean(d.browserEnabled),
      highRiskOnly: Boolean(d.highRiskOnly),
      regions: Array.isArray(d.regions) ? d.regions : [],
      categories: Array.isArray(d.categories) ? d.categories : [],
      updatedAt: toIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveNotificationPrefs(prefs: Omit<NotificationPreference, 'updatedAt'>): Promise<void> {
  const path = `notification_preferences/${prefs.uid}`;
  try {
    await setDoc(doc(db, 'notification_preferences', prefs.uid), {
      uid: prefs.uid,
      browserEnabled: prefs.browserEnabled,
      highRiskOnly: prefs.highRiskOnly,
      regions: prefs.regions.slice(0, 20),
      categories: prefs.categories.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAlert(alert: Omit<EmergencyAlert, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>, existingId?: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');
  const cleanUrl = sanitizeUrl(alert.sourceUrl);
  const path = existingId ? `alerts/${existingId}` : 'alerts';
  try {
    if (existingId) {
      await updateDoc(doc(db, 'alerts', existingId), {
        title: alert.title.trim().slice(0, 160),
        category: alert.category,
        region: alert.region.slice(0, 64),
        locationName: alert.locationName.trim().slice(0, 160),
        lat: Number(alert.lat),
        lng: Number(alert.lng),
        radiusMeters: Number(alert.radiusMeters),
        description: alert.description.trim().slice(0, 2000),
        sourceOrg: alert.sourceOrg.trim().slice(0, 160),
        sourceUrl: cleanUrl.slice(0, 400),
        verificationStatus: alert.verificationStatus,
        riskLevel: alert.riskLevel,
        recommendedActions: alert.recommendedActions.slice(0, 10),
        published: alert.published,
        isDemo: alert.isDemo,
        ...(alert.expiresAt ? { expiresAt: alert.expiresAt.slice(0, 40) } : {}),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_ALERT', 'alert', existingId, `Updated alert: ${alert.title.slice(0, 80)}`);
    } else {
      const ref = await addDoc(collection(db, 'alerts'), {
        title: alert.title.trim().slice(0, 160),
        category: alert.category,
        region: alert.region.slice(0, 64),
        locationName: alert.locationName.trim().slice(0, 160),
        lat: Number(alert.lat),
        lng: Number(alert.lng),
        radiusMeters: Number(alert.radiusMeters),
        description: alert.description.trim().slice(0, 2000),
        sourceOrg: alert.sourceOrg.trim().slice(0, 160),
        sourceUrl: cleanUrl.slice(0, 400),
        verificationStatus: alert.verificationStatus,
        riskLevel: alert.riskLevel,
        recommendedActions: alert.recommendedActions.slice(0, 10),
        published: alert.published,
        isDemo: alert.isDemo,
        ...(alert.expiresAt ? { expiresAt: alert.expiresAt.slice(0, 40) } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('CREATE_ALERT', 'alert', ref.id, `Created alert: ${alert.title.slice(0, 80)}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAlertById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'alerts', id));
    await logAdminAction('DELETE_ALERT', 'alert', id, `Deleted alert ${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `alerts/${id}`);
  }
}

export async function saveSafeLocation(loc: Omit<SafeLocation, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string): Promise<void> {
  const path = existingId ? `safe_locations/${existingId}` : 'safe_locations';
  try {
    if (existingId) {
      await updateDoc(doc(db, 'safe_locations', existingId), {
        name: loc.name.trim().slice(0, 160),
        type: loc.type,
        region: loc.region.slice(0, 64),
        address: loc.address.trim().slice(0, 240),
        lat: Number(loc.lat),
        lng: Number(loc.lng),
        phone: (loc.phone || '').slice(0, 40),
        services: loc.services.slice(0, 10),
        verificationStatus: loc.verificationStatus,
        sourceOrg: (loc.sourceOrg || '').slice(0, 160),
        isDemo: loc.isDemo,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_LOCATION', 'safe_location', existingId, `Updated location: ${loc.name.slice(0, 80)}`);
    } else {
      const ref = await addDoc(collection(db, 'safe_locations'), {
        name: loc.name.trim().slice(0, 160),
        type: loc.type,
        region: loc.region.slice(0, 64),
        address: loc.address.trim().slice(0, 240),
        lat: Number(loc.lat),
        lng: Number(loc.lng),
        phone: (loc.phone || '').slice(0, 40),
        services: loc.services.slice(0, 10),
        verificationStatus: loc.verificationStatus,
        sourceOrg: (loc.sourceOrg || '').slice(0, 160),
        isDemo: loc.isDemo,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('CREATE_LOCATION', 'safe_location', ref.id, `Added location: ${loc.name.slice(0, 80)}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSafeLocationById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'safe_locations', id));
    await logAdminAction('DELETE_LOCATION', 'safe_location', id, `Deleted location ${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `safe_locations/${id}`);
  }
}

export async function saveEvacuationRoute(route: Omit<EvacuationRoute, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'evacuation_routes'), {
      name: route.name.trim().slice(0, 160),
      region: route.region.slice(0, 64),
      authorityName: route.authorityName.trim().slice(0, 160),
      description: (route.description || '').slice(0, 800),
      waypoints: route.waypoints.slice(0, 30),
      verificationStatus: route.verificationStatus,
      isDemo: route.isDemo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('CREATE_ROUTE', 'evacuation_route', ref.id, `Added route: ${route.name.slice(0, 80)}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'evacuation_routes');
  }
}

export async function deleteRouteById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'evacuation_routes', id));
    await logAdminAction('DELETE_ROUTE', 'evacuation_route', id, `Deleted route ${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `evacuation_routes/${id}`);
  }
}

export async function fetchAllProfilesForStaff(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profiles'), limit(50)));
    return snap.docs.map((d) => ({
      uid: d.id,
      displayName: String(d.data().displayName || ''),
      region: String(d.data().region || 'tashkent'),
      language: (d.data().language as Language) || 'uz',
      role: (d.data().role as UserRole) || 'user',
      suspended: Boolean(d.data().suspended),
      createdAt: toIso(d.data().createdAt),
      updatedAt: toIso(d.data().updatedAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function updateUserRoleOrSuspension(
  targetUid: string,
  role: UserRole,
  suspended: boolean,
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required');
  try {
    await updateDoc(doc(db, 'profiles', targetUid), {
      role,
      suspended,
      updatedAt: serverTimestamp(),
    });
    if (role === 'admin' || role === 'moderator' || role === 'authority') {
      await setDoc(doc(db, 'role_grants', targetUid), {
        uid: targetUid,
        role,
        grantedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'role_grants', targetUid)).catch(() => {});
    }
    await logAdminAction('UPDATE_USER_ROLE', 'profile', targetUid, `Role=${role}, suspended=${suspended}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${targetUid}`);
  }
}

export async function saveEmergencyContact(contact: Omit<EmergencyContact, 'updatedAt'>): Promise<void> {
  const id = isValidFirestoreId(contact.id) ? contact.id : `contact-${Date.now()}`;
  try {
    await setDoc(doc(db, 'emergency_contacts', id), {
      countryCode: contact.countryCode.slice(0, 8),
      countryName: contact.countryName.slice(0, 80),
      number: contact.number.slice(0, 20),
      labelUz: contact.labelUz.slice(0, 100),
      labelRu: contact.labelRu.slice(0, 100),
      labelEn: contact.labelEn.slice(0, 100),
      descriptionUz: (contact.descriptionUz || '').slice(0, 280),
      descriptionRu: (contact.descriptionRu || '').slice(0, 280),
      descriptionEn: (contact.descriptionEn || '').slice(0, 280),
      priority: Number(contact.priority || 10),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('SAVE_CONTACT', 'emergency_contact', id, `Saved emergency number ${contact.number} (${contact.countryCode})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `emergency_contacts/${id}`);
  }
}

export async function deleteContactById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'emergency_contacts', id));
    await logAdminAction('DELETE_CONTACT', 'emergency_contact', id, `Deleted contact ${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `emergency_contacts/${id}`);
  }
}

export async function savePlatformMeta(meta: Omit<PlatformMeta, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'meta', 'status'), {
      announcementUz: (meta.announcementUz || '').slice(0, 300),
      announcementRu: (meta.announcementRu || '').slice(0, 300),
      announcementEn: (meta.announcementEn || '').slice(0, 300),
      dataMode: meta.dataMode,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_META', 'meta', 'status', `Updated site announcement (${meta.dataMode})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/status');
  }
}

export async function fetchAdminLogs(): Promise<AdminActivityLog[]> {
  try {
    const q = query(collection(db, 'admin_activity_logs'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      actorUid: String(d.data().actorUid || ''),
      action: String(d.data().action || ''),
      targetType: String(d.data().targetType || ''),
      targetId: d.data().targetId ? String(d.data().targetId) : undefined,
      summary: String(d.data().summary || ''),
      createdAt: toIso(d.data().createdAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_activity_logs');
  }
}

export async function logAdminAction(
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) return;
  try {
    await addDoc(collection(db, 'admin_activity_logs'), {
      actorUid,
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 60),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not append admin audit log:', error);
  }
}

/** Explicit admin-triggered DEMO seed (runs in compact batches <= 10 docs each per quota guidance). */
export async function seedDemoDatasetToFirestore(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');
  try {
    const b1 = writeBatch(db);
    DEMO_ALERTS.forEach((a) => {
      b1.set(doc(db, 'alerts', a.id), {
        title: a.title,
        category: a.category,
        region: a.region,
        locationName: a.locationName,
        lat: a.lat,
        lng: a.lng,
        radiusMeters: a.radiusMeters,
        description: a.description,
        sourceOrg: a.sourceOrg,
        sourceUrl: '',
        verificationStatus: a.verificationStatus,
        riskLevel: a.riskLevel,
        recommendedActions: a.recommendedActions,
        published: true,
        isDemo: true,
        expiresAt: a.expiresAt || '',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_LOCATIONS.forEach((l) => {
      b1.set(doc(db, 'safe_locations', l.id), {
        name: l.name,
        type: l.type,
        region: l.region,
        address: l.address,
        lat: l.lat,
        lng: l.lng,
        phone: l.phone || '',
        services: l.services,
        verificationStatus: l.verificationStatus,
        sourceOrg: l.sourceOrg || '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await b1.commit();

    const b2 = writeBatch(db);
    DEMO_ROUTES.forEach((r) => {
      b2.set(doc(db, 'evacuation_routes', r.id), {
        name: r.name,
        region: r.region,
        authorityName: r.authorityName,
        description: r.description || '',
        waypoints: r.waypoints,
        verificationStatus: r.verificationStatus,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEFAULT_CONTACTS.slice(0, 7).forEach((c) => {
      b2.set(doc(db, 'emergency_contacts', c.id), {
        countryCode: c.countryCode,
        countryName: c.countryName,
        number: c.number,
        labelUz: c.labelUz,
        labelRu: c.labelRu,
        labelEn: c.labelEn,
        descriptionUz: c.descriptionUz || '',
        descriptionRu: c.descriptionRu || '',
        descriptionEn: c.descriptionEn || '',
        priority: c.priority,
        updatedAt: serverTimestamp(),
      });
    });
    await b2.commit();

    const b3 = writeBatch(db);
    DEFAULT_GUIDES.forEach((g) => {
      b3.set(doc(db, 'safety_guides', g.id), {
        category: g.category,
        titleUz: g.titleUz,
        titleRu: g.titleRu,
        titleEn: g.titleEn,
        summaryUz: g.summaryUz,
        summaryRu: g.summaryRu,
        summaryEn: g.summaryEn,
        stepsUz: g.stepsUz,
        stepsRu: g.stepsRu,
        stepsEn: g.stepsEn,
        ...(g.imageKey ? { imageKey: g.imageKey } : {}),
        sourceOrg: g.sourceOrg || '',
        updatedAt: serverTimestamp(),
      });
    });
    b3.set(doc(db, 'meta', 'status'), {
      announcementUz: '',
      announcementRu: '',
      announcementEn: '',
      dataMode: 'demo',
      updatedAt: serverTimestamp(),
    });
    await b3.commit();

    await logAdminAction('SEED_DEMO_DATA', 'platform', 'demo', 'Loaded DEMO alerts, locations, routes, contacts, and guides');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed');
  }
}
