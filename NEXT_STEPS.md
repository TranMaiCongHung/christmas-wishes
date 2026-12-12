# Các công đoạn tiếp theo

Tài liệu bàn giao cho agent hoặc người làm tiếp. Viết ngày 12/12/2026. Đọc `README.md` trước để biết cấu trúc, lệnh và API.

## Trạng thái hiện tại

Đã xong và chạy được ở local (`npm run dev:full`, http://localhost:8788). Lint, build và 220 test đều qua.

- **Cảnh 3D:** cây thông three.js có bloom. Vòng sàn đã thu nhỏ (`groundRing.outerRadius = 4`), camera đã kéo gần để cây to hơn (`CAMERA_CONFIG` trong `src/config/constants.ts`).
- **Gợi ý cuộn:** nút "↓ Cuộn xuống" ở góc phải dưới, không khung. Thanh cuộn của trang đã ẩn.
- **Bảng số liệu (góc trái dưới):** số người đang ở trang, số lời chúc trong hộp thư, số lá thư đã được mở.
  - Client: `src/ui/Stats.ts`.
  - API: `POST /api/stats/heartbeat`, gửi mỗi 30 giây; dòng cũ hơn 75 giây bị xoá.
  - Bảng `presence` (migration `0003`). Mỗi IP tính tối đa 5 người.
- **Lời chúc dạng lá thư ngay trong trang:** không dùng pop-up nữa (`src/ui/LetterSheet.ts`, `ReceiveWish.ts`, `SendWish.ts`, CSS trong `src/styles/wishes.css`).
  - Viền sọc kẹo gậy, tem, dấu bưu điện.
  - Nút "Gửi đi" ghim ở đáy thư. Thanh cuộn trong thư đã ẩn.
- **Kiểm duyệt (`server/moderation/`):**
  - Chặn liên kết, số điện thoại, từ tục và xúc phạm (`words.ts`).
  - Chặn nội dung vi phạm pháp luật hoặc quảng cáo (`illegal.ts`, mã lỗi `illegal`), gồm ma túy, cờ bạc, bạo lực, mại dâm, lừa đảo, spam liên hệ và chính trị kích động.
  - Xử lý các kiểu lách: không dấu (`folded.ts`), leetspeak, kéo dài chữ.
  - Biệt danh cũng được kiểm tra.

Chưa làm:
- **Git:** project chưa là git repo.
- **Deploy:** chưa deploy. `database_id` trong `wrangler.toml` vẫn là chuỗi toàn số 0.
- **Turnstile:** chưa bật.
- **Kiểm tra giao diện:** chưa ai xem các thay đổi giao diện gần đây trên trình duyệt thật. Cần xem lá thư, bảng số liệu, màn hình dọc và màn hình ngang thấp.

## Lời chúc lưu ở đâu

- **Local:** Cloudflare D1 giả lập bằng SQLite trong `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite`. Đây chỉ là dữ liệu thử (40 lời mẫu và vài lời gửi lúc test); xoá `.wrangler` là mất.
- **Production:** D1 database `christmas-wishes` trong tài khoản Cloudflare của chủ dự án. Database này chưa được tạo.
- **Các bảng:**
  - `wishes`: lời chúc
  - `reports`: báo cáo
  - `presence`: ai đang online

  Không bảng nào lưu IP gốc, chỉ lưu HMAC-SHA256 của IP và SHA-256 của mã trình duyệt.

## Việc cần làm, theo thứ tự ưu tiên

### 1. Khởi tạo git (làm đầu tiên)

- `git init`, nhánh `main`.
- Kiểm tra `.gitignore` đã có `node_modules`, `dist`, `.dev.vars`, `.wrangler`, `.env*.local`. Hiện đã đủ, nhưng phải kiểm tra lại trước khi commit vì `.dev.vars` chứa secret `IP_HASH_SALT`.
- Chạy `git status` và xác nhận không có `.dev.vars` trong danh sách, rồi mới commit lần đầu.
- Hỏi chủ dự án có muốn đẩy lên GitHub (repo private) không. Không tự tạo repo hay push khi chưa được đồng ý.

### 2. Kiểm tra giao diện trên trình duyệt

Kiểm tra ở các khổ 1920x1080, 1366x768, điện thoại dọc khoảng 390x844 và điện thoại ngang thấp khoảng 844x390:

- [ ] Vòng sàn không bị cắt; ngôi sao trên đỉnh cây không bị cắt.
- [ ] Nút "Cuộn xuống" ở góc phải dưới, không đè lên hàng nút "Xoay"/"Màu".
- [ ] Bảng số liệu góc trái dưới không đè lên nội dung khác. Trên màn dọc, bảng phải ẩn khi lá thư đang mở.
- [ ] Mở thư nhận: thư nằm dưới hai nút, không đè lên đồng hồ đếm ngược, dấu tiếng Việt hiển thị đúng (font Palatino Linotype / Times New Roman).
- [ ] Mở thư gửi: nút "Gửi đi" luôn nhìn thấy. Bấm vào ô viết không hiện khung chữ nhật (chủ dự án yêu cầu bỏ). Gửi thành công thì số liệu cập nhật.
- [ ] Phím Esc đóng thư và trả focus về nút. Dùng Tab vẫn thấy viền focus trên các nút.
- [ ] Bật "giảm chuyển động" (prefers-reduced-motion) thì không còn hoạt ảnh.
- [ ] Cuộn lên đầu trang khi đang mở thư thì thư ẩn đi; cuộn xuống lại thì thư hiện lại.

Nếu chữ chạy qua phía sau nút "Gửi đi" (nút ghim) trông rối, thêm một dải nền màu giấy phía sau nút.

### 3. Deploy lên Cloudflare Pages + D1

Các bước chi tiết ở mục "Deploy lên Cloudflare Pages + D1" trong README. Những bước cần đăng nhập tài khoản thì chủ dự án tự chạy (`npx wrangler login`). Agent không nhập mật khẩu hay token.

1. `npx wrangler d1 create christmas-wishes`, rồi dán `database_id` vào `wrangler.toml`.
2. `npx wrangler d1 migrations apply christmas-wishes --remote`. Cả 3 migration phải được áp, kể cả `0003_presence.sql`; thiếu nó thì bảng số liệu không hiện.
3. `npx wrangler pages project create ascii-christmas-tree --production-branch main`
4. `npx wrangler pages secret put IP_HASH_SALT`, nhập một chuỗi ngẫu nhiên dài. Thiếu secret này thì mọi API trả lỗi 500.
5. `npm run build`, rồi `npx wrangler pages deploy --branch main`.
6. Sau khi deploy, thử trên site thật:
   - nhận thư
   - gửi một lời chúc
   - báo cáo
   - số người online tăng khi mở thêm một trình duyệt khác

### 4. Bật Turnstile chống bot

Làm trước khi chia sẻ link rộng rãi. Hiện chỉ có giới hạn 5 lời chúc mỗi IP mỗi giờ.

- Tạo widget Turnstile trong dashboard Cloudflare, gắn domain của site.
- `npx wrangler pages secret put TURNSTILE_SECRET`
- Tạo `.env.production.local` chứa `VITE_TURNSTILE_SITE_KEY=...` **trước khi** build.
- Phải đặt cả hai. Chỉ có secret thì mọi lời chúc gửi lên đều bị từ chối.
- Kiểm tra widget hiển thị đẹp trên lá thư gửi, vì giấy màu kem nên có thể cần `theme: 'light'`.

### 5. Kiểm duyệt sau khi chạy thật

- Thỉnh thoảng chạy các lệnh SQL trong mục "Ẩn hoặc xoá một lời chúc xấu" của README, nhớ thêm `--remote`.
- Lời chúc bị từ 3 IP khác nhau báo cáo sẽ tự ẩn.
- Khi bổ sung từ cấm:
  - Thêm vào `server/moderation/words.ts`, `illegal.ts` hoặc `folded.ts`.
  - Luôn thêm test chặn **và** test cho phép (lời chúc bình thường gần giống) trong `tests/server/moderation.test.ts`.
  - Danh sách không dấu (`folded.ts`) rất dễ chặn nhầm. Đã phải bỏ "danh de" (trùng "dành để"), "ca cuoc" (trùng "cả cuộc đời") và "nha cai".
- Đang chặn `facebook`, `fb`, `tiktok`, `instagram`. Nếu chủ dự án thấy quá chặt thì gỡ khỏi `illegal.ts`.

### 6. Tuỳ chọn, hỏi chủ dự án trước khi làm

- **Trang quản trị** để xem, ẩn và xoá lời chúc. Phải có xác thực, ví dụ Cloudflare Access; không tự viết đăng nhập bằng mật khẩu đơn giản.
- **Giảm dung lượng JS** (khoảng 650 KB, chủ yếu là three.js): tách chunk bằng dynamic import, hoặc chỉ import các module three cần dùng.
- **Thanh cuộn trang:** hiện đã ẩn hẳn. Nếu muốn hiện lại thì làm thanh mảnh màu vàng.

## Quy ước và lưu ý cho agent

- **Giao tiếp:** chủ dự án dùng tiếng Việt. Văn bản giao diện nằm trong `src/config/constants.ts`, comment trong code bằng tiếng Việt, ngắn gọn.
- **Trước khi báo xong:** chạy `npm run lint` (không cho phép warning), `npm test` và `npm run build`.
- **Server local:**
  - `npm run dev:full` chạy trên bản build, nên sửa frontend xong phải build lại hoặc khởi động lại.
  - Wrangler tự nạp lại khi file trong `server/` hoặc `functions/` đổi, và có lúc chết với lỗi `SQLITE_BUSY` (database is locked). Gặp lỗi này thì chạy lại `npm run dev:full`.
  - Có migration mới thì chạy `npm run db:local` trước.
- **Windows:**
  - Máy không có Python.
  - Gửi tiếng Việt bằng `curl` trong Git Bash qua tham số dòng lệnh sẽ hỏng mã hoá. Ghi payload ra file UTF-8 rồi dùng `--data-binary @file`.
- **Trình duyệt:** máy có hai Chrome đang kết nối với Claude in Chrome, nên phải hỏi chủ dự án dùng cái nào trước khi chụp màn hình.
- **Bảo mật:**
  - Không in hay commit nội dung `.dev.vars`.
  - Không lưu IP gốc.
  - Chỉ dùng `textContent`, không dùng `innerHTML`, khi hiển thị dữ liệu người dùng.
