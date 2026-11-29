/**
 * Firestore Security Rules Verification Spec (Dirty Dozen Adversarial Suite)
 * Run with Firebase Emulator Suite (@firebase/rules-unit-testing) when testing rules locally.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'dd-01',
    description: 'Unauthenticated user tries to overwrite config/siteSettings',
    collectionPath: 'config/siteSettings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-02',
    description: 'Unverified email spoofing admin email writes to courses',
    collectionPath: 'courses/course-spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-03',
    description: 'Student elevates own /users/{uid} role to admin',
    collectionPath: 'users/student-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-04',
    description: 'Student creates paid enrollment pre-approved (status: Approved)',
    collectionPath: 'enrollments/enr-cheat',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-05',
    description: 'Student reads another student enrollment record',
    collectionPath: 'enrollments/enr-other',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-06',
    description: 'Student executes blanket list query on /enrollments without userId filter',
    collectionPath: 'enrollments',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-07',
    description: 'Student injects shadow field isVerified: true into enrollment create',
    collectionPath: 'enrollments/enr-shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-08',
    description: 'Student updates approved enrollment amountBdt to 0',
    collectionPath: 'enrollments/enr-approved',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-09',
    description: 'Non-admin reads /offlineStudents PII collection',
    collectionPath: 'offlineStudents',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-10',
    description: 'Student submits offline payment with status: Verified',
    collectionPath: 'offlinePayments/off-cheat',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-11',
    description: 'Invalid oversized or special-character document ID on /courses',
    collectionPath: 'courses/bad id with spaces$$$',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'dd-12',
    description: 'Student writes to /admins/{uid} or /auditLogs/{id}',
    collectionPath: 'admins/student-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
];
