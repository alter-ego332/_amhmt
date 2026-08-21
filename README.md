# ✧ Lâu Đài Phép Thuật — dành tặng công chúa Minh Thư

Một trang web HTML/JS thuần (không framework, không thư viện, không build step).
Pháp sư mèo Hello Kitty dẫn dắt một màn ảo thuật: bức ảnh chụp của công chúa bị
phân rã thành từng con chữ trong tên nàng, cuốn vào cơn lốc quanh cây đũa phép,
rồi ghép lại thành chính bức chân dung ấy — vẽ hoàn toàn bằng chữ, đủ 24-bit RGB.
Rồi màn diễn chưa dừng ở đó: chữ rơi xuống một lần nữa và dựng lên cô gái trong
tranh, cô tặng công chúa một bó hoa, hai nhân vật đi ra cửa sổ, và pháo hoa viết
**THE END** lên bầu trời đêm.

## Chạy thử

Mở thẳng `index.html` bằng trình duyệt. **Không cần server.**
Hai ảnh nguồn được nhúng sẵn dưới dạng data-URI trong `js/assets.data.js`, nên
canvas không bị "tainted" và nút *lưu ảnh* vẫn hoạt động khi chạy từ `file://`.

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
| 12 | **THE END** | Hai nhân vật cùng đi ra cửa sổ lâu đài. Máy quay đẩy vào ô cửa, cảnh chuyển ra bầu trời đêm, pháo hoa bay lên xếp thành chữ **THE END**. |
| 13 | **Credit** | Bảng credit cuộn lên trên nền pháo hoa: ý tưởng · kịch bản · thực hiện **Minh Quy — aka ruathu2**; hình ảnh đại diện **Công chúa Minh Thư**; dẫn chuyện **Miu Pháp Sư**. Chạm vào để cuộn nhanh. |
| 14 | **After credit** | *"Hẹn gặp lại người ở show biểu diễn sắp tới — vào sinh nhật của người."* · **COMING SOON** |

Nút điều khiển ở góc phải trên: âm thanh · bỏ qua · so sánh ảnh gốc · **soi tranh** · lưu ảnh PNG · diễn lại.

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
