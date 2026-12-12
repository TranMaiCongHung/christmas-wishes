# Trạm Thư Giáng Sinh

Cây thông Noel 3D (three.js) render trực tiếp bằng WebGL, có hậu kỳ bloom (EffectComposer + UnrealBloomPass) để ngôi sao, bóng đèn, dây đèn và vòng mandala toả sáng.

Hiệu ứng cuộn trang: khi cuộn xuống, camera tiến lại gần cây và cây dịch sang bên trái (màn dọc thì dịch lên trên), đồng thời lời chúc hiện dần ở bên phải (màn dọc: phía dưới).

## Cài đặt và chạy

```bash
npm install
npm run dev       # chạy dev server (chỉ giao diện, không có API lời chúc)
npm run build     # kiểm tra kiểu + build production
npm run preview   # xem bản build
npm run lint      # ESLint (không cho phép warning)
npm test          # Vitest: đếm ngược, kiểm duyệt, API trên SQL thật, cache lời chúc
npm run format    # Prettier
```

## Lời chúc qua query string

```
http://localhost:5173/?to=An&msg=Merry+Christmas
```

- `to`: tên người nhận (hiện "Gửi An")
- `msg`: lời chúc
- Không có tham số thì dùng tiêu đề và lời chúc mặc định. Mỗi giá trị được cắt tối đa 60 ký tự.

## Cấu trúc thư mục

```
src/
├── main.ts              # điểm vào, chỉ nối các phần với nhau
├── config/constants.ts  # toàn bộ hằng số: màu, palette, số lượng, tốc độ, kích thước, bloom, camera cuộn...
├── core/                # Renderer (WebGL + bloom + camera), ScrollProgress (tiến trình cuộn), Loop
├── scene/               # createScene, lights, objects/ (Tree, Star, Ornaments, Garland, Gifts, GroundRing, Starfield, Snow)
├── ui/                  # Hero, Greeting, Controls, Countdown, WishPanel (nhận/gửi lời chúc), LetterSheet (tờ thư), Stats (bảng số liệu)...
├── api/                 # gọi API lời chúc
├── wishes/              # mỗi ngày một lời chúc, mã trình duyệt, localStorage an toàn
├── utils/               # math, countdown
├── types/index.ts       # kiểu dùng chung (SceneObject, Palette, các config)
└── styles/              # reset.css, main.css, wishes.css, hero.css, stats.css
shared/                  # giới hạn, chuẩn hoá văn bản, kiểu SiteStats; dùng chung client + server
server/                  # logic API (handlers, kiểm duyệt, băm IP, Turnstile)
functions/api/           # wishes/ và stats/: route Cloudflare Pages Functions (chỉ nối tới server/)
migrations/              # schema D1 và 40 lời chúc mẫu
tests/                   # client/ và server/
```

## Đếm ngược và lời chúc từ người lạ

- Đếm ngược tới 00:00 ngày 25/12 theo giờ máy khách; ngày 25-26/12 hiện "Giáng sinh vui vẻ!", từ 27/12 đếm cho năm sau.
- Mỗi trình duyệt nhận một lời chúc mỗi ngày (lưu trong localStorage).
- Nhận và gửi lời chúc mở thành một tờ thư ngay dưới hai nút (không còn hộp thoại): Esc hoặc nút × để đóng, mở tờ này thì tờ kia đóng.
- Bảng số liệu ở góc trái dưới: số người đang ở trang, số lời chúc trong hộp thư và số lá thư đã được mở. Ẩn nếu chưa gọi được API.
- Mỗi IP gửi tối đa 5 lời chúc mỗi giờ; đủ 3 IP khác nhau báo cáo thì lời chúc tự ẩn.
- Máy chủ không lưu IP gốc (chỉ HMAC-SHA256) và chỉ lưu hash của mã trình duyệt.
- Bộ lọc chặn từ tục, lời lăng mạ, liên kết, số điện thoại và nội dung liên quan pháp luật hoặc quảng cáo (ma túy, cờ bạc, vũ khí, khiêu dâm, lừa đảo, spam liên hệ, kích động chính trị), kể cả khi viết không dấu hoặc đổi chữ kiểu leetspeak. Đây vẫn chỉ là lớp chặn cơ bản, thỉnh thoảng vẫn nên xem lại dữ liệu.

### API

| Method và đường dẫn           | Ghi chú                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| `GET /api/wishes/random`      | `{ wish: { id, content, author } \| null }`, không trả lời chúc của mình |
| `POST /api/wishes`            | JSON `{ content, author?, turnstileToken? }`, trả 201                    |
| `POST /api/wishes/:id/report` | Mỗi IP tính một lần cho mỗi lời chúc                                     |
| `POST /api/stats/heartbeat`   | `{ online, wishes, delivered }`; bảng số liệu gọi mỗi 30 giây            |

Cả bốn đều cần header `X-Client-Id` (UUID v4) và secret `IP_HASH_SALT` (thiếu thì trả 500).

Heartbeat chỉ lưu hash của mã trình duyệt và IP trong bảng `presence`; dòng quá 75 giây không có heartbeat bị xoá.
Mỗi IP tính tối đa 5 người online để không bơm số bằng nhiều mã trình duyệt.

## Chạy local (kèm API)

```bash
npm install
cp .dev.vars.example .dev.vars   # PowerShell: Copy-Item .dev.vars.example .dev.vars
# Mở .dev.vars và điền IP_HASH_SALT bằng một chuỗi ngẫu nhiên bất kỳ.
npm run db:local                 # tạo bảng và dữ liệu mẫu trong .wrangler/
npm run dev:full                 # build + wrangler pages dev, mở http://localhost:8788
```

## Deploy lên Cloudflare Pages + D1

1. Đăng nhập: `npx wrangler login`
2. Tạo database: `npx wrangler d1 create christmas-wishes`, rồi dán `database_id` được in ra vào `wrangler.toml`
   (thay chuỗi toàn số 0). Nếu lệnh đề nghị tự thêm cấu hình vào file thì chọn không, để tránh trùng khối D1.
3. Áp migration lên database thật: `npx wrangler d1 migrations apply christmas-wishes --remote`
4. Tạo project Pages (lần đầu): `npx wrangler pages project create ascii-christmas-tree --production-branch main`
5. Đặt secret băm IP (nhập chuỗi ngẫu nhiên dài, ví dụ kết quả của
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`):
   `npx wrangler pages secret put IP_HASH_SALT`
6. (Tuỳ chọn) Bật Turnstile: tạo widget trong dashboard Cloudflare (mục Turnstile, thêm domain của bạn), rồi
   - `npx wrangler pages secret put TURNSTILE_SECRET`
   - tạo file `.env.production.local` chứa `VITE_TURNSTILE_SITE_KEY=<site key>` **trước khi** build.

   Phải đặt cả hai: chỉ có secret thì mọi lời chúc gửi lên đều bị từ chối.

7. Deploy: `npm run build` rồi `npx wrangler pages deploy --branch main`

Nếu nối Pages với Git để Cloudflare tự build thì dùng build command `npm run build`, output `dist`, và khai báo
`VITE_TURNSTILE_SITE_KEY` trong biến môi trường build.

## Ẩn hoặc xoá một lời chúc xấu

Thêm `--remote` để thao tác trên database thật (dùng `--local` khi thử ở máy).

```bash
# Xem các lời chúc mới nhất và những lời bị báo cáo
npx wrangler d1 execute christmas-wishes --remote --command "SELECT id, content, author, status, report_count FROM wishes ORDER BY report_count DESC, created_at DESC LIMIT 50"

# Ẩn
npx wrangler d1 execute christmas-wishes --remote --command "UPDATE wishes SET status = 'hidden' WHERE id = 'ID_CAN_AN'"

# Xoá hẳn (báo cáo liên quan bị xoá theo)
npx wrangler d1 execute christmas-wishes --remote --command "DELETE FROM wishes WHERE id = 'ID_CAN_XOA'"

# Khôi phục lời chúc bị báo cáo oan (xoá luôn báo cáo cũ để không bị ẩn lại ngay)
npx wrangler d1 execute christmas-wishes --remote --command "DELETE FROM reports WHERE wish_id = 'ID'; UPDATE wishes SET status = 'visible', report_count = 0 WHERE id = 'ID'"
```

## Thêm một vật thể 3D mới

1. Tạo `src/scene/objects/TenMoi.ts`: class `implements SceneObject` (có `object3d`, `update(delta)`, `dispose()` và tuỳ chọn `setPalette`). `dispose()` phải giải phóng geometry/material/texture đã tạo và gỡ khỏi parent.
2. Thêm kiểu config vào `src/types/index.ts` (và vào `SceneConfig`), thêm giá trị mặc định vào `SCENE_CONFIG` trong `src/config/constants.ts`.
3. Đăng ký trong `src/scene/createScene.ts`: khởi tạo object, thêm vào `treeParts` (xoay cùng cây) hoặc `independent` (đứng riêng).
