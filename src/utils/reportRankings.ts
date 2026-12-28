import { LEADERBOARD_DEPARTMENTS, normalizeDepartmentKey } from '../constants';
import type { CampusReport, UserProfile } from '../types';

export interface StudentReportRankingRow {
  uid: string;
  rank: number;
  name: string;
  rollNumber: string;
  department: string;
  year: string;
  section: string;
  blocked: boolean;
  validSolved: number;
  validOpen: number;
  validTotal: number;
  fakeCount: number;
  successRate: number;
  avgRating: number | null;
  ratingCount: number;
}

export interface BranchReportStatRow {
  branch: string;
  rank: number;
  validSolved: number;
  validOpen: number;
  validTotal: number;
  fakeCount: number;
  successRate: number;
}

export function isValidReport(report: CampusReport): boolean {
  return !report.fakeReportConfirmed;
}

export function isSuccessfulSolvedReport(report: CampusReport): boolean {
  return report.status === 'Resolved' && !report.fakeReportConfirmed;
}

export function computeStudentReportRankings(
  reports: CampusReport[],
  users: UserProfile[],
): StudentReportRankingRow[] {
  const userByUid = new Map<string, UserProfile>();
  for (const u of users) {
    userByUid.set(u.uid, u);
  }

  const buckets = new Map<
    string,
    {
      uid: string;
      name: string;
      rollNumber: string;
      department: string;
      year: string;
      section: string;
      blocked: boolean;
      validSolved: number;
      validOpen: number;
      validTotal: number;
      fakeCount: number;
      ratingSum: number;
      ratingCount: number;
    }
  >();

  for (const r of reports) {
    const uid = r.userId;
    if (!uid) continue;

    let entry = buckets.get(uid);
    if (!entry) {
      const profile = userByUid.get(uid);
      entry = {
        uid,
        name: profile?.name || r.reporterName || 'Student',
        rollNumber: profile?.rollNumber || '',
        department: normalizeDepartmentKey(profile?.department || r.department || 'Other'),
        year: profile?.year || r.year || '',
        section: profile?.section || r.section || '',
        blocked: Boolean(profile?.blocked),
        validSolved: 0,
        validOpen: 0,
        validTotal: 0,
        fakeCount: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      buckets.set(uid, entry);
    }

    if (r.fakeReportConfirmed) {
      entry.fakeCount += 1;
    } else {
      entry.validTotal += 1;
      if (r.status === 'Resolved') {
        entry.validSolved += 1;
      } else {
        entry.validOpen += 1;
      }
      if (typeof r.reportRating === 'number' && Number.isFinite(r.reportRating)) {
        entry.ratingSum += r.reportRating;
        entry.ratingCount += 1;
      }
    }
  }

  const sorted = Array.from(buckets.values())
    .map((b) => ({
      uid: b.uid,
      name: b.name,
      rollNumber: b.rollNumber,
      department: b.department,
      year: b.year,
      section: b.section,
      blocked: b.blocked,
      validSolved: b.validSolved,
      validOpen: b.validOpen,
      validTotal: b.validTotal,
      fakeCount: b.fakeCount,
      successRate: b.validTotal > 0 ? Math.round((b.validSolved / b.validTotal) * 100) : 0,
      avgRating: b.ratingCount > 0 ? Math.round((b.ratingSum / b.ratingCount) * 10) / 10 : null,
      ratingCount: b.ratingCount,
    }))
    .sort(
      (a, b) =>
        b.validSolved - a.validSolved ||
        b.validTotal - a.validTotal ||
        (b.avgRating ?? -1) - (a.avgRating ?? -1) ||
        a.name.localeCompare(b.name),
    );

  // Standard competition ranking (1, 1, 3) based on valid solved report count.
  let prevSolved: number | null = null;
  let currentRank = 0;
  return sorted.map((row, idx) => {
    if (prevSolved === null || row.validSolved !== prevSolved) {
      currentRank = idx + 1;
      prevSolved = row.validSolved;
    }
    return {
      ...row,
      rank: currentRank,
    };
  });
}

export function computeBranchReportStats(reports: CampusReport[]): BranchReportStatRow[] {
  const knownBranches = new Set<string>(LEADERBOARD_DEPARTMENTS);
  const buckets = new Map<
    string,
    { branch: string; validSolved: number; validOpen: number; validTotal: number; fakeCount: number }
  >();

  for (const branch of LEADERBOARD_DEPARTMENTS) {
    buckets.set(branch, { branch, validSolved: 0, validOpen: 0, validTotal: 0, fakeCount: 0 });
  }

  for (const r of reports) {
    const dept = normalizeDepartmentKey(r.department || 'Other');
    const key = knownBranches.has(dept) ? dept : 'Other';
    let b = buckets.get(key);
    if (!b) {
      b = { branch: key, validSolved: 0, validOpen: 0, validTotal: 0, fakeCount: 0 };
      buckets.set(key, b);
    }

    if (r.fakeReportConfirmed) {
      b.fakeCount += 1;
    } else {
      b.validTotal += 1;
      if (r.status === 'Resolved') {
        b.validSolved += 1;
      } else {
        b.validOpen += 1;
      }
    }
  }

  const sorted = Array.from(buckets.values())
    .map((b) => ({
      ...b,
      successRate: b.validTotal > 0 ? Math.round((b.validSolved / b.validTotal) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.validSolved - a.validSolved ||
        b.validTotal - a.validTotal ||
        a.branch.localeCompare(b.branch),
    );

  let prevSolved: number | null = null;
  let currentRank = 0;
  return sorted.map((row, idx) => {
    if (prevSolved === null || row.validSolved !== prevSolved) {
      currentRank = idx + 1;
      prevSolved = row.validSolved;
    }
    return {
      ...row,
      rank: currentRank,
    };
  });
}
