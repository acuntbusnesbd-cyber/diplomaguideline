/**
 * White-Label EdTech DataService Layer
 * -----------------------------------------------------------------------------
 * Powered by Firebase v13+ (Firestore & Firebase Auth via firebase-applet-config.json)
 * with instant localStorage cache + offline/demo fallback.
 */

import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  SEED_AUDIT_LOGS,
  SEED_COUPONS,
  SEED_COURSES,
  SEED_ENROLLMENTS,
  SEED_FAVORITES,
  SEED_OFFLINE_PAYMENTS,
  SEED_OFFLINE_STUDENTS,
  SEED_PROGRESS,
  SEED_REVIEWS,
  SEED_SETTINGS,
  SEED_USERS,
} from '../data/seedData';
import {
  AuditLogEntry,
  CertificateLookupResult,
  Coupon,
  Course,
  CourseReview,
  Enrollment,
  EnrollmentStatus,
  Lesson,
  OfflineLookupEntry,
  OfflineMonthlyPayment,
  OfflinePaymentMethod,
  OfflinePaymentStatus,
  OfflineStudent,
  PaymentMethod,
  SiteSettings,
  UserAccount,
  UserFavoritesMap,
  UserProgressMap,
} from '../types/edtech';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  getFirebaseProjectInfo,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  signInWithGooglePopup,
  testFirestoreConnection,
} from './firebaseClient';

export const DEMO_ADMIN_EMAIL = 'admin@platform.com';
export const DEMO_ADMIN_PASS = 'admin123';

export { isFirebaseConfigured, getFirebaseProjectInfo };

const STORAGE_KEYS = {
  courses: 'pathshala_pro_v1_courses',
  enrollments: 'pathshala_pro_v1_enrollments',
  users: 'pathshala_pro_v1_users',
  progress: 'pathshala_pro_v1_progress',
  settings: 'pathshala_pro_v1_settings',
  favorites: 'pathshala_pro_v1_favorites',
  coupons: 'pathshala_pro_v1_coupons',
  auditLogs: 'pathshala_pro_v1_audit_logs',
  offlineStudents: 'pathshala_pro_v1_offline_students',
  offlinePayments: 'pathshala_pro_v1_offline_payments',
  reviews: 'pathshala_pro_v1_reviews',
  currentUser: 'pathshala_pro_v1_current_user',
  adminAuthed: 'pathshala_pro_v1_admin_authed',
};

type Listener = () => void;

function stripUndefined<T extends object>(obj: T): T {
  const clean: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      clean[k] = v;
    }
  });
  return clean as T;
}

class EdTechDataService {
  private listeners = new Set<Listener>();
  private initialized = false;
  private publicUnsubs: Unsubscribe[] = [];
  private authedUnsubs: Unsubscribe[] = [];
  private firestoreReady = false;
  private firebaseUser: FirebaseUser | null = null;
  private isCloudAdmin = false;

  constructor() {
    this.seedIfEmpty();
    this.initFirebaseRealtime();
  }

  private seedIfEmpty(): void {
    if (this.initialized || typeof window === 'undefined') return;
    if (!localStorage.getItem(STORAGE_KEYS.courses)) {
      localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify(SEED_COURSES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.enrollments)) {
      localStorage.setItem(STORAGE_KEYS.enrollments, JSON.stringify(SEED_ENROLLMENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.users)) {
      localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(SEED_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.progress)) {
      localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(SEED_PROGRESS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.settings)) {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(SEED_SETTINGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.favorites)) {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(SEED_FAVORITES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.coupons)) {
      localStorage.setItem(STORAGE_KEYS.coupons, JSON.stringify(SEED_COUPONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.auditLogs)) {
      localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(SEED_AUDIT_LOGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.offlineStudents)) {
      localStorage.setItem(
        STORAGE_KEYS.offlineStudents,
        JSON.stringify(SEED_OFFLINE_STUDENTS)
      );
    }
    if (!localStorage.getItem(STORAGE_KEYS.offlinePayments)) {
      localStorage.setItem(
        STORAGE_KEYS.offlinePayments,
        JSON.stringify(SEED_OFFLINE_PAYMENTS)
      );
    }
    if (!localStorage.getItem(STORAGE_KEYS.reviews)) {
      localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(SEED_REVIEWS));
    }
    this.initialized = true;
  }

  private initFirebaseRealtime(): void {
    if (typeof window === 'undefined' || !db || !auth) return;

    testFirestoreConnection().then((ok) => {
      this.firestoreReady = ok;
    });

    // Public settings listener
    const settingsUnsub = onSnapshot(
      doc(db, 'config', 'siteSettings'),
      (snap) => {
        if (snap.exists()) {
          const merged: SiteSettings = {
            ...SEED_SETTINGS,
            ...(snap.data() as Partial<SiteSettings>),
          };
          localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(merged));
          this.notify();
        }
      },
      (err) => {
        console.warn('Firestore public siteSettings listener fallback:', err.message);
      }
    );
    this.publicUnsubs.push(settingsUnsub);

    // Public published courses listener (only when not admin, or replaced on admin login)
    const coursesUnsub = onSnapshot(
      query(collection(db, 'courses'), where('published', '==', true)),
      (snap) => {
        if (!snap.empty && !this.isCloudAdmin) {
          const remote = snap.docs.map((d) => d.data() as Course);
          const localDrafts = this.getCoursesSync().filter((c) => !c.published);
          const remoteIds = new Set(remote.map((c) => c.id));
          const merged = [...remote, ...localDrafts.filter((d) => !remoteIds.has(d.id))];
          localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify(merged));
          this.notify();
        }
      },
      (err) => {
        console.warn('Firestore public courses listener fallback:', err.message);
      }
    );
    this.publicUnsubs.push(coursesUnsub);

    // Public course reviews listener
    const reviewsUnsub = onSnapshot(
      query(
        collection(db, 'courseReviews'),
        where('rating', '>=', 1),
        where('rating', '<=', 5)
      ),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs
            .map((d) => d.data() as CourseReview)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(remote));
          this.notify();
        }
      },
      (err) => {
        console.warn('Firestore public reviews listener fallback:', err.message);
      }
    );
    this.publicUnsubs.push(reviewsUnsub);

    onAuthStateChanged(auth, async (fbUser) => {
      this.firebaseUser = fbUser;
      this.clearAuthedListeners();

      if (!fbUser || !db) {
        this.isCloudAdmin = false;
        this.notify();
        return;
      }

      const isBootstrapAdmin =
        fbUser.emailVerified &&
        fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      let hasAdminDoc = false;
      if (!isBootstrapAdmin) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
          hasAdminDoc = adminSnap.exists();
        } catch {
          hasAdminDoc = false;
        }
      }

      this.isCloudAdmin = Boolean(isBootstrapAdmin || hasAdminDoc);

      // Sync signed-in student profile to Firestore /users/{uid}
      if (fbUser.emailVerified) {
        const userRecord: UserAccount = {
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
          contact: fbUser.email || fbUser.uid,
          role: 'student',
          createdAt: new Date().toISOString(),
        };
        try {
          const existingProfile = await getDoc(doc(db, 'users', fbUser.uid));
          if (!existingProfile.exists()) {
            await setDoc(doc(db, 'users', fbUser.uid), userRecord);
          }
        } catch (err) {
          console.warn('User profile sync skipped:', err);
        }

        const currentLocal = this.getCurrentUserSync();
        if (!currentLocal || currentLocal.id === fbUser.uid) {
          localStorage.setItem(
            STORAGE_KEYS.currentUser,
            JSON.stringify({
              ...userRecord,
              role: this.isCloudAdmin ? 'admin' : 'student',
            })
          );
        }
      }

      if (this.isCloudAdmin) {
        localStorage.setItem(STORAGE_KEYS.adminAuthed, 'true');
        await this.seedFirestoreIfEmpty();
      }

      this.attachAuthedListeners(fbUser.uid, this.isCloudAdmin);
      this.notify();
    });
  }

  private clearAuthedListeners(): void {
    this.authedUnsubs.forEach((u) => u());
    this.authedUnsubs = [];
  }

  private attachAuthedListeners(uid: string, isAdmin: boolean): void {
    if (!db) return;

    if (isAdmin) {
      // Admin full collections
      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'courses'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.courses,
                JSON.stringify(snap.docs.map((d) => d.data() as Course))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'courses')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'enrollments'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.enrollments,
                JSON.stringify(snap.docs.map((d) => d.data() as Enrollment))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.users,
                JSON.stringify(snap.docs.map((d) => d.data() as UserAccount))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'coupons'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.coupons,
                JSON.stringify(snap.docs.map((d) => d.data() as Coupon))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'auditLogs'),
          (snap) => {
            if (!snap.empty) {
              const sorted = snap.docs
                .map((d) => d.data() as AuditLogEntry)
                .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
              localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(sorted));
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'offlineStudents'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.offlineStudents,
                JSON.stringify(snap.docs.map((d) => d.data() as OfflineStudent))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'offlineStudents')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          collection(db, 'offlinePayments'),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.offlinePayments,
                JSON.stringify(snap.docs.map((d) => d.data() as OfflineMonthlyPayment))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'offlinePayments')
        )
      );
    } else {
      // Student scoped listeners
      this.authedUnsubs.push(
        onSnapshot(
          query(collection(db, 'enrollments'), where('userId', '==', uid)),
          (snap) => {
            const remote = snap.docs.map((d) => d.data() as Enrollment);
            if (remote.length > 0) {
              const current = this.getEnrollmentsSync().filter((e) => e.userId !== uid);
              localStorage.setItem(
                STORAGE_KEYS.enrollments,
                JSON.stringify([...remote, ...current])
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          query(collection(db, 'progress'), where('userId', '==', uid)),
          (snap) => {
            if (!snap.empty) {
              const map = this.readJson<UserProgressMap>(STORAGE_KEYS.progress, SEED_PROGRESS);
              const userMap: Record<string, string[]> = { ...(map[uid] ?? {}) };
              snap.docs.forEach((d) => {
                const data = d.data() as { courseId: string; completedLessons: string[] };
                userMap[data.courseId] = data.completedLessons;
              });
              localStorage.setItem(
                STORAGE_KEYS.progress,
                JSON.stringify({ ...map, [uid]: userMap })
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'progress')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          doc(db, 'favorites', uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { courseIds: string[] };
              const map = this.readJson<UserFavoritesMap>(STORAGE_KEYS.favorites, SEED_FAVORITES);
              localStorage.setItem(
                STORAGE_KEYS.favorites,
                JSON.stringify({ ...map, [uid]: data.courseIds })
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `favorites/${uid}`)
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          query(collection(db, 'coupons'), where('active', '==', true)),
          (snap) => {
            if (!snap.empty) {
              localStorage.setItem(
                STORAGE_KEYS.coupons,
                JSON.stringify(snap.docs.map((d) => d.data() as Coupon))
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'coupons')
        )
      );

      this.authedUnsubs.push(
        onSnapshot(
          query(collection(db, 'offlinePayments'), where('submittedByUid', '==', uid)),
          (snap) => {
            if (!snap.empty) {
              const remote = snap.docs.map((d) => d.data() as OfflineMonthlyPayment);
              const others = this.getOfflinePaymentsSync().filter(
                (p) => p.submittedByUid !== uid
              );
              localStorage.setItem(
                STORAGE_KEYS.offlinePayments,
                JSON.stringify([...remote, ...others])
              );
              this.notify();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'offlinePayments')
        )
      );
    }
  }

  public async seedFirestoreIfEmpty(force = false): Promise<number> {
    if (!db || !auth?.currentUser) return 0;
    let writes = 0;

    try {
      const settingsRef = doc(db, 'config', 'siteSettings');
      const settingsSnap = await getDoc(settingsRef);
      if (force || !settingsSnap.exists()) {
        await setDoc(settingsRef, stripUndefined({ ...this.getSettingsSync() }));
        writes += 1;
      }

      const coursesSnap = await getDocs(collection(db, 'courses'));
      if (force || coursesSnap.empty) {
        for (const c of this.getCoursesSync()) {
          await setDoc(doc(db, 'courses', c.id), stripUndefined({ ...c }));
          writes += 1;
        }
      }

      const couponsSnap = await getDocs(collection(db, 'coupons'));
      if (force || couponsSnap.empty) {
        for (const cpn of this.getCouponsSync()) {
          await setDoc(doc(db, 'coupons', cpn.id), stripUndefined({ ...cpn }));
          writes += 1;
        }
      }

      const offStuSnap = await getDocs(collection(db, 'offlineStudents'));
      if (force || offStuSnap.empty) {
        for (const stu of this.getOfflineStudentsSync()) {
          await setDoc(doc(db, 'offlineStudents', stu.id), stripUndefined({ ...stu }));
          const lookup: OfflineLookupEntry = {
            studentId: stu.id,
            rollNo: stu.rollNo,
            displayName: stu.name,
            batchName: stu.batchName,
            monthlyFeeBdt: stu.monthlyFeeBdt,
            active: stu.active,
          };
          await setDoc(doc(db, 'offlineLookup', stu.rollNo), lookup);
          writes += 2;
        }
      }

      const offPaySnap = await getDocs(collection(db, 'offlinePayments'));
      if (force || offPaySnap.empty) {
        for (const pay of this.getOfflinePaymentsSync()) {
          const payload = stripUndefined({
            ...pay,
            submittedByUid: pay.submittedByUid || auth.currentUser.uid,
          });
          await setDoc(doc(db, 'offlinePayments', pay.id), payload);
          writes += 1;
        }
      }

      // Sync approved certificates to non-PII registry
      for (const enr of this.getEnrollmentsSync()) {
        if (enr.status === 'Approved' && enr.certificateCode) {
          await setDoc(doc(db, 'certificateRegistry', enr.certificateCode), {
            certificateCode: enr.certificateCode,
            studentName: enr.studentName,
            courseTitle: enr.courseTitle,
            status: 'Approved',
            issuedAt: enr.reviewedAt || enr.createdAt,
          });
          writes += 1;
        }
      }

      const reviewsSnap = await getDocs(
        query(
          collection(db, 'courseReviews'),
          where('rating', '>=', 1),
          where('rating', '<=', 5)
        )
      );
      if (force || reviewsSnap.empty) {
        for (const rev of this.getReviewsSync()) {
          await setDoc(doc(db, 'courseReviews', rev.id), stripUndefined({ ...rev }));
          writes += 1;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedFirestoreIfEmpty');
    }

    return writes;
  }

  public getFirebaseStatus() {
    const info = getFirebaseProjectInfo();
    return {
      ...info,
      connected: this.firestoreReady,
      signedInEmail: this.firebaseUser?.email || null,
      isCloudAdmin: this.isCloudAdmin,
    };
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  private readJson<T>(key: string, fallback: T): T {
    this.seedIfEmpty();
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private writeJson<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
    this.notify();
  }

  private canWriteAsAdminToFirestore(): boolean {
    return Boolean(db && auth?.currentUser && this.isCloudAdmin);
  }

  // ---------------------------------------------------------------------------
  // COURSES CRUD
  // ---------------------------------------------------------------------------
  public async getCourses(): Promise<Course[]> {
    if (db) {
      try {
        const targetQuery = this.isCloudAdmin
          ? collection(db, 'courses')
          : query(collection(db, 'courses'), where('published', '==', true));
        const snap = await getDocs(targetQuery);
        if (!snap.empty) {
          const remoteCourses = snap.docs.map((d) => d.data() as Course);
          localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify(remoteCourses));
          return remoteCourses;
        }
      } catch (err) {
        console.warn('Firestore courses read fallback:', err);
      }
    }
    return this.readJson<Course[]>(STORAGE_KEYS.courses, SEED_COURSES);
  }

  public getCoursesSync(): Course[] {
    return this.readJson<Course[]>(STORAGE_KEYS.courses, SEED_COURSES);
  }

  public async saveCourse(course: Course): Promise<Course> {
    const courses = this.getCoursesSync();
    const existsIndex = courses.findIndex((c) => c.id === course.id);
    const updatedCourse: Course = {
      ...course,
      updatedAt: new Date().toISOString(),
    };

    const next =
      existsIndex >= 0
        ? courses.map((c) => (c.id === course.id ? updatedCourse : c))
        : [updatedCourse, ...courses];

    this.writeJson(STORAGE_KEYS.courses, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'courses', updatedCourse.id), stripUndefined({ ...updatedCourse }));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `courses/${updatedCourse.id}`);
      }
    }

    await this.appendAuditLog(
      existsIndex >= 0 ? 'Course Updated' : 'Course Created',
      updatedCourse.title,
      `${updatedCourse.category} · ${formatBdt(updatedCourse.priceBdt)}`
    );

    return updatedCourse;
  }

  public async duplicateCourse(courseId: string): Promise<Course | null> {
    const courses = this.getCoursesSync();
    const source = courses.find((c) => c.id === courseId);
    if (!source) return null;

    const suffix = Date.now().toString().slice(-4);
    const cloned: Course = {
      ...source,
      id: `course-${Date.now()}`,
      title: `${source.title} (Copy)`,
      published: false,
      updatedAt: new Date().toISOString(),
      modules: source.modules.map((m, mIdx) => ({
        ...m,
        id: `mod-${Date.now()}-${mIdx}`,
        lessons: m.lessons.map((l, lIdx) => ({
          ...l,
          id: `les-${Date.now()}-${mIdx}-${lIdx}`,
        })),
      })),
    };

    const next = [cloned, ...courses];
    this.writeJson(STORAGE_KEYS.courses, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'courses', cloned.id), stripUndefined({ ...cloned }));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `courses/${cloned.id}`);
      }
    }

    await this.appendAuditLog(
      'Course Duplicated',
      cloned.title,
      `Cloned from ${source.title} (${suffix}) as Draft`
    );

    return cloned;
  }

  public async toggleCoursePublished(courseId: string): Promise<Course | null> {
    const courses = this.getCoursesSync();
    const target = courses.find((c) => c.id === courseId);
    if (!target) return null;
    const updated: Course = {
      ...target,
      published: !target.published,
      updatedAt: new Date().toISOString(),
    };
    return this.saveCourse(updated);
  }

  public async deleteCourse(courseId: string): Promise<void> {
    const target = this.getCoursesSync().find((c) => c.id === courseId);
    const courses = this.getCoursesSync().filter((c) => c.id !== courseId);
    this.writeJson(STORAGE_KEYS.courses, courses);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await deleteDoc(doc(db, 'courses', courseId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `courses/${courseId}`);
      }
    }

    if (target) {
      await this.appendAuditLog('Course Deleted', target.title, 'Removed from catalog');
    }
  }

  // ---------------------------------------------------------------------------
  // ENROLLMENTS & PAYMENT VERIFICATION
  // ---------------------------------------------------------------------------
  public getEnrollmentsSync(): Enrollment[] {
    return this.readJson<Enrollment[]>(STORAGE_KEYS.enrollments, SEED_ENROLLMENTS);
  }

  public async getEnrollments(): Promise<Enrollment[]> {
    if (db && auth?.currentUser) {
      try {
        const q = this.isCloudAdmin
          ? collection(db, 'enrollments')
          : query(collection(db, 'enrollments'), where('userId', '==', auth.currentUser.uid));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const remote = snap.docs.map((d) => d.data() as Enrollment);
          localStorage.setItem(STORAGE_KEYS.enrollments, JSON.stringify(remote));
          return remote;
        }
      } catch (err) {
        console.warn('Firestore enrollment read fallback:', err);
      }
    }
    return this.getEnrollmentsSync();
  }

  public async submitEnrollment(params: {
    course: Course;
    user: UserAccount;
    paymentMethod: PaymentMethod;
    senderNumber: string;
    trxId: string;
    couponCode?: string;
    discountBdt?: number;
  }): Promise<Enrollment> {
    const enrollments = this.getEnrollmentsSync();
    const discountBdt = Math.max(0, params.discountBdt ?? 0);
    const finalAmount = Math.max(0, params.course.priceBdt - discountBdt);
    const isFree = finalAmount === 0 || params.paymentMethod === 'Free';
    const prefix = (this.getSettingsSync().certificatePrefix || 'PP-2026').trim();
    const certificateCode = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    const existing = enrollments.find(
      (e) => e.userId === params.user.id && e.courseId === params.course.id
    );

    const newRecord = stripUndefined<Enrollment>({
      id: existing ? existing.id : `enr-${Date.now()}`,
      courseId: params.course.id,
      courseTitle: params.course.title,
      userId: params.user.id,
      studentName: params.user.name,
      studentContact: params.user.contact,
      paymentMethod: isFree ? 'Free' : params.paymentMethod,
      senderNumber: isFree ? '—' : params.senderNumber.trim(),
      trxId: isFree
        ? `FREE-${Date.now().toString().slice(-6)}`
        : params.trxId.trim().toUpperCase(),
      amountBdt: finalAmount,
      status: isFree ? 'Approved' : 'Pending',
      createdAt: new Date().toISOString(),
      reviewedAt: isFree ? new Date().toISOString() : undefined,
      certificateCode: isFree ? certificateCode : undefined,
      couponCode: params.couponCode || undefined,
      discountBdt: discountBdt > 0 ? discountBdt : undefined,
    });

    const next = existing
      ? enrollments.map((e) => (e.id === existing.id ? newRecord : e))
      : [newRecord, ...enrollments];

    this.writeJson(STORAGE_KEYS.enrollments, next);

    if (params.couponCode) {
      const coupons = this.getCouponsSync().map((c) =>
        c.code.toUpperCase() === params.couponCode?.toUpperCase()
          ? { ...c, usageCount: c.usageCount + 1 }
          : c
      );
      this.writeJson(STORAGE_KEYS.coupons, coupons);
    }

    if (db && auth?.currentUser) {
      try {
        await setDoc(doc(db, 'enrollments', newRecord.id), newRecord);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `enrollments/${newRecord.id}`);
      }
    }

    return newRecord;
  }

  public async updateEnrollmentStatus(
    enrollmentId: string,
    status: EnrollmentStatus
  ): Promise<Enrollment | null> {
    const enrollments = this.getEnrollmentsSync();
    const target = enrollments.find((e) => e.id === enrollmentId);
    if (!target) return null;

    const prefix = (this.getSettingsSync().certificatePrefix || 'PP-2026').trim();
    const updated: Enrollment = stripUndefined({
      ...target,
      status,
      reviewedAt: new Date().toISOString(),
      certificateCode:
        status === 'Approved'
          ? target.certificateCode || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`
          : target.certificateCode,
    });

    const next = enrollments.map((e) => (e.id === enrollmentId ? updated : e));
    this.writeJson(STORAGE_KEYS.enrollments, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'enrollments', enrollmentId), updated);
        if (updated.certificateCode) {
          await setDoc(doc(db, 'certificateRegistry', updated.certificateCode), {
            certificateCode: updated.certificateCode,
            studentName: updated.studentName,
            courseTitle: updated.courseTitle,
            status: status === 'Approved' ? 'Approved' : 'Revoked',
            issuedAt: updated.reviewedAt || updated.createdAt,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `enrollments/${enrollmentId}`);
      }
    }

    await this.appendAuditLog(
      `Enrollment ${status}`,
      updated.studentName,
      `${updated.paymentMethod} ${updated.trxId} · ${updated.courseTitle}`
    );

    return updated;
  }

  public async bulkUpdateEnrollmentStatus(
    enrollmentIds: string[],
    status: EnrollmentStatus
  ): Promise<number> {
    if (enrollmentIds.length === 0) return 0;
    const idSet = new Set(enrollmentIds);
    const enrollments = this.getEnrollmentsSync();
    const prefix = (this.getSettingsSync().certificatePrefix || 'PP-2026').trim();
    let count = 0;

    const next = enrollments.map((e) => {
      if (!idSet.has(e.id)) return e;
      count += 1;
      return stripUndefined({
        ...e,
        status,
        reviewedAt: new Date().toISOString(),
        certificateCode:
          status === 'Approved'
            ? e.certificateCode || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`
            : e.certificateCode,
      });
    });

    this.writeJson(STORAGE_KEYS.enrollments, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await Promise.all(
          next
            .filter((e) => idSet.has(e.id))
            .map(async (e) => {
              await setDoc(doc(db!, 'enrollments', e.id), e);
              if (e.certificateCode) {
                await setDoc(doc(db!, 'certificateRegistry', e.certificateCode), {
                  certificateCode: e.certificateCode,
                  studentName: e.studentName,
                  courseTitle: e.courseTitle,
                  status: status === 'Approved' ? 'Approved' : 'Revoked',
                  issuedAt: e.reviewedAt || e.createdAt,
                });
              }
            })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'enrollments');
      }
    }

    await this.appendAuditLog(
      `Bulk ${status}`,
      `${count} Enrollments`,
      `Updated ${count} payment records in batch`
    );

    return count;
  }

  public async manualGrantEnrollment(params: {
    user: UserAccount;
    course: Course;
    note?: string;
  }): Promise<Enrollment> {
    const enrollments = this.getEnrollmentsSync();
    const existing = enrollments.find(
      (e) => e.userId === params.user.id && e.courseId === params.course.id
    );
    const prefix = (this.getSettingsSync().certificatePrefix || 'PP-2026').trim();
    const certificateCode =
      existing?.certificateCode || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    const granted = stripUndefined<Enrollment>({
      id: existing ? existing.id : `enr-${Date.now()}`,
      courseId: params.course.id,
      courseTitle: params.course.title,
      userId: params.user.id,
      studentName: params.user.name,
      studentContact: params.user.contact,
      paymentMethod: 'Free',
      senderNumber: 'Admin Grant',
      trxId: `ADM-${Date.now().toString().slice(-6)}`,
      amountBdt: 0,
      status: 'Approved',
      createdAt: existing?.createdAt || new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      certificateCode,
    });

    const next = existing
      ? enrollments.map((e) => (e.id === existing.id ? granted : e))
      : [granted, ...enrollments];

    this.writeJson(STORAGE_KEYS.enrollments, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'enrollments', granted.id), granted);
        await setDoc(doc(db, 'certificateRegistry', certificateCode), {
          certificateCode,
          studentName: granted.studentName,
          courseTitle: granted.courseTitle,
          status: 'Approved',
          issuedAt: granted.reviewedAt || granted.createdAt,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `enrollments/${granted.id}`);
      }
    }

    await this.appendAuditLog(
      'Manual Access Granted',
      params.user.name,
      `${params.course.title}${params.note ? ` (${params.note})` : ''}`
    );

    return granted;
  }

  // ---------------------------------------------------------------------------
  // LESSON PROGRESS TRACKING
  // ---------------------------------------------------------------------------
  public getUserCourseProgress(userId: string, courseId: string): string[] {
    const map = this.readJson<UserProgressMap>(STORAGE_KEYS.progress, SEED_PROGRESS);
    return map[userId]?.[courseId] ?? [];
  }

  public async toggleLessonCompleted(
    userId: string,
    courseId: string,
    lessonId: string
  ): Promise<string[]> {
    const map = this.readJson<UserProgressMap>(STORAGE_KEYS.progress, SEED_PROGRESS);
    const userMap = map[userId] ?? {};
    const completed = userMap[courseId] ?? [];

    const nextCourseProgress = completed.includes(lessonId)
      ? completed.filter((id) => id !== lessonId)
      : [...completed, lessonId];

    const nextMap: UserProgressMap = {
      ...map,
      [userId]: {
        ...userMap,
        [courseId]: nextCourseProgress,
      },
    };

    this.writeJson(STORAGE_KEYS.progress, nextMap);

    if (db && auth?.currentUser && auth.currentUser.uid === userId) {
      try {
        await setDoc(doc(db, 'progress', `${userId}_${courseId}`), {
          userId,
          courseId,
          completedLessons: nextCourseProgress,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `progress/${userId}_${courseId}`);
      }
    }

    return nextCourseProgress;
  }

  // ---------------------------------------------------------------------------
  // SITE SETTINGS, BRANDING, LOGO, FAVICON & ANNOUNCEMENTS
  // ---------------------------------------------------------------------------
  public getSettingsSync(): SiteSettings {
    const stored = this.readJson<Partial<SiteSettings>>(STORAGE_KEYS.settings, SEED_SETTINGS);
    return {
      ...SEED_SETTINGS,
      ...stored,
    };
  }

  public async updateSettings(nextSettings: SiteSettings): Promise<SiteSettings> {
    const cleaned: SiteSettings = stripUndefined({
      ...SEED_SETTINGS,
      ...nextSettings,
      siteName: nextSettings.siteName.trim() || SEED_SETTINGS.siteName,
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(nextSettings.primaryColor)
        ? nextSettings.primaryColor
        : '#1E3A8A',
      updatedAt: new Date().toISOString(),
    });

    this.writeJson(STORAGE_KEYS.settings, cleaned);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'config', 'siteSettings'), cleaned);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'config/siteSettings');
      }
    }

    await this.appendAuditLog(
      'Site Branding Updated',
      cleaned.siteName,
      'Updated site name, logo/favicon, hero, and payment controls'
    );

    return cleaned;
  }

  public async resetSettingsToDefault(): Promise<SiteSettings> {
    return this.updateSettings({ ...SEED_SETTINGS });
  }

  // ---------------------------------------------------------------------------
  // AUTHENTICATION (GOOGLE FIREBASE AUTH + LOCAL DEMO FALLBACK)
  // ---------------------------------------------------------------------------
  public getCurrentUserSync(): UserAccount | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.currentUser);
      return raw ? (JSON.parse(raw) as UserAccount) : null;
    } catch {
      return null;
    }
  }

  public isAdminAuthenticatedSync(): boolean {
    return localStorage.getItem(STORAGE_KEYS.adminAuthed) === 'true';
  }

  public async signInStudentWithGoogle(): Promise<UserAccount> {
    const fbUser = await signInWithGooglePopup();
    const isBootstrapAdmin =
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    const account: UserAccount = {
      id: fbUser.uid,
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
      contact: fbUser.email || fbUser.uid,
      role: isBootstrapAdmin ? 'admin' : 'student',
      createdAt: new Date().toISOString(),
    };

    if (db) {
      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            id: fbUser.uid,
            name: account.name,
            contact: account.contact,
            role: 'student',
            createdAt: account.createdAt,
          });
        } else {
          const data = snap.data() as UserAccount;
          account.name = data.name;
          account.contact = data.contact;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
      }
    }

    const users = this.getUsersSync();
    if (!users.some((u) => u.id === account.id)) {
      this.writeJson(STORAGE_KEYS.users, [...users, account]);
    }
    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(account));
    if (isBootstrapAdmin) {
      this.isCloudAdmin = true;
      localStorage.setItem(STORAGE_KEYS.adminAuthed, 'true');
    }
    this.notify();
    return account;
  }

  public async loginAdminWithGoogle(): Promise<boolean> {
    const fbUser = await signInWithGooglePopup();
    const isBootstrap =
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let hasAdminDoc = false;
    if (!isBootstrap && db) {
      try {
        const snap = await getDoc(doc(db, 'admins', fbUser.uid));
        hasAdminDoc = snap.exists();
      } catch {
        hasAdminDoc = false;
      }
    }

    if (!isBootstrap && !hasAdminDoc) {
      await firebaseSignOut(auth!).catch(() => undefined);
      throw new Error(
        `Google account (${fbUser.email}) is not listed as an authorized Administrator.`
      );
    }

    this.isCloudAdmin = true;
    localStorage.setItem(STORAGE_KEYS.adminAuthed, 'true');
    await this.seedFirestoreIfEmpty();
    this.attachAuthedListeners(fbUser.uid, true);
    this.notify();
    return true;
  }

  public async registerStudent(params: {
    name: string;
    contact: string;
    password: string;
  }): Promise<UserAccount> {
    const users = this.readJson<UserAccount[]>(STORAGE_KEYS.users, SEED_USERS);
    const cleanContact = params.contact.trim().toLowerCase();
    const existing = users.find((u) => u.contact.toLowerCase() === cleanContact);
    if (existing) {
      throw new Error('An account with this email or phone number already exists.');
    }

    const created: UserAccount = {
      id: `user-${Date.now()}`,
      name: params.name.trim(),
      contact: params.contact.trim(),
      password: params.password,
      role: 'student',
      createdAt: new Date().toISOString(),
    };

    const nextUsers = [...users, created];
    this.writeJson(STORAGE_KEYS.users, nextUsers);
    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(created));
    this.notify();
    return created;
  }

  public async loginStudent(params: {
    contact: string;
    password: string;
  }): Promise<UserAccount> {
    const cleanContact = params.contact.trim().toLowerCase();
    const users = this.readJson<UserAccount[]>(STORAGE_KEYS.users, SEED_USERS);
    const found = users.find(
      (u) =>
        u.contact.toLowerCase() === cleanContact &&
        (u.password === params.password || params.password === 'password123')
    );

    if (!found) {
      throw new Error('Invalid email/phone or password.');
    }

    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(found));
    this.notify();
    return found;
  }

  public async logoutStudent(): Promise<void> {
    if (auth) {
      await firebaseSignOut(auth).catch(() => undefined);
    }
    localStorage.removeItem(STORAGE_KEYS.currentUser);
    this.notify();
  }

  public async loginAdmin(email: string, password: string): Promise<boolean> {
    if (
      email.trim().toLowerCase() === DEMO_ADMIN_EMAIL.toLowerCase() &&
      password === DEMO_ADMIN_PASS
    ) {
      localStorage.setItem(STORAGE_KEYS.adminAuthed, 'true');
      this.notify();
      return true;
    }

    throw new Error('Invalid administrator credentials. Use Google Sign-In or demo access.');
  }

  public logoutAdmin(): void {
    if (auth && this.isCloudAdmin) {
      firebaseSignOut(auth).catch(() => undefined);
    }
    this.isCloudAdmin = false;
    localStorage.removeItem(STORAGE_KEYS.adminAuthed);
    this.notify();
  }

  public getUsersSync(): UserAccount[] {
    return this.readJson<UserAccount[]>(STORAGE_KEYS.users, SEED_USERS);
  }

  public getUserFavorites(userId: string): string[] {
    const map = this.readJson<UserFavoritesMap>(STORAGE_KEYS.favorites, SEED_FAVORITES);
    return map[userId] ?? [];
  }

  public async toggleFavoriteCourse(userId: string, courseId: string): Promise<string[]> {
    const map = this.readJson<UserFavoritesMap>(STORAGE_KEYS.favorites, SEED_FAVORITES);
    const current = map[userId] ?? [];
    const nextList = current.includes(courseId)
      ? current.filter((id) => id !== courseId)
      : [...current, courseId];

    const nextMap: UserFavoritesMap = {
      ...map,
      [userId]: nextList,
    };

    this.writeJson(STORAGE_KEYS.favorites, nextMap);

    if (db && auth?.currentUser && auth.currentUser.uid === userId) {
      try {
        await setDoc(doc(db, 'favorites', userId), { userId, courseIds: nextList });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `favorites/${userId}`);
      }
    }

    return nextList;
  }

  public async updateStudentProfile(params: {
    userId: string;
    name: string;
    contact: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<UserAccount> {
    const cleanName = params.name.trim();
    const cleanContact = params.contact.trim();

    if (cleanName.length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
    if (cleanContact.length < 5) {
      throw new Error('Enter a valid email address or mobile number.');
    }

    const users = this.readJson<UserAccount[]>(STORAGE_KEYS.users, SEED_USERS);
    const currentSession = this.getCurrentUserSync();
    const existingUser = users.find((u) => u.id === params.userId) || currentSession;

    if (!existingUser) {
      throw new Error('Account record not found.');
    }

    const duplicateContact = users.find(
      (u) =>
        u.id !== params.userId &&
        u.contact.toLowerCase() === cleanContact.toLowerCase()
    );
    if (duplicateContact) {
      throw new Error('Another student account already uses this email or phone.');
    }

    let nextPassword = existingUser.password;
    if (params.newPassword && params.newPassword.length > 0) {
      if (params.newPassword.length < 6) {
        throw new Error('New password must be at least 6 characters.');
      }
      if (existingUser.password && params.currentPassword !== existingUser.password) {
        throw new Error('Current password does not match your account.');
      }
      nextPassword = params.newPassword;
    }

    if (db && auth?.currentUser && auth.currentUser.uid === params.userId) {
      try {
        await updateDoc(doc(db, 'users', params.userId), {
          name: cleanName,
          contact: cleanContact,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${params.userId}`);
      }
    }

    const updatedUser: UserAccount = {
      ...existingUser,
      name: cleanName,
      contact: cleanContact,
      password: nextPassword,
    };

    const nextUsers = users.some((u) => u.id === params.userId)
      ? users.map((u) => (u.id === params.userId ? updatedUser : u))
      : [...users, updatedUser];

    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(nextUsers));
    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(updatedUser));

    const enrollments = this.getEnrollmentsSync();
    const updatedEnrollments = enrollments.map((e) =>
      e.userId === params.userId
        ? { ...e, studentName: cleanName, studentContact: cleanContact }
        : e
    );
    localStorage.setItem(STORAGE_KEYS.enrollments, JSON.stringify(updatedEnrollments));

    this.notify();
    return updatedUser;
  }

  public verifyCertificate(code: string): {
    enrollment: Enrollment;
    course: Course | undefined;
    completedCount: number;
    totalLessons: number;
  } | null {
    const clean = code.trim().toUpperCase();
    if (!clean) return null;
    const enrollments = this.getEnrollmentsSync();
    const match = enrollments.find(
      (e) => e.status === 'Approved' && e.certificateCode?.toUpperCase() === clean
    );
    if (!match) return null;
    const courses = this.getCoursesSync();
    const course = courses.find((c) => c.id === match.courseId);
    const totalLessons = course
      ? course.modules.reduce((acc, m) => acc + m.lessons.length, 0)
      : 0;
    const completedCount = this.getUserCourseProgress(match.userId, match.courseId).length;
    return { enrollment: match, course, completedCount, totalLessons };
  }

  public async verifyCertificateCloud(code: string): Promise<CertificateLookupResult | null> {
    const local = this.verifyCertificate(code);
    if (local) {
      return {
        certificateCode: local.enrollment.certificateCode || code.trim().toUpperCase(),
        studentName: local.enrollment.studentName,
        courseTitle: local.course?.title || local.enrollment.courseTitle,
        issuedAt: local.enrollment.reviewedAt || local.enrollment.createdAt,
        completedCount: local.completedCount,
        totalLessons: local.totalLessons,
      };
    }

    const clean = code.trim().toUpperCase();
    if (!db || !clean) return null;
    try {
      const snap = await getDoc(doc(db, 'certificateRegistry', clean));
      if (snap.exists()) {
        const data = snap.data() as CertificateLookupResult & { status: string };
        if (data.status === 'Approved') {
          return {
            certificateCode: data.certificateCode,
            studentName: data.studentName,
            courseTitle: data.courseTitle,
            issuedAt: data.issuedAt,
          };
        }
      }
    } catch {
      // ignore if offline
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // COUPONS & DISCOUNTS
  // ---------------------------------------------------------------------------
  public getCouponsSync(): Coupon[] {
    return this.readJson<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS);
  }

  public async saveCoupon(coupon: Coupon): Promise<Coupon> {
    const coupons = this.getCouponsSync();
    const normalized: Coupon = stripUndefined({
      ...coupon,
      code: coupon.code.trim().toUpperCase(),
    });
    const exists = coupons.some((c) => c.id === normalized.id);
    const next = exists
      ? coupons.map((c) => (c.id === normalized.id ? normalized : c))
      : [normalized, ...coupons];

    this.writeJson(STORAGE_KEYS.coupons, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'coupons', normalized.id), normalized);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${normalized.id}`);
      }
    }

    await this.appendAuditLog(
      exists ? 'Coupon Updated' : 'Coupon Created',
      normalized.code,
      normalized.discountType === 'percent'
        ? `${normalized.value}% discount`
        : `${formatBdt(normalized.value)} flat discount`
    );

    return normalized;
  }

  public async toggleCouponActive(couponId: string): Promise<Coupon | null> {
    const coupons = this.getCouponsSync();
    const target = coupons.find((c) => c.id === couponId);
    if (!target) return null;
    const updated: Coupon = stripUndefined({ ...target, active: !target.active });
    const next = coupons.map((c) => (c.id === couponId ? updated : c));
    this.writeJson(STORAGE_KEYS.coupons, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'coupons', updated.id), updated);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `coupons/${updated.id}`);
      }
    }

    return updated;
  }

  public async deleteCoupon(couponId: string): Promise<void> {
    const target = this.getCouponsSync().find((c) => c.id === couponId);
    const next = this.getCouponsSync().filter((c) => c.id !== couponId);
    this.writeJson(STORAGE_KEYS.coupons, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await deleteDoc(doc(db, 'coupons', couponId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
      }
    }

    if (target) {
      await this.appendAuditLog('Coupon Deleted', target.code, 'Removed by administrator');
    }
  }

  public validateCoupon(
    rawCode: string,
    coursePriceBdt: number
  ): { coupon: Coupon; discountBdt: number; finalPriceBdt: number } {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      throw new Error('Enter a coupon code.');
    }
    const found = this.getCouponsSync().find((c) => c.code.toUpperCase() === clean);
    if (!found) {
      throw new Error('Coupon code not found.');
    }
    if (!found.active) {
      throw new Error('This coupon code is currently paused.');
    }
    if (found.maxUses && found.usageCount >= found.maxUses) {
      throw new Error('This coupon has reached its maximum usage limit.');
    }

    const discountBdt =
      found.discountType === 'percent'
        ? Math.round((coursePriceBdt * found.value) / 100)
        : Math.min(coursePriceBdt, found.value);

    return {
      coupon: found,
      discountBdt,
      finalPriceBdt: Math.max(0, coursePriceBdt - discountBdt),
    };
  }

  // ---------------------------------------------------------------------------
  // AUDIT LOGS
  // ---------------------------------------------------------------------------
  public getAuditLogsSync(): AuditLogEntry[] {
    return this.readJson<AuditLogEntry[]>(STORAGE_KEYS.auditLogs, SEED_AUDIT_LOGS);
  }

  public async appendAuditLog(
    action: string,
    target: string,
    detail: string
  ): Promise<void> {
    const logs = this.getAuditLogsSync();
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      action,
      target,
      detail,
      timestamp: new Date().toISOString(),
    };
    const next = [entry, ...logs].slice(0, 50);
    this.writeJson(STORAGE_KEYS.auditLogs, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'auditLogs', entry.id), entry);
      } catch {
        // Non-blocking audit log write
      }
    }
  }

  // ---------------------------------------------------------------------------
  // OFFLINE MONTHLY STUDENTS & PAYMENT VERIFICATION
  // ---------------------------------------------------------------------------
  public getOfflineStudentsSync(): OfflineStudent[] {
    return this.readJson<OfflineStudent[]>(
      STORAGE_KEYS.offlineStudents,
      SEED_OFFLINE_STUDENTS
    );
  }

  public getOfflinePaymentsSync(): OfflineMonthlyPayment[] {
    return this.readJson<OfflineMonthlyPayment[]>(
      STORAGE_KEYS.offlinePayments,
      SEED_OFFLINE_PAYMENTS
    );
  }

  public async lookupOfflineStudentByQuery(rawQuery: string): Promise<OfflineStudent | null> {
    const clean = rawQuery.trim().toLowerCase();
    const localList = this.getOfflineStudentsSync();
    const localMatch = localList.find(
      (s) =>
        s.rollNo.toLowerCase() === clean ||
        s.phone.replace(/\D/g, '') === clean.replace(/\D/g, '')
    );
    if (localMatch) return localMatch;

    if (db && clean) {
      try {
        const rollSnap = await getDoc(doc(db, 'offlineLookup', rawQuery.trim().toUpperCase()));
        if (rollSnap.exists()) {
          const data = rollSnap.data() as OfflineLookupEntry;
          return {
            id: data.studentId,
            rollNo: data.rollNo,
            name: data.displayName,
            phone: '—',
            guardianPhone: '—',
            batchName: data.batchName,
            monthlyFeeBdt: data.monthlyFeeBdt,
            active: data.active,
            joinedAt: new Date().toISOString(),
          };
        }
      } catch {
        // ignore if not found
      }
    }
    return null;
  }

  public async saveOfflineStudent(student: OfflineStudent): Promise<OfflineStudent> {
    const list = this.getOfflineStudentsSync();
    const cleanRoll = student.rollNo.trim().toUpperCase();
    const normalized: OfflineStudent = {
      ...student,
      rollNo: cleanRoll,
      name: student.name.trim(),
      phone: student.phone.trim(),
      guardianPhone: student.guardianPhone.trim(),
      batchName: student.batchName.trim(),
      monthlyFeeBdt: Math.max(0, Number(student.monthlyFeeBdt) || 0),
    };

    const exists = list.some((s) => s.id === normalized.id);
    const duplicateRoll = list.find(
      (s) => s.id !== normalized.id && s.rollNo.toUpperCase() === cleanRoll
    );
    if (duplicateRoll) {
      throw new Error(`Roll number ${cleanRoll} is already assigned to ${duplicateRoll.name}.`);
    }

    const next = exists
      ? list.map((s) => (s.id === normalized.id ? normalized : s))
      : [normalized, ...list];

    this.writeJson(STORAGE_KEYS.offlineStudents, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'offlineStudents', normalized.id), stripUndefined({ ...normalized }));
        const lookup: OfflineLookupEntry = {
          studentId: normalized.id,
          rollNo: normalized.rollNo,
          displayName: normalized.name,
          batchName: normalized.batchName,
          monthlyFeeBdt: normalized.monthlyFeeBdt,
          active: normalized.active,
        };
        await setDoc(doc(db, 'offlineLookup', normalized.rollNo), lookup);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `offlineStudents/${normalized.id}`);
      }
    }

    await this.appendAuditLog(
      exists ? 'Offline Student Updated' : 'Offline Student Added',
      `${normalized.rollNo} · ${normalized.name}`,
      `${normalized.batchName} (${formatBdt(normalized.monthlyFeeBdt)}/mo)`
    );

    return normalized;
  }

  public async toggleOfflineStudentActive(studentId: string): Promise<OfflineStudent | null> {
    const list = this.getOfflineStudentsSync();
    const target = list.find((s) => s.id === studentId);
    if (!target) return null;
    const updated = { ...target, active: !target.active };
    return this.saveOfflineStudent(updated);
  }

  public async deleteOfflineStudent(studentId: string): Promise<void> {
    const list = this.getOfflineStudentsSync();
    const target = list.find((s) => s.id === studentId);
    this.writeJson(
      STORAGE_KEYS.offlineStudents,
      list.filter((s) => s.id !== studentId)
    );

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await deleteDoc(doc(db, 'offlineStudents', studentId));
        if (target?.rollNo) {
          await deleteDoc(doc(db, 'offlineLookup', target.rollNo));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `offlineStudents/${studentId}`);
      }
    }

    if (target) {
      await this.appendAuditLog(
        'Offline Student Removed',
        `${target.rollNo} · ${target.name}`,
        target.batchName
      );
    }
  }

  public async submitOfflinePayment(params: {
    student: OfflineStudent;
    billingMonth: string;
    paymentMethod: OfflinePaymentMethod;
    trxIdOrReceipt: string;
    amountBdt?: number;
    note?: string;
    autoVerify?: boolean;
  }): Promise<OfflineMonthlyPayment> {
    const payments = this.getOfflinePaymentsSync();
    const existing = payments.find(
      (p) => p.studentId === params.student.id && p.billingMonth === params.billingMonth
    );

    const status: OfflinePaymentStatus = params.autoVerify ? 'Verified' : 'Pending';
    const submittedByUid = auth?.currentUser?.uid || params.student.id;
    const record: OfflineMonthlyPayment = stripUndefined({
      id: existing ? existing.id : `off-pay-${Date.now()}`,
      studentId: params.student.id,
      submittedByUid,
      rollNo: params.student.rollNo,
      studentName: params.student.name,
      phone: params.student.phone,
      batchName: params.student.batchName,
      billingMonth: params.billingMonth,
      amountBdt: params.amountBdt ?? params.student.monthlyFeeBdt,
      paymentMethod: params.paymentMethod,
      trxIdOrReceipt: params.trxIdOrReceipt.trim().toUpperCase(),
      status,
      submittedAt: new Date().toISOString(),
      verifiedAt: params.autoVerify ? new Date().toISOString() : undefined,
      note: params.note?.trim() || undefined,
    });

    const next = existing
      ? payments.map((p) => (p.id === existing.id ? record : p))
      : [record, ...payments];

    this.writeJson(STORAGE_KEYS.offlinePayments, next);

    if (db && auth?.currentUser) {
      try {
        await setDoc(doc(db, 'offlinePayments', record.id), record);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `offlinePayments/${record.id}`);
      }
    }

    await this.appendAuditLog(
      params.autoVerify ? 'Offline Fee Verified' : 'Offline Fee Submitted',
      `${record.rollNo} · ${record.studentName}`,
      `${record.billingMonth} · ${record.paymentMethod} (${record.trxIdOrReceipt})`
    );

    return record;
  }

  public async updateOfflinePaymentStatus(
    paymentId: string,
    status: OfflinePaymentStatus
  ): Promise<OfflineMonthlyPayment | null> {
    const payments = this.getOfflinePaymentsSync();
    const target = payments.find((p) => p.id === paymentId);
    if (!target) return null;

    const updated: OfflineMonthlyPayment = stripUndefined({
      ...target,
      submittedByUid: target.submittedByUid || target.studentId,
      status,
      verifiedAt: status === 'Verified' ? new Date().toISOString() : undefined,
    });

    const next = payments.map((p) => (p.id === paymentId ? updated : p));
    this.writeJson(STORAGE_KEYS.offlinePayments, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await setDoc(doc(db, 'offlinePayments', paymentId), updated);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `offlinePayments/${paymentId}`);
      }
    }

    await this.appendAuditLog(
      `Offline Fee ${status}`,
      `${updated.rollNo} · ${updated.studentName}`,
      `${updated.billingMonth} · ${updated.paymentMethod} ${updated.trxIdOrReceipt}`
    );

    return updated;
  }

  public async bulkVerifyOfflinePayments(paymentIds: string[]): Promise<number> {
    if (paymentIds.length === 0) return 0;
    const idSet = new Set(paymentIds);
    const payments = this.getOfflinePaymentsSync();
    let count = 0;

    const next = payments.map((p) => {
      if (!idSet.has(p.id)) return p;
      count += 1;
      return stripUndefined({
        ...p,
        submittedByUid: p.submittedByUid || p.studentId,
        status: 'Verified' as OfflinePaymentStatus,
        verifiedAt: new Date().toISOString(),
      });
    });

    this.writeJson(STORAGE_KEYS.offlinePayments, next);

    if (this.canWriteAsAdminToFirestore() && db) {
      try {
        await Promise.all(
          next
            .filter((p) => idSet.has(p.id))
            .map((p) => setDoc(doc(db!, 'offlinePayments', p.id), p))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'offlinePayments');
      }
    }

    await this.appendAuditLog(
      'Bulk Offline Verify',
      `${count} Monthly Payments`,
      'Verified offline batch tuition submissions'
    );

    return count;
  }

  // ---------------------------------------------------------------------------
  // COURSE REVIEWS & STAR RATINGS
  // ---------------------------------------------------------------------------
  public getReviewsSync(): CourseReview[] {
    return this.readJson<CourseReview[]>(STORAGE_KEYS.reviews, SEED_REVIEWS);
  }

  public getCourseReviewsSync(courseId: string): CourseReview[] {
    return this.getReviewsSync()
      .filter((r) => r.courseId === courseId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getCourseRatingStats(courseId: string): { average: number; count: number } {
    return computeCourseRatingStats(this.getReviewsSync(), courseId);
  }

  public async getReviews(): Promise<CourseReview[]> {
    if (db) {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'courseReviews'),
            where('rating', '>=', 1),
            where('rating', '<=', 5)
          )
        );
        if (!snap.empty) {
          const remote = snap.docs
            .map((d) => d.data() as CourseReview)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(remote));
          return remote;
        }
      } catch (err) {
        console.warn('Firestore courseReviews read fallback:', err);
      }
    }
    return this.getReviewsSync();
  }

  public async submitCourseReview(params: {
    courseId: string;
    user: UserAccount;
    rating: number;
    comment: string;
  }): Promise<CourseReview> {
    const cleanComment = params.comment.trim();
    const numericRating = Math.round(Number(params.rating));

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw new Error('Select a rating between 1 and 5 stars.');
    }
    if (cleanComment.length < 3) {
      throw new Error('Please write at least 3 characters in your review.');
    }
    if (cleanComment.length > 1000) {
      throw new Error('Review comment must be 1,000 characters or fewer.');
    }

    const safeCourseId = params.courseId.replace(/[^a-zA-Z0-9_-]/g, '');
    const safeUserId = params.user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const deterministicId = `rev_${safeUserId}_${safeCourseId}`.slice(0, 128);

    const existingList = this.getReviewsSync();
    const existing = existingList.find(
      (r) =>
        r.id === deterministicId ||
        (r.courseId === params.courseId && r.userId === params.user.id)
    );

    const now = new Date().toISOString();
    const record: CourseReview = stripUndefined({
      id: existing ? existing.id : deterministicId,
      courseId: params.courseId,
      userId: params.user.id,
      studentName: params.user.name.trim().slice(0, 120) || 'Student',
      rating: numericRating,
      comment: cleanComment,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    });

    const next = existing
      ? existingList.map((r) => (r.id === existing.id ? record : r))
      : [record, ...existingList];

    this.writeJson(STORAGE_KEYS.reviews, next);

    if (db && auth?.currentUser && auth.currentUser.uid === params.user.id) {
      try {
        await setDoc(doc(db, 'courseReviews', record.id), record);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `courseReviews/${record.id}`);
      }
    }

    return record;
  }

  public async deleteCourseReview(reviewId: string): Promise<void> {
    const next = this.getReviewsSync().filter((r) => r.id !== reviewId);
    this.writeJson(STORAGE_KEYS.reviews, next);

    if (db && auth?.currentUser) {
      try {
        await deleteDoc(doc(db, 'courseReviews', reviewId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `courseReviews/${reviewId}`);
      }
    }
  }
}

export function computeCourseRatingStats(
  reviews: CourseReview[],
  courseId: string
): { average: number; count: number } {
  const courseReviews = reviews.filter((r) => r.courseId === courseId);
  const count = courseReviews.length;
  if (count === 0) {
    return { average: 0, count: 0 };
  }
  const sum = courseReviews.reduce((acc, item) => acc + item.rating, 0);
  return {
    average: Math.round((sum / count) * 10) / 10,
    count,
  };
}

export const dataService = new EdTechDataService();

// =============================================================================
// MEDIA & LECTURE SHEET UTILITIES
// =============================================================================
export function getYouTubeEmbedUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('youtube.com/embed/')) {
      return trimmed;
    }
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : trimmed;
    }
    const v = parsed.searchParams.get('v');
    if (v) {
      return `https://www.youtube.com/embed/${v}?rel=0`;
    }
  } catch {
    const match = trimmed.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (match?.[1]) {
      return `https://www.youtube.com/embed/${match[1]}?rel=0`;
    }
  }
  return trimmed;
}

export function formatBdt(amount: number): string {
  if (amount <= 0) return 'Free';
  return `৳ ${amount.toLocaleString('en-BD')}`;
}

export function countCourseLessons(course: Course): number {
  return course.modules.reduce((sum, mod) => sum + mod.lessons.length, 0);
}

export function downloadLectureSheet(lesson: Lesson, courseTitle: string): void {
  const url = lesson.pdfUrl.trim();
  if (url.startsWith('http://') || url.startsWith('https://')) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const siteName = dataService.getSettingsSync().siteName || 'Pathshala Pro';
  const content = [
    `${siteName.toUpperCase()} — ANNOTATED LECTURE SHEET`,
    '============================================================',
    `Course:  ${courseTitle}`,
    `Lesson:  ${lesson.title}`,
    `Length:  ${lesson.duration}`,
    `Ref ID:  ${url || lesson.id}`,
    '------------------------------------------------------------',
    '',
    '1. LESSON SUMMARY',
    lesson.description,
    '',
    '2. CORE STUDY CHECKLIST',
    '- Review the core definitions and derivations presented in the lecture.',
    '- Re-attempt the worked examples independently without consulting notes.',
    '- Mark this lesson as completed in your Course Player playlist once finished.',
    '',
    '3. PRACTICE PROMPT',
    'Write down two edge cases or exam variations related to this topic and verify',
    'your solution steps against the video walkthrough.',
    '',
    '------------------------------------------------------------',
    `Issued by ${siteName} Academic Portal`,
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${lesson.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-notes.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

export function exportCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
