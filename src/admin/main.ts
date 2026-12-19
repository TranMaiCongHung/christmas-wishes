import './admin.css';
import type {
  AdminDailyPoint,
  AdminOverview,
  AdminReplyRow,
  AdminWishFilter,
  AdminWishRow,
} from '../../shared/admin';
import type { ApiErrorBody } from '../../shared/wish';

const FILTERS: readonly { id: AdminWishFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'user', label: 'Người dùng gửi' },
  { id: 'reported', label: 'Bị báo cáo' },
  { id: 'hidden', label: 'Đang ẩn' },
  { id: 'seed', label: 'Thư mẫu' },
];

const AUTO_REFRESH_MS = 15_000;

interface State {
  overview: AdminOverview | null;
  filter: AdminWishFilter;
  search: string;
  autoRefresh: boolean;
  error: string;
  busyId: string | null;
}

const state: State = {
  overview: null,
  filter: 'all',
  search: '',
  autoRefresh: true,
  error: '',
  busyId: null,
};

let refreshTimer = 0;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatNumber(n: number): string {
  return n.toLocaleString('vi-VN');
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('vi-VN', {
    hour12: false,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDay(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<{ ok: true; data: T } | { ok: false; status: number; message: string }> {
  try {
    const response = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const body = (await response.json().catch(() => null)) as Partial<ApiErrorBody> | T | null;
    if (!response.ok) {
      const msg = (body as Partial<ApiErrorBody> | null)?.error?.message ?? `Lỗi HTTP ${response.status}`;
      return { ok: false, status: response.status, message: msg };
    }
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, status: 0, message: 'Không thể kết nối tới máy chủ.' };
  }
}

function stopAutoRefresh(): void {
  if (refreshTimer) {
    window.clearInterval(refreshTimer);
    refreshTimer = 0;
  }
}

function startAutoRefresh(root: HTMLElement): void {
  stopAutoRefresh();
  if (!state.autoRefresh) return;
  refreshTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void loadOverview(root, true);
  }, AUTO_REFRESH_MS);
}

function renderLogin(root: HTMLElement, errorMessage = ''): void {
  stopAutoRefresh();
  root.replaceChildren();

  const wrap = el('main', 'login-wrap');
  const card = el('section', 'login-card');
  const title = el('h1', 'login-card__title', '🔒 Quản trị Trạm Thư');
  const desc = el(
    'p',
    'login-card__desc',
    'Nhập mã quản trị (ADMIN_SECRET) để xem thống kê và kiểm duyệt lời chúc.',
  );

  const form = el('form', 'login-form');
  const input = el('input', 'login-input');
  input.type = 'password';
  input.name = 'token';
  input.placeholder = 'Nhập mã quản trị…';
  input.autocomplete = 'current-password';
  input.required = true;

  const errorBox = el('p', 'login-error', errorMessage);
  errorBox.hidden = !errorMessage;

  const submit = el('button', 'btn btn--primary', 'Đăng nhập');
  submit.type = 'submit';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const token = input.value.trim();
    if (!token) return;
    submit.disabled = true;
    errorBox.hidden = true;
    const result = await apiFetch<{ ok: true }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    submit.disabled = false;
    if (!result.ok) {
      errorBox.textContent = result.message;
      errorBox.hidden = false;
      input.select();
      return;
    }
    state.error = '';
    await loadOverview(root);
  });

  form.append(input, errorBox, submit);
  card.append(title, desc, form);
  wrap.append(card);
  root.append(wrap);
  input.focus();
}

function createKpiCard(
  label: string,
  value: string,
  sub: string,
  options: { liveDot?: boolean; alert?: boolean } = {},
): HTMLElement {
  const card = el('article', 'kpi-card');
  const labelEl = el('p', 'kpi-card__label');
  if (options.liveDot) labelEl.append(el('span', 'kpi-card__dot'));
  labelEl.append(document.createTextNode(label));

  const valueEl = el('p', options.alert ? 'kpi-card__value kpi-card__value--alert' : 'kpi-card__value', value);
  const subEl = el('p', 'kpi-card__sub', sub);
  card.append(labelEl, valueEl, subEl);
  return card;
}

function createBarChart(
  title: string,
  points: readonly AdminDailyPoint[],
  pick: (point: AdminDailyPoint) => number,
  green = false,
): HTMLElement {
  const panel = el('section', 'panel');
  panel.append(el('h2', 'panel__title', title));
  const chart = el('div', 'bar-chart');
  const max = Math.max(1, ...points.map(pick));

  for (const point of points) {
    const value = pick(point);
    const col = el('div', 'bar-chart__col');
    const bar = el('div', green ? 'bar-chart__bar bar-chart__bar--green' : 'bar-chart__bar');
    bar.style.height = `${Math.max(4, Math.round((value / max) * 100))}%`;
    bar.title = `${formatShortDay(point.date)}: ${value}`;

    col.append(
      el('span', 'bar-chart__value', formatNumber(value)),
      bar,
      el('span', 'bar-chart__label', formatShortDay(point.date)),
    );
    chart.append(col);
  }

  panel.append(chart);
  return panel;
}

function createWishRow(wish: AdminWishRow, root: HTMLElement): HTMLTableRowElement {
  const tr = el('tr');

  const tdTime = el('td', 'wish-time', formatDateTime(wish.createdAt));
  tdTime.dataset.label = 'Thời gian';

  const tdContent = el('td');
  const contentBox = el('div', 'wish-content', wish.content);
  tdContent.append(contentBox);
  if (wish.author) {
    tdContent.append(el('div', 'wish-author', `— ${wish.author}`));
  }

  const tdStatus = el('td');
  tdStatus.dataset.label = 'Trạng thái';
  tdStatus.append(
    el(
      'span',
      wish.status === 'visible' ? 'badge badge--visible' : 'badge badge--hidden',
      wish.status === 'visible' ? 'Đang hiện' : 'Đang ẩn',
    ),
  );
  if (wish.isSeed) tdStatus.append(el('span', 'badge badge--seed', 'Mẫu'));

  const tdDelivered = el('td', undefined, formatNumber(wish.deliveredCount));
  tdDelivered.dataset.label = 'Đã mở';

  const tdReplies = el('td', undefined, formatNumber(wish.replyCount));
  tdReplies.dataset.label = 'Hồi âm';

  const tdReports = el('td', undefined, formatNumber(wish.reportCount));
  tdReports.dataset.label = 'Báo cáo';

  const tdActions = el('td');
  const actions = el('div', 'row-actions');
  const busy = state.busyId === wish.id;

  const toggleBtn = el(
    'button',
    'btn btn--small',
    wish.status === 'visible' ? 'Ẩn' : 'Hiện lại',
  );
  toggleBtn.type = 'button';
  toggleBtn.disabled = busy;
  toggleBtn.addEventListener('click', () => {
    void mutateWish(root, wish.id, 'PATCH', {
      status: wish.status === 'visible' ? 'hidden' : 'visible',
    });
  });

  const deleteBtn = el('button', 'btn btn--small btn--danger', 'Xoá');
  deleteBtn.type = 'button';
  deleteBtn.disabled = busy;
  deleteBtn.addEventListener('click', () => {
    if (!window.confirm('Bạn có chắc muốn xoá vĩnh viễn lời chúc này?')) return;
    void mutateWish(root, wish.id, 'DELETE');
  });

  actions.append(toggleBtn, deleteBtn);
  tdActions.append(actions);

  tr.append(tdTime, tdContent, tdStatus, tdDelivered, tdReplies, tdReports, tdActions);
  return tr;
}

function createReplyRow(reply: AdminReplyRow, root: HTMLElement): HTMLTableRowElement {
  const tr = el('tr');

  const tdTime = el('td', 'wish-time', formatDateTime(reply.createdAt));
  tdTime.dataset.label = 'Thời gian';

  const tdContent = el('td');
  tdContent.dataset.label = 'Hồi âm';
  tdContent.append(el('div', 'wish-content', reply.content));

  const tdParent = el('td');
  tdParent.dataset.label = 'Trả lời cho';
  const parentBox = el('div', 'reply-parent', reply.wishContent);
  tdParent.append(parentBox);
  const meta = el('div', 'wish-author');
  meta.textContent = reply.wishAuthor ? `— ${reply.wishAuthor}` : '— Ẩn danh';
  if (reply.wishIsSeed) {
    meta.append(el('span', 'badge badge--seed', 'Mẫu'));
  }
  tdParent.append(meta);

  const tdActions = el('td');
  const actions = el('div', 'row-actions');
  const deleteBtn = el('button', 'btn btn--small btn--danger', 'Xoá');
  deleteBtn.type = 'button';
  deleteBtn.disabled = state.busyId === reply.id;
  deleteBtn.addEventListener('click', () => {
    if (!window.confirm('Bạn có chắc muốn xoá vĩnh viễn hồi âm này?')) return;
    void deleteReply(root, reply.id);
  });
  actions.append(deleteBtn);
  tdActions.append(actions);

  tr.append(tdTime, tdContent, tdParent, tdActions);
  return tr;
}

async function deleteReply(root: HTMLElement, id: string): Promise<void> {
  state.busyId = id;
  state.error = '';
  renderDashboard(root);

  const result = await apiFetch<{ ok: true }>(`/api/admin/replies/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  state.busyId = null;
  if (!result.ok) {
    if (result.status === 401) {
      renderLogin(root, result.message);
      return;
    }
    state.error = result.message;
    renderDashboard(root);
    return;
  }
  await loadOverview(root);
}

async function mutateWish(
  root: HTMLElement,
  id: string,
  method: 'PATCH' | 'DELETE',
  body?: Record<string, unknown>,
): Promise<void> {
  state.busyId = id;
  state.error = '';
  renderDashboard(root);

  const result = await apiFetch<{ ok: true }>(`/api/admin/wishes/${encodeURIComponent(id)}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });

  state.busyId = null;
  if (!result.ok) {
    if (result.status === 401) {
      renderLogin(root, result.message);
      return;
    }
    state.error = result.message;
    renderDashboard(root);
    return;
  }
  await loadOverview(root);
}

function renderDashboard(root: HTMLElement): void {
  const data = state.overview;
  if (!data) return;

  const s = data.summary;
  const shell = el('main', 'admin-shell');

  // Top bar
  const topbar = el('header', 'topbar');
  const titleWrap = el('div');
  titleWrap.append(
    el('h1', 'topbar__title', '🎄 Quản trị Trạm Thư Giáng Sinh'),
    el('p', 'topbar__meta', `Cập nhật lần cuối: ${formatDateTime(data.generatedAt)}`),
  );

  const actions = el('div', 'topbar__actions');
  const autoLabel = el('label', 'auto-toggle');
  const autoCheck = el('input');
  autoCheck.type = 'checkbox';
  autoCheck.checked = state.autoRefresh;
  autoCheck.addEventListener('change', () => {
    state.autoRefresh = autoCheck.checked;
    startAutoRefresh(root);
  });
  autoLabel.append(autoCheck, document.createTextNode('Tự làm mới 15s'));

  const refreshBtn = el('button', 'btn', 'Làm mới');
  refreshBtn.type = 'button';
  refreshBtn.addEventListener('click', () => void loadOverview(root));

  const logoutBtn = el('button', 'btn btn--danger', 'Đăng xuất');
  logoutBtn.type = 'button';
  logoutBtn.addEventListener('click', async () => {
    await apiFetch('/api/admin/logout', { method: 'POST' });
    state.overview = null;
    renderLogin(root);
  });

  actions.append(autoLabel, refreshBtn, logoutBtn);
  topbar.append(titleWrap, actions);
  shell.append(topbar);

  if (state.error) {
    shell.append(el('p', 'banner-error', state.error));
  }

  // KPI cards
  const kpiGrid = el('section', 'kpi-grid');
  kpiGrid.append(
    createKpiCard('Đang online', formatNumber(s.online), 'Trong ~2 phút gần nhất', { liveDot: true }),
    createKpiCard(
      'Tổng người truy cập',
      formatNumber(s.totalVisitors),
      `${formatNumber(s.totalVisits)} tổng lượt ghé`,
    ),
    createKpiCard(
      'Truy cập 24h qua',
      formatNumber(s.visitors24h),
      `${formatNumber(s.newVisitors24h)} người mới`,
    ),
    createKpiCard(
      'Thư người dùng gửi',
      formatNumber(s.userWishes),
      `${formatNumber(s.wishes24h)} thư trong 24h qua`,
    ),
    createKpiCard(
      'Tổng hộp thư',
      formatNumber(s.totalWishes),
      `${formatNumber(s.visibleWishes)} hiện · ${formatNumber(s.seedWishes)} mẫu`,
    ),
    createKpiCard(
      'Tổng lượt mở thư',
      formatNumber(s.totalDelivered),
      `${formatNumber(s.openedLastHour)} lượt trong 1 giờ qua`,
    ),
    createKpiCard(
      'Tổng hồi âm',
      formatNumber(s.totalReplies),
      `${formatNumber(s.replies24h)} hồi âm 24h · ${formatNumber(s.repliedWishes)} thư có hồi âm`,
    ),
    createKpiCard(
      'Báo cáo & đang ẩn',
      formatNumber(s.reportedWishes),
      `${formatNumber(s.totalReports)} lượt báo cáo · ${formatNumber(s.hiddenWishes)} thư ẩn`,
      { alert: s.reportedWishes > 0 || s.hiddenWishes > 0 },
    ),
  );
  shell.append(kpiGrid);

  // Charts
  const charts = el('section', 'charts-grid');
  charts.append(
    createBarChart('Thư mới gửi (7 ngày gần nhất)', data.daily, (d) => d.wishesSent),
    createBarChart('Người truy cập mới (7 ngày gần nhất)', data.daily, (d) => d.newVisitors, true),
    createBarChart('Hồi âm mới (7 ngày gần nhất)', data.daily, (d) => d.repliesSent, true),
  );
  shell.append(charts);

  // History panel
  const historyPanel = el('section', 'panel');
  historyPanel.append(
    el('h2', 'panel__title', `Lịch sử lời chúc (${formatNumber(data.wishes.length)} kết quả)`),
  );

  const toolbar = el('div', 'toolbar');
  const pills = el('div', 'filter-pills');
  for (const item of FILTERS) {
    const btn = el(
      'button',
      state.filter === item.id ? 'btn btn--small btn--active' : 'btn btn--small',
      item.label,
    );
    btn.type = 'button';
    btn.addEventListener('click', () => {
      state.filter = item.id;
      void loadOverview(root);
    });
    pills.append(btn);
  }

  const searchForm = el('form', 'search-wrap');
  const searchInput = el('input', 'search-input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Tìm nội dung hoặc biệt danh…';
  searchInput.value = state.search;
  const searchBtn = el('button', 'btn btn--small', 'Tìm');
  searchBtn.type = 'submit';
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.search = searchInput.value.trim();
    void loadOverview(root);
  });
  searchForm.append(searchInput, searchBtn);

  toolbar.append(pills, searchForm);
  historyPanel.append(toolbar);

  if (data.wishes.length === 0) {
    historyPanel.append(el('p', 'empty-state', 'Không có lời chúc nào khớp bộ lọc.'));
  } else {
    const tableWrap = el('div', 'table-wrap');
    const table = el('table', 'wish-table');
    const thead = el('thead');
    const headRow = el('tr');
    for (const col of ['Thời gian', 'Nội dung', 'Trạng thái', 'Đã mở', 'Hồi âm', 'Báo cáo', 'Thao tác']) {
      headRow.append(el('th', undefined, col));
    }
    thead.append(headRow);
    const tbody = el('tbody');
    for (const wish of data.wishes) {
      tbody.append(createWishRow(wish, root));
    }
    table.append(thead, tbody);
    tableWrap.append(table);
    historyPanel.append(tableWrap);
  }

  shell.append(historyPanel);

  // Replies panel
  const repliesPanel = el('section', 'panel panel--spaced');
  repliesPanel.append(
    el('h2', 'panel__title', `Chi tiết hồi âm (${formatNumber(data.replies.length)} kết quả)`),
  );

  if (data.replies.length === 0) {
    repliesPanel.append(el('p', 'empty-state', 'Chưa có hồi âm nào khớp bộ lọc.'));
  } else {
    const replyTableWrap = el('div', 'table-wrap');
    const replyTable = el('table', 'wish-table');
    const replyHead = el('thead');
    const replyHeadRow = el('tr');
    for (const col of ['Thời gian', 'Nội dung hồi âm', 'Trả lời cho thư', 'Thao tác']) {
      replyHeadRow.append(el('th', undefined, col));
    }
    replyHead.append(replyHeadRow);
    const replyBody = el('tbody');
    for (const reply of data.replies) {
      replyBody.append(createReplyRow(reply, root));
    }
    replyTable.append(replyHead, replyBody);
    replyTableWrap.append(replyTable);
    repliesPanel.append(replyTableWrap);
  }

  shell.append(repliesPanel);
  root.replaceChildren(shell);
}

async function loadOverview(root: HTMLElement, silent = false): Promise<void> {
  if (!silent && !state.overview) {
    root.replaceChildren(el('div', 'loading-state', 'Đang tải dữ liệu quản trị…'));
  }
  const params = new URLSearchParams({ filter: state.filter });
  if (state.search) params.set('q', state.search);
  const result = await apiFetch<AdminOverview>(`/api/admin/overview?${params.toString()}`);
  if (!result.ok) {
    if (result.status === 401 || result.status === 503) {
      renderLogin(root, result.status === 503 ? result.message : '');
      return;
    }
    state.error = result.message;
    if (state.overview) renderDashboard(root);
    else renderLogin(root, result.message);
    return;
  }
  state.overview = result.data;
  state.error = '';
  renderDashboard(root);
  startAutoRefresh(root);
}

const root = document.getElementById('admin-app');
if (root) {
  void loadOverview(root);
}
