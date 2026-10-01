# ✧ Lâu Đài Phép Thuật — dành tặng công chúa Minh Thư

Một trang web HTML/JS thuần (không framework, không thư viện, không build step).
Pháp sư mèo Hello Kitty dẫn dắt một màn ảo thuật: bức ảnh chụp của công chúa bị
phân rã thành từng con chữ trong tên nàng, cuốn vào cơn lốc quanh cây đũa phép,
rồi ghép lại thành chính bức chân dung ấy — vẽ hoàn toàn bằng chữ, đủ 24-bit RGB.
Rồi màn diễn chưa dừng ở đó: chữ rơi xuống một lần nữa và dựng lên cô gái trong
tranh, cô tặng công chúa một bó hoa, hai nhân vật đi ra cửa sổ, và pháo hoa viết
**HAPPY BIRTHDAY** lên bầu trời đêm. Máy quay tiếp tục bay lên để mở **Chương II:
Sinh nhật giữa những vì sao** — vòng quay hoàng đạo, ký ức Thiên Bình, mưa sao băng
và một lá thư điều ước được lưu thật trên server.

## Chạy thử

Yêu cầu **Node.js 18+**, không cần cài thư viện hay build:

```powershell
node tools/serve.js
# Hoặc: npm start (không cần npm install)
```

- Cả câu chuyện: `http://127.0.0.1:8123/`.
- Mở riêng chương sinh nhật: `http://127.0.0.1:8123/?chapter=birthday`.
- Trong màn cũ cũng có nút **✧ chương sinh nhật** để vào thẳng chương mới.
- Nhạc **Happy Birthday** được tổng hợp bằng Web Audio theo phong cách hộp nhạc,
  không tải MP3 hay gọi dịch vụ bên ngoài. Trình duyệt có thể đợi lần bấm đầu tiên
  mới phát âm thanh. Nút nhạc tắt cả nhạc nền lẫn hiệu ứng.
- `file://` chỉ dành cho xem thử; gửi điều ước cần chạy server ở trên.

## Ảnh và lời nhắn

Đặt đúng **10 ảnh**, `1.jpg` đến `10.jpg`, cạnh `index.html`.
Ảnh trước đây tên `11.jpg` đã được đổi thành **`8.jpg`**, giữ nguyên dữ liệu ảnh.
Mỗi ảnh gắn với một trong 10 điểm sao; không có điểm hay khung ảnh thứ 11.

Mỗi điểm nối mở một ảnh trong khung **landscape 16:9**; ảnh dọc được giữ trọn bằng
`object-fit: contain`, phần nền là bản mờ của chính ảnh đó. Không cắt mất khuôn mặt.
Các lời nhắn hồi tưởng nằm trong `MEMORIES` ở `js/birthday.js`; chỉnh tại đó để thay
lời nhắn chung bằng kỷ niệm riêng của hai người. 10 điểm là minh họa chiếc cân
Thiên Bình, không phải bản đồ thiên văn chính xác.

## Vòng quay 3D và lá thư cuối

- Màn đầu giữ bí mật cung hoàng đạo: không có nhãn hay màu đánh dấu riêng cho
  Thiên Bình. Sau màn nạp phép và vòng quay dừng nhầm, kết quả mới được bật mí.
- Vòng quay là nhiều lớp CSS 3D có bề dày, quả cầu trung tâm và các vòng thiên văn
  nghiêng trong không gian. Chòm sao dùng tọa độ XYZ và phép chiếu phối cảnh;
  các nút chạm đi theo chính tọa độ chiếu, có thể rê chuột để đổi góc nhìn.
  Mã không gian nằm trong `js/birthday-space.js`, không tải engine từ CDN.
- Đủ 12 hình chòm sao minh họa nằm trên vòng quay và cùng xuất hiện khi chuyển
  sang mưa sao băng. Các điểm sáng được giữ nguyên xuyên suốt, không xóa rồi tạo
  lại một đợt hạt khác. Lộ trình ở `js/birthday-sky.js`:
  **0–1,45 s** chuyển từ bản đồ ký ức ra trời sao; **1,7–4,7 s** các đường nối
  tan dần, sao tụ theo đường cong; **4,2 s trở đi** từng ngôi sao tăng tốc thành
  vệt sáng; **7,6 s** lời mời ước xuất hiện khi sao vẫn đang bay.
- Vòng quay tăng và giảm tốc bằng smootherstep; cùng một đồng hồ RAF điều khiển
  các nhịp cảnh. Quỹ đạo tính theo thời gian, không phụ thuộc màn hình 30/60/120 Hz.
  Tạm dừng nhịp khi tab ẩn. Khung sao dùng transform thay vì cập nhật left/top
  mỗi frame; ánh sáng và đuôi sao được vẽ sẵn để tránh tạo gradient liên tục.
- Mưa sao băng dày hơn, có nhiều lớp tốc độ và độ sâu; giới hạn số hạt trên
  điện thoại và giảm chuyển động khi hệ thống bật `prefers-reduced-motion`.
- Chỉ sau khi server xác nhận lưu thành công, Miu mới vung đũa, gấp và niêm phong
  lá thư điều ước, rồi đưa thư cùng những vì sao bay lên trời.
- Cuối cùng là phong thư riêng để công chúa chạm mở. Lời thư đã được biên tập
  nhẹ nhàng, giữ ý lời chúc ban đầu, xưng hô “Gửi Minh Thư”. Nội dung nằm trong
  `PERSONAL_LETTER` ở `js/birthday.js`; các lời ảnh nằm trong `MEMORIES`.

## Hộp thư online · GitHub Pages + Cloudflare

- Trang quà: **https://alter-ego332.github.io/_amhmt/**.
- Hộp thư riêng: **https://amhmt-wishes.minh-thu-magic.workers.dev/admin**.
- API: `POST https://amhmt-wishes.minh-thu-magic.workers.dev/api/wishes`.
- Kiểm tra API/database: `GET /api/health` trên cùng địa chỉ Worker.

Điều ước gửi từ GitHub Pages được lưu trong **Cloudflare D1 → `amhmt-wishes` → bảng
`wishes`**, không nằm trong GitHub hay file JSONL trên máy. Backend vẫn nhận thư khi
máy tính tắt. Mở trang `/admin`, nhập khóa riêng, bấm **Mở hộp thư**; bấm **Làm mới**
để xem thư vừa gửi. Hộp thư có phân trang, giờ Việt Nam và nút khóa lại.

Khóa quản trị được tạo ngẫu nhiên, lưu riêng ở máy triển khai:

```powershell
notepad .private/online-admin-token.txt
```

Chỉ lấy khóa từ file trên để nhập vào trang quản trị HTTPS; không dán vào GitHub,
chat, URL hoặc `js/site-config.js`. Khóa chỉ giữ trong bộ nhớ tab, không lưu vào
localStorage/cookie. Tải lại trang cần nhập lại. Mất khóa có thể đặt khóa mới qua
Cloudflare → Workers & Pages → `amhmt-wishes` → Settings → Variables and Secrets
→ `ADMIN_TOKEN` (chuỗi ngẫu nhiên ít nhất 32 ký tự); dữ liệu thư vẫn giữ nguyên.

`backend/worker.mjs` xử lý API, `backend/admin.*` là giao diện hộp thư và
`backend/migrations/` chứa schema D1. Worker chỉ trả thành công sau khi D1 xác nhận
ghi. `requestId` duy nhất giúp gửi lại không tạo thư trùng. Mã quản trị là
**Cloudflare Secret**, không ở source/public config. API đọc đòi khóa Bearer;
API ghi cho phép CORS đúng origin `https://alter-ego332.github.io`, không dùng `*`.
CORS không phải xác thực và không phân biệt đường dẫn repo trên cùng origin.
Chống gửi dồn: 20 yêu cầu ghi mới/10 phút/IP, 1000/ngày cho toàn hộp thư. Giới hạn
ngày tính theo UTC; thử lại thư đã lưu vẫn được. Chỉ lưu HMAC IP theo cửa sổ thời
gian trong bảng giới hạn, dọn sau tối đa khoảng một ngày vào lần gửi kế tiếp;
không lưu IP trong thư và không ghi nội dung thư vào log ứng dụng.

### Cập nhật backend

Dùng Node.js **22+** cho Wrangler (Node 18+ vẫn chạy server local không cần npm install):

```powershell
npm.cmd ci
# Chỉ khi chưa đăng nhập Cloudflare:
npx.cmd wrangler login --scopes account:read user:read workers_scripts:write d1:write
npm.cmd run test:cloud
npm.cmd run cloud:migrate
npm.cmd run cloud:deploy
```

`backend/wrangler.jsonc` đã trỏ tới database của dự án này. Không tạo database mới
khi cập nhật. Script `node tools/cloud-secrets.cjs` gửi lại hai khóa từ `.private/`
lên Worker qua stdin (không in khóa), dùng khi thiết lập lại secrets. Khi cần sao lưu,
xuất database vào **thư mục riêng**; không commit bản sao:

```powershell
npx.cmd wrangler d1 export DB --config backend/wrangler.jsonc --remote --output "$PWD/.private/online-wishes-backup.sql"
```

Frontend đọc địa chỉ API công khai từ `js/site-config.js`. Nếu đổi Worker URL phải
cập nhật file này; nếu đổi domain frontend phải cập nhật `ALLOWED_ORIGINS` rồi
deploy Worker. Không cần thêm token quản trị vào frontend. GitHub Pages chỉ host
giao diện; Cloudflare chạy backend/database độc lập. Deploy code không xóa D1.

## Lưu và xem điều ước khi chạy local

`POST /api/wishes` nhận JSON `{ requestId, name, wish }`. Server kiểm tra dữ liệu,
lưu UTF-8 vào **`.private/wishes.jsonl`** rồi mới trả xác nhận. Gửi lại cùng mã thư
sau mất kết nối không tạo bản sao, kể cả sau khi restart server.

Chạy ngay trên máy server để xem thư (mốc giờ Việt Nam):

```powershell
node tools/read-wishes.js
node tools/read-wishes.js --json
# Terminal thứ hai: thư mới hiện ngay khi server nhận, không in trùng khi gửi lại
node tools/read-wishes.js --watch
# Hoặc: npm run inbox:watch
```

Hộp thư không có URL đọc công khai. `.private/` được bỏ qua bởi Git và không được
static server phục vụ. Form nói rõ điều ước sẽ được gửi đến người chuẩn bị món quà.
Tên tối đa 80 ký tự, điều ước tối đa 2000 ký tự; không lưu IP, cookie hay dữ liệu
theo dõi vào thư. Bản nháp được giữ trong tab qua `sessionStorage` và xóa sau khi
server xác nhận. Mất mạng hoặc lỗi lưu giữ form lại, không hiện màn thành công.

Server đầy đủ nằm ở **`tools/serve.js`**: phục vụ cả giao diện và API, không cần
dịch vụ thứ ba. Giữ tiến trình `npm start` chạy để nhận thư; lệnh xem hộp thư chạy
trong terminal riêng trên cùng máy server. Tắt server không xóa thư đã nhận.
Nếu đặt `WISH_DATA_DIR`, dùng cùng giá trị này cho server và lệnh đọc thư.

**Vận hành:** dùng một tiến trình Node cho một hộp thư; khi triển khai cần ổ đĩa
bền vững và sao lưu `.private/`. Có thể cấu hình `PORT`, `HOST`, `WISH_DATA_DIR`.
`HOST` mặc định là `127.0.0.1`; khi đưa lên host/container đặt `HOST=0.0.0.0`
theo cấu hình hạ tầng, đặt sau HTTPS. `WISH_DATA_DIR` nên trỏ tới thư mục dữ liệu
riêng, ngoài các thư mục public (`css`, `js`, `assets`).

Khi mở `localhost` hoặc `127.0.0.1`, frontend dùng API Node và hộp thư local,
không gửi thư thử lên D1. File `.private/wishes.jsonl` có sẵn không tự chuyển lên
Cloudflare; hai hộp thư được giữ tách biệt. Dữ liệu cũ trên máy giữ nguyên.

## Kiểm thử chương mới

```powershell
node --test tools/test-wishes.js
node --test tools/test-motion.js
node tools/test-birthday.js
node tools/test-birthday.js --story
node tools/test-birthday.js --frames
# So sánh khi tắt tăng tốc đồ họa:
node tools/test-birthday.js --frames --software
```

Kiểm thử trình duyệt cần Node.js 22+ và Microsoft Edge; đường dẫn Edge khác máy
có thể đặt qua `EDGE_PATH`. Chạy headless, dùng hồ sơ và hộp thư riêng trong
`.test-data/`, tự dọn sau khi chạy; không ghi điều ước giả vào hộp thư thật.
Ảnh kiểm chứng nằm ở `.shots/birthday-*.png`.
`--frames` đo riêng desktop 1440×1000 và viewport mobile 390×844, không chụp ảnh
trong lúc đo. Báo cáo `.shots/birthday-frame-report.json` gồm từng frame, FPS trung
bình theo cảnh, khoảng cách frame p50/p95/p99, thời gian JS+canvas p95 và số khoảng
trễ trên 34 ms. Mặc định dùng tăng tốc đồ họa của Edge; `--software` tắt GPU để
kiểm tra thêm tình huống máy yếu. Viewport mobile không phải điện thoại thật và
headless không bảo đảm FPS trên mọi thiết bị. Bật `?chapter=birthday&profile=frames` để xem `MK.Birthday.frameStats` trên
trình duyệt của mình. Bình thường không thu thập số đo này và không gửi nó lên server.
Ba ảnh `birthday-transition-01-zodiac.png`, `02-gather.png`, `03-release.png` ghi
các nhịp chính. Kiểm thử toán học kiểm tra liên tục ở các điểm nối quỹ đạo.
`--story` kiểm tra thêm đường đi từ cổng cũ, encore và pháo hoa đến chương mới.
`tools/shot.js` là script chụp màn cũ, vẫn giữ các mốc credits của phiên bản trước.

**Về font.** Bức tranh chữ phụ thuộc vào font monospace của máy người xem.
Chuỗi font giờ ưu tiên đúng một họ cho mỗi hệ: `Consolas` (Windows) ·
`Menlo` (macOS) · `DejaVu / Liberation Mono` (Linux) · `Roboto Mono` (Android),
tất cả đều cùng độ đậm; `Courier New` chỉ là phương án chót. Quan trọng hơn:
`advanceRatio()` **đo bề rộng thật** của font đã thắng lúc chạy thay vì giả định
`0.60 em`, nên lưới chữ luôn vừa khít dù người xem dùng máy gì. Đo thử: Consolas
`0,550` · Courier New `0,600`, lượng mực chênh nhau chỉ ~3% nên tông tranh gần
như không đổi.

## Màn kịch

| # | Cảnh | Chi tiết |
|---|------|----------|
| 0 | **Console phép thuật** | Terminal CRT hỏi danh tính. Chỉ `Minh Thư` mở được cổng. Nhập sai → lời từ chối khác nhau mỗi lần, gợi ý dần sau lần thứ 3. |
| 1 | **Nhập thành** | Mèo pháp sư bay vào từ mép phải, phòng phép thuật sáng dần lên. |
| 2 | **Lời chào** | Hai câu thoại đầu, kiểu chữ máy đánh chữ. |
| 3 | **Triệu hồi ảnh** | Vòng phép trên sàn, bức ảnh hiện ra qua 14 mức pixel hoá. |
| 4 | **Phép sai** | Vung đũa → ảnh phân rã thành chữ ngay tại chỗ → nổ tung ra khắp màn hình. |
| 5 | **Xin lỗi** | "Ây da da, thần dùng sai phép thuật rồi…" |
| 6 | **Cơn lốc** | Vung đũa lần hai. Chữ bị hút vào xoáy quanh đầu đũa, tâm xoáy bám theo cây đũa theo thời gian thực. |
| 7 | **Ghép hình** | Chữ bắn ra theo đường Bézier cong, lệch pha từ tâm khuôn mặt lan ra ngoài, đáp xuống thành bức chân dung. |
| 8 | **Tưởng là hết** | "Công chúa nghĩ đây là hết ư? Thì xem tiếp nè!" — mèo quăng đũa phép. |
| 9 | **Mưa chữ** | Từng con chữ buông khỏi bức tranh và rơi xuống, chồng thành đống dưới sàn. Số chữ dư ra tan thành đốm sáng. |
| 10 | **Chibi hiện hình** | Chữ bay lên từ dưới chân trở lên, xếp thành hình cô gái, rồi kết tinh thành nhân vật thật lấy từ character sheet. |
| 11 | **Bó hoa** | Cô gái trong tranh triệu hồi bó hoa rồi tặng công chúa. |
| 12 | **Pháo hoa sinh nhật** | Hai nhân vật đi ra cửa sổ. Máy quay tiến vào bầu trời, pháo hoa viết **HAPPY BIRTHDAY**, rồi tiếp tục chuyển lên trời sao. |
| 13 | **Lời mời của vệ sĩ mèo** | Miu mời công chúa bấm nút đánh thức vòng tròn 12 cung hoàng đạo. |
| 14 | **Một nhịp trêu đùa** | Vòng quay dừng nhầm ở Bọ Cạp, nhảy lại Thiên Bình rồi zoom vào đúng cung của công chúa. |
| 15 | **10 miền ký ức 3D** | Chạm từng điểm sao để xem ảnh và lời nhắn; các đường nối sáng dần. Có thể xem lại theo thứ tự bất kỳ, rê chuột để đổi góc nhìn. |
| 16 | **Mưa sao băng** | Khi đủ 10 điểm, các điểm nối và trời sao tụ lại rồi tỏa thành mưa sao băng dày đặc. |
| 17 | **Ước một điều** | Miu mời công chúa nhắm mắt ước. Người xem tự bấm tiếp khi sẵn sàng, không bị đồng hồ thúc giục. |
| 18 | **Lá thư gửi vũ trụ** | Form gửi tên và điều ước về server; có trạng thái đang gửi, lỗi và thử lại. |
| 19 | **Phép thuật gửi thư** | Sau khi lưu thành công, Miu gấp thư, niêm phong và phù phép thư bay cùng các vì sao. |
| 20 | **Lá thư dành riêng cho em** | Chạm mở phong thư để đọc lời chúc riêng, sau đó ngắm lại kỷ niệm hoặc xem lại từ đầu. |

Nút điều khiển màn cũ: âm thanh · bỏ qua · **chương sinh nhật** · so sánh ảnh gốc · **soi tranh** · lưu ảnh PNG · diễn lại.

## Vì sao bản trong cảnh không "nét" bằng text-image.com

Tôi đã đo thẳng trang tham khảo bằng trình duyệt (`node tools/measure-ref.js`):

| | text-image.com | trong cảnh | nút **soi tranh** |
|---|---|---|---|
| Lưới chữ | 350 × 233 = **81.550** | 120 × 138 = **16.560** | 720 × 495 = **356.400** |
| Kích thước vẽ | 1744 × 2338 px | 603 × 829 px | 3600 × 4951 px |
| Ô chữ | 4,98 × 10,03 px | 5,04 × 6,01 px | 5 × 10 px |
| Font | Consolas 9px | Consolas 9px | Consolas 9px |

Con chữ của tôi **không hề nhỏ hơn** — vẫn ~5px mỗi ô, y hệt. Khác biệt duy nhất
là **diện tích**: trang kia là một tấm ảnh 1744×2338 để bạn cuộn và phóng, còn
trong cảnh bức tranh phải chia màn hình với Hello Kitty, căn phòng và hộp thoại,
nên chỉ được 603×829 — bằng **1/11 diện tích**, tức 1/7 số chữ.

Vì thế có nút **🔍 soi tranh**: cùng bức chân dung đó được dựng lại ở
**720 × 495 = 356.400 con chữ** trên khung 3600×4951 px — gấp **4,4 lần** trang
tham khảo, và đó cũng là **trần thật sự**: phần ảnh đã cắt cúp chỉ rộng 743 pixel,
xin thêm cột nữa là bịa ra chi tiết vốn không có trong ảnh gốc.

Ba thứ khác cũng góp phần, đã sửa hết:

- **Font.** Trước dùng Courier New — nét mảnh, ở cỡ 8px thì nhợt đi. Trang tham
  khảo dùng **Consolas**, vốn được thiết kế cho cỡ nhỏ. Đã đổi.
- **Khoảng cách dòng.** Bản trong cảnh nén dòng còn `0.72 em` để không có vệt tối
  — đẹp khi *nhìn như một bức ảnh*. Nhưng ở chế độ soi, chữ cao 9px mà dòng cách
  6px thì các dòng dính vào nhau và không đọc được. Chế độ soi dùng `1.12 em`
  (trang tham khảo: chữ 9px trên dòng 10px). Độ nâng sáng tự bù theo khoảng cách dòng.
- **Thu nhỏ.** Ép trình duyệt co canvas 3600px xuống 700px gây **moiré** nặng vì
  bộ lọc của nó chỉ lấy mẫu 2×2. Viewer tự dựng chuỗi mip-map bằng cách chia đôi
  liên tiếp (box filter thật) rồi vẽ đúng mức cần cho mức zoom hiện tại.

## Cách bức tranh chữ được dựng

1. **Cắt cúp** ảnh gốc về đúng phần chân dung (`CROP` trong `js/main.js`) — ảnh gốc
   phần lớn là nội thất xe hơi, cắt đi thì mỗi con chữ mới rơi vào chỗ đáng giá.
2. **Chữ chạy đúng thứ tự tên.** Ô thứ `i` nhận ký tự thứ `i % 7` của chuỗi
   `minhthu` — quyết định hoàn toàn bởi **vị trí**, không bao giờ bởi độ sáng.
   Nhờ vậy soi vào là đọc được `minhthuminhthuminhthu…` chạy liền mạch từng dòng,
   khắp cả bức. Chữ thường, không dấu, để nét sạch ở cỡ 8px.
3. **Lưới hình chữ nhật khớp tỉ lệ con chữ**: ô rộng `0.60 em`, cao `0.72 em`.
   Chữ monospace cao gấp rưỡi bề ngang, nên lưới vuông sẽ để hở khe ngang và tạo
   vệt tối giữa các dòng. Lưới chữ nhật khiến các con chữ chạm nhau đúng như một
   dòng văn bản thật.
4. **Auto-levels**: đo phân vị 2% và 98,5% độ sáng của toàn lưới rồi kéo giãn ra
   hết dải. Một con chữ chỉ phủ khoảng hai phần năm ô của nó, nên bức tranh không
   bao giờ sáng bằng ảnh gốc — thay vì chống lại điều đó bằng đường cong cố định,
   ta cho chủ thể lên gần trắng và nền chết xuống gần đen. Cách này tự thích ứng
   với bất kỳ ảnh nào bạn thay vào.
5. **Bù mực từng ký tự**: `M` đậm gấp mấy lần `i`. Đo lượng mực thật rồi chỉnh
   sáng ngược lại, nếu không mỗi chữ `M` sẽ thành một vệt đen và mỗi chữ `i` thành
   một lỗ thủng giữa vùng da mặt.
6. **Cắt hẳn khử răng cưa**: viền xám quanh con chữ 8px chính là thứ làm bức tranh
   trông nhoè. Alpha được ép về 0 hoặc 255 → cạnh cứng như pixel-art, khớp với cả
   căn phòng. Mỗi ký tự chỉ cần một khuôn trắng duy nhất; các biến thể màu được
   tô qua `source-in`, nên chỉ có 7 lần đọc pixel thay vì hàng nghìn.
7. **Vẽ**: mỗi ô là một hạt độc lập. Trên màn 1080p bức tranh là lưới **101 × 116 —
   gần 12.000 con chữ**. Glyph được cache theo cặp *(ký tự, màu đã lượng tử hoá)* và
   render ở đúng device-pixel-ratio, nên vẽ 12.000 con chữ chỉ tốn 12.000
   lệnh `drawImage`. Khung tranh được làm tròn về pixel nguyên để không lần blit nào
   bị nội suy lại. Khi tranh đã đứng yên, toàn bộ được nướng thành một ảnh tĩnh —
   60 fps ngay cả khi render bằng phần mềm.

## Frame animation

`js/kitty.js` sinh **100 frame** từ đúng một tấm sprite gốc, chia thành 9 chuỗi:
`idle · float · walk · talk · raise · cast · oops · bow · cheer`.
Mỗi frame được vẽ lại ở lưới gốc 128px với khử răng cưa **tắt**, rồi mới phóng to
theo bội số nguyên — nên xoay và bóp méo vẫn ra pixel vuông vức chứ không nhoè.
Vị trí đầu đũa phép được đo trên ảnh gốc (`0.2726, 0.4151`) và biến đổi theo từng
frame, nên hiệu ứng phép luôn phát ra đúng chỗ.

`js/chibi.js` dùng **character sheet bạn cung cấp**. `tools/sheet-scan.js` tách
tấm 1536×1024 thành 53 thành phần rời (nền đã sẵn trong suốt), `tools/sheet-cut.js`
cắt các tư thế cần dùng, gọt sát mực, chuẩn hoá về cùng chiều cao thân người và
đóng thành một dải 629×214.

Hàng **WALK** và **RUN** trong sheet được vẽ theo tỉ lệ chibi khác hẳn hàng IDLE
(đầu to hơn, thân ngắn hơn) — ghép vào thì nhân vật đổi hình ngay giữa bước chân,
nên tôi chỉ dùng **5 frame IDLE** và **tư thế cầm hoa**; lúc phải băng qua phòng
cô lướt đi với nhịp idle thay vì đổi dáng.

Ngoài ra `js/mosaic.js` dựng thêm 14 frame pixel-hoá từ chính bức ảnh chụp, dùng
cho cảnh ảnh hiện ra từ hư không.

## Chữ đổi hình

Cả hai bức — bức ảnh chụp và nhân vật chibi — dùng **chung một đàn hạt chữ**. Khi
mèo quăng đũa, `switchTo()` trỏ đàn hạt sang tấm thứ hai: mỗi hạt nhận một ô mới,
số hạt dư ra nhận `-1` và lặng lẽ tan biến trên đường rơi. Cả hai lưới được dựng
với **cùng một `fontPx`**, nên con chữ không hề đổi kích thước giữa chừng. Tấm
chibi dựng với cờ `mask` — ô nào trong suốt thì bị loại hẳn, đó là cách một sprite
có nền trong suốt biến thành hình dạng ghép từ chữ.

## Cấu trúc

```
index.html
css/style.css          console CRT, bong bóng thoại, thẻ tên, nút bấm
js/assets.data.js      hai ảnh nguồn nhúng base64  (sinh bởi tools/embed.js)
js/util.js             toán, easing, màu, chuẩn hoá tiếng Việt
js/audio.js            synth WebAudio tự sinh — không có file âm thanh nào
js/terminal.js         màn 0: console hỏi tên
js/room.js             phòng phép thuật pixel, vẽ bằng thuật toán
js/kitty.js            lò đúc frame + bộ điều khiển sprite (mèo phù thuỷ)
js/chibi.js            cô gái trong tranh, cắt từ character sheet
js/mosaic.js           ảnh  ->  lưới chữ có màu
js/particles.js        hệ hạt chữ + các pha diễn
js/fx.js               tia sáng, vòng xung kích, vệt đũa, vòng phép
js/sky.js              bầu trời đêm, bóng lâu đài, pháo hoa xếp chữ
js/dialogue.js         bong bóng thoại kiểu visual-novel
js/main.js             đạo diễn: bố cục, vòng lặp, kịch bản
tools/                 tiện ích dựng asset + bộ test headless
```

## Tiện ích trong `tools/`

| Lệnh | Việc |
|------|------|
| `node tools/prep-kitty.js` | Dựng lại sprite pixel sắc nét từ `assets/kitty-src.png` |
| `node tools/embed.js` | Nhúng lại ảnh vào `js/assets.data.js` |
| `node tools/shot.js` | Chạy trọn màn kịch trong Edge headless, chụp từng cảnh vào `.shots/`, báo mọi lỗi console |
| `node tools/peek.js [rộng] [cao]` | Nhảy thẳng tới bức tranh hoàn thiện — dùng để tinh chỉnh nhanh |
| `node tools/crop.js <ảnh> x y w h [zoom]` | Cắt & phóng to một vùng ảnh để soi |
| `node tools/sheet-scan.js` | Tách character sheet thành các thành phần rời |
| `node tools/sheet-cut.js` | Cắt & đóng gói các tư thế cần dùng |
| `node tools/measure-ref.js [url]` | Đo một trang text-image để đối chiếu thông số |
| `node tools/serve.js [cổng]` | Server tĩnh, để thử đúng điều kiện GitHub Pages |
| `MK_URL=http://... node tools/shot.js` | Chạy bộ test qua HTTP thay vì `file://` |
| `node tools/render.js <file.html> [tên]` | Chụp bất kỳ trang html cục bộ nào |
| `MK_MARKS=9000,17000 node tools/peek.js` | Chụp nhiều mốc thời gian trong màn kết |

`tools/png.js` là bộ giải mã / mã hoá PNG viết tay, không phụ thuộc thư viện ngoài.

## Ghi chú

- Câu thoại giữ **nguyên văn** lời bạn viết, kể cả chữ *"biễu diễn"*. Nếu muốn sửa
  thành *"biểu diễn"*, đổi trong `js/main.js`, hàm `runShow()`.
- Cổng chấp nhận `Minh Thư`, `minh thu`, `MINH THƯ`, `minhthu` — bỏ dấu và bỏ
  khoảng trắng đều được, để nàng không phải vật lộn với bàn phím.
- Tên hiển thị (thoại, thẻ tên) vẫn giữ đủ dấu: **MINH THƯ**. Chỉ riêng chữ dùng
  để vẽ tranh là `minhthu` — chữ thường, không dấu — vì cái mũ của chữ `ư` ở cỡ 8px
  chỉ còn là một chấm mờ, và chữ hoa `M` đậm hơn `i` quá nhiều sẽ làm rỗ mặt tranh.
  Đổi ở dòng `name:` trong `rebuildMosaic()` của `js/main.js`.
- **Bó hoa.** Tư thế trong character sheet chỉ có hoa hồng phấn, nên `patchBouquet()`
  trong `js/chibi.js` vẽ thêm **một bông ly trắng** và **một bông tulip** vào cụm hoa,
  ở đúng độ phân giải của sheet rồi mới phóng lên cùng mọi thứ khác — đủ ba loại như
  đã hẹn. Toạ độ cụm hồng đo bằng `tools/find-bouquet.js`.
- **Tên nhân vật.** Mèo phù thuỷ giờ tên là **Miu Pháp Sư** (trước là "Thần mèo").
- Số lượng con chữ tự co giãn theo kích thước màn hình. Nếu máy yếu, bộ đo khung
  hình sẽ tự hạ mật độ **đúng lúc chữ đang bay tán loạn**, nên không ai thấy.
- Đổi ảnh khác: thay `assets/portrait.jpg`, chạy `node tools/embed.js`, rồi chỉnh
  lại `CROP` trong `js/main.js` cho khớp khuôn mặt.
