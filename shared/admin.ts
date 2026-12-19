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
  readonly totalReplies: number;
  readonly replies24h: number;
  readonly repliedWishes: number;
}

export interface AdminDailyPoint {
  readonly date: string;
  readonly wishesSent: number;
  readonly newVisitors: number;
  readonly repliesSent: number;
}

export interface AdminWishRow {
  readonly id: string;
  readonly content: string;
  readonly author: string | null;
  readonly status: 'visible' | 'hidden';
  readonly deliveredCount: number;
  readonly replyCount: number;
  readonly reportCount: number;
  readonly isSeed: boolean;
  readonly createdAt: number;
}

export interface AdminReplyRow {
  readonly id: string;
  readonly wishId: string;
  readonly wishContent: string;
  readonly wishAuthor: string | null;
  readonly wishIsSeed: boolean;
  readonly content: string;
  readonly createdAt: number;
}

export interface AdminPagination {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface AdminOverview {
  readonly summary: AdminSummary;
  readonly daily: readonly AdminDailyPoint[];
  readonly wishes: readonly AdminWishRow[];
  readonly wishesPagination: AdminPagination;
  readonly replies: readonly AdminReplyRow[];
  readonly repliesPagination: AdminPagination;
  readonly generatedAt: number;
}

export interface AdminWishRepliesDetail {
  readonly wish: {
    readonly id: string;
    readonly content: string;
    readonly author: string | null;
    readonly isSeed: boolean;
    readonly createdAt: number;
  };
  readonly replies: readonly {
    readonly id: string;
    readonly content: string;
    readonly createdAt: number;
  }[];
}
