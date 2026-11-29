export type CourseCategory = 'Academic' | 'Web & Tech' | 'Admission' | 'Language';

export interface Lesson {
  id: string;
  title: string;
  duration: string;
  videoUrl: string;
  pdfUrl: string;
  description: string;
  isFreePreview: boolean;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  category: CourseCategory;
  priceBdt: number;
  thumbnailUrl: string;
  instructorName: string;
  instructorRole: string;
  instructorBio: string;
  description: string;
  durationLabel: string;
  published: boolean;
  updatedAt: string;
  modules: CourseModule[];
}

export interface UserAccount {
  id: string;
  name: string;
  contact: string;
  password?: string;
  role: 'student' | 'admin';
  createdAt: string;
}

export type EnrollmentStatus = 'Pending' | 'Approved' | 'Rejected';
export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Free';

export interface Enrollment {
  id: string;
  courseId: string;
  courseTitle: string;
  userId: string;
  studentName: string;
  studentContact: string;
  paymentMethod: PaymentMethod;
  senderNumber: string;
  trxId: string;
  amountBdt: number;
  status: EnrollmentStatus;
  createdAt: string;
  reviewedAt?: string;
  certificateCode?: string;
  couponCode?: string;
  discountBdt?: number;
}

export interface UserProgressMap {
  [userId: string]: {
    [courseId: string]: string[];
  };
}

export interface UserFavoritesMap {
  [userId: string]: string[];
}

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  pageTitle: string;
  metaDescription: string;
  certificatePrefix: string;
  announcementText: string;
  announcementVisible: boolean;
  heroBadge: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroMetric1Value: string;
  heroMetric1Label: string;
  heroMetric2Value: string;
  heroMetric2Label: string;
  heroMetric3Value: string;
  heroMetric3Label: string;
  heroPreviewCourseTitle: string;
  heroPreviewInstructor: string;
  catalogTitle: string;
  catalogSubtitle: string;
  footerText: string;
  supportEmail: string;
  supportPhone: string;
  officeAddress: string;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  updatedAt?: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export type DiscountType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  discountType: DiscountType;
  value: number;
  active: boolean;
  usageCount: number;
  maxUses?: number;
  note: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  target: string;
  detail: string;
  timestamp: string;
}

export type OfflinePaymentMethod = 'Cash' | 'bKash' | 'Nagad' | 'Rocket';
export type OfflinePaymentStatus = 'Pending' | 'Verified' | 'Rejected';

export interface OfflineStudent {
  id: string;
  rollNo: string;
  name: string;
  phone: string;
  guardianPhone: string;
  batchName: string;
  monthlyFeeBdt: number;
  active: boolean;
  joinedAt: string;
}

export interface OfflineMonthlyPayment {
  id: string;
  studentId: string;
  submittedByUid?: string;
  rollNo: string;
  studentName: string;
  phone: string;
  batchName: string;
  billingMonth: string; // YYYY-MM
  amountBdt: number;
  paymentMethod: OfflinePaymentMethod;
  trxIdOrReceipt: string;
  status: OfflinePaymentStatus;
  submittedAt: string;
  verifiedAt?: string;
  note?: string;
}

export interface OfflineLookupEntry {
  studentId: string;
  rollNo: string;
  displayName: string;
  batchName: string;
  monthlyFeeBdt: number;
  active: boolean;
}

export interface CertificateLookupResult {
  certificateCode: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
  completedCount?: number;
  totalLessons?: number;
}

export interface CourseReview {
  id: string;
  courseId: string;
  userId: string;
  studentName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

