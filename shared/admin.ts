// Hợp đồng dữ liệu cho trang quản trị, dùng chung giữa client (src/admin/) và server (server/).

export type AdminWishFilter = 'all' | 'user' | 'reported' | 'hidden' | 'seed';

export interface AdminSummary {
  readonly online: number;
  readonly totalVisitors: number;
  readonly totalVisits: number;
  readonly visitors24h: number;
  readonly newVisitors24h: number;
  readonly totalWishes: number;
  readonly visibleWishes: number;
  readonly hiddenWishes: number;
  readonly userWishes: number;
  readonly seedWishes: number;
  readonly wishes24h: number;
  readonly totalDelivered: number;
  readonly openedLastHour: number;
  readonly totalReports: number;
  readonly reportedWishes: number;
}

export interface AdminDailyPoint {
  readonly date: string;
  readonly wishesSent: number;
  readonly newVisitors: number;
}

export interface AdminWishRow {
  readonly id: string;
  readonly content: string;
  readonly author: string | null;
  readonly status: 'visible' | 'hidden';
  readonly deliveredCount: number;
  readonly reportCount: number;
  readonly isSeed: boolean;
  readonly createdAt: number;
}

export interface AdminOverview {
  readonly summary: AdminSummary;
  readonly daily: readonly AdminDailyPoint[];
  readonly wishes: readonly AdminWishRow[];
  readonly generatedAt: number;
}
