# Khu phố 3D (`src/world`)

File bàn giao: đọc file này trước khi làm tiếp phần khu phố 3D.

## Ý tưởng

Portfolio là một khu phố nhỏ low-poly trên đảo bay. Người xem điều khiển chú chó Gnas đi quanh 5 ngôi nhà. Mỗi nhà là một phần của portfolio:

| `id` | Nhà | Nội dung | Bên trong |
|---|---|---|---|
| `home` | Nhà gỗ | About, Skills, CV, sở thích | **đã làm** |
| `maifit` | Phòng tập | MAIFit | **đã làm** |
| `organic` | Cửa hàng | Organic Food | **đã làm** |
| `mesub` | Thư viện | meSub | **đã làm** |
| `contact` | Bưu điện | Contact | **đã làm** |

Bản vũ trụ (`src/space`) và bản 2D (`src/Portfolio.tsx`) phải được giữ nguyên. Bản mặc định chọn bằng `DEFAULT_3D` trong `src/App.tsx`, hiện là `"world"`: vào trang là thấy khu phố. Xem bản vũ trụ ở `/?view=space`, bản 2D ở `/?view=classic`.

Ảnh mẫu nằm trong `docs/world-ref/`: `town.jpg`, `dog.jpg`, `gym.jpg`, `bot.jpg`, `mesub.jpg`, `organic.jpg`, `home.jpg`, `contact.jpg`. Model dựng bằng code theo các ảnh này, không dùng file `.glb`.

## Các file

| File | Việc |
|---|---|
| `places.ts` | Vị trí, hướng cửa, kích thước 5 nhà; kiểu dùng chung cho vật cản và chỗ tương tác |
| `kit.ts` | `Kit` gom nhiều khối nhỏ thành một mesh có màu theo từng mặt; `loft`, `ringY`, `plank` để tạo hình |
| `town.ts` | Đảo, 5 nhà, đường, sông, cây, biển hiệu, màn hình phụ đề ngoài trời |
| `dog.ts` | Chú chó: có gối, khuỷu tay; đi, nhảy, vẫy tay, squat, hít đất, kéo xà, gập bụng (`pose`) |
| `bot.ts` | MBotFit: mặt là canvas, các kiểu `happy`, `think`, `talk`, `cheer` |
| `room.ts` | Kiểu `Room` chung cho mọi phòng: vật cản, chỗ tương tác, góc máy (`Shot`), màn hình canvas (`screen`) |
| `shell.ts` | Khung chung của 4 phòng meSub, Organic, home, contact: sàn, tường trái và sau, màn hình lớn, đèn, cây; mỗi phòng chỉ đổi bảng màu và đồ đạc |
| `sides.ts` | Tường phải, tường trước có cửa và trần của cả 5 phòng; phần nào nằm giữa camera và phòng thì tự ẩn |
| `library.ts` | Phòng meSub: đồ đạc, màn chiếu, bảng thẻ, màn hình bàn học và góc thu âm |
| `libraryData.ts` | Phụ đề, từ nghe sai, thẻ từ vựng, mốc thời gian của giọng đọc, lấy từ repo meSub |
| `LibraryTools.tsx` | Các bảng điều khiển trong phòng meSub |
| `youtube.ts` | Trình phát YouTube (`youtube-nocookie`), chỉ tải khi người xem mở màn chiếu hoặc bảng thẻ |
| `shop.ts`, `shopData.ts`, `ShopTools.tsx` | Phòng Organic Food: đồ đạc, dữ liệu (tên, giá, thuế, phí ship lấy từ dự án thật), bảng điều khiển |
| `study.ts`, `StudyTools.tsx` | Phòng của Sang: bàn, kệ kỹ năng, bằng cấp, sở thích |
| `lofi.ts` | Nhạc lofi tạo bằng WebAudio, không có file nhạc nên không vướng bản quyền |
| `brands.ts` | Logo GitHub và LinkedIn dạng path SVG, lấy từ Simple Icons |
| `post.ts`, `PostTools.tsx` | Bưu điện: hộp thư, hai cổng GitHub và LinkedIn, kệ CV, chuông |
| `gym.ts` | Phòng tập: đồ đạc, vật cản, chỗ tương tác, góc máy, màn hình canvas |
| `gymData.ts` | Số liệu món ăn và câu trả lời của MBotFit, lấy từ repo MAIFit |
| `workout.ts` | Luật đếm rep, giống `docs/modules/workout.md` của MAIFit |
| `engine.ts` | Render, camera, đi lại, va chạm, đổi qua lại giữa khu phố và phòng |
| `keys.ts` | Bàn phím, chạy được cả khi bật Unikey/EVKey |
| `GymTools.tsx` | Các bảng điều khiển trong phòng tập |
| `WorldPortfolio.tsx`, `world.css` | Giao diện React bên ngoài canvas |

## Phòng tập đang có

- **Thảm:** chọn squat hoặc hít đất, giữ Space (hoặc nút) để xuống, thả để lên. Rep chỉ tính khi góc xuống dưới 100° (squat) hay 120° (hít đất) rồi lên trên 150°. Rep hụt có ghi lý do.
- **MBotFit:** 3 câu hỏi có sẵn, trả lời kèm nguồn, có ghi rõ là demo.
- **Quầy ăn:** lấy món bỏ lên cân, chỉnh gam, calo tính bằng code từ số liệu USDA.
- **Tường kiến trúc:** bấm từng ô để đọc lý do chọn công nghệ (dùng `ARCH` trong `src/data.ts`).

## Phòng meSub đang có

- **Màn chiếu:** video mẫu của NASA trên YouTube, đổi giữa song ngữ, tiếng Việt và tiếng gốc. Chỉ 10 câu đầu có bản dịch. Không vẽ gì đè lên trình phát.
- **Bàn học:** 5 gợi ý sửa từ nghe sai, người chơi chọn sửa hay giữ, rồi xem meSub chọn gì.
- **Micro:** 3 đoạn `public/world/voice-*.mp3` tạo bằng chính giọng VieNeu của meSub, chữ đổi màu theo mốc thời gian đo được.
- **Bảng 9 thẻ:** nghe câu trong video rồi gõ từ bị che; từ quên quay lại trong cùng lượt.

## Phòng Organic Food đang có

- **Kệ rau:** 9 sản phẩm với tên và giá thật; bấm vào thùng hoặc nút để bỏ vào giỏ.
- **Quầy:** VAT 8%, ship 25.000đ, miễn phí khi tạm tính trên 500.000đ. QR là hình giả, có chữ DEMO. Quét xong: Payment `SUCCESS`, Invoice `PAID`, Order `PROCESSING`, hóa đơn chạy ra.
- **Kho:** tồn kho trừ ngay khi đặt, hủy thì cộng lại; giao hàng, đã giao, rồi yêu cầu hoàn tiền hoặc đổi hàng.
- **Điện thoại lớn:** ảnh chụp app thật, tải từ README của repo `Organic_Mobile_App` trên GitHub. Đổi tên hoặc xóa ảnh trong repo đó thì phòng này mất ảnh.

## Phòng của Sang đang có

- **Bàn:** giới thiệu, kỳ thực tập ở SaigonLab, CV.
- **Kệ kỹ năng:** 5 khối, mỗi khối là một nhóm trong `SKILL_GROUPS`.
- **Tường bằng cấp:** HUIT, TOEIC.
- **Sở thích:** game, nhạc, tập bodyweight. "Bình Yên" phát bằng trình phát YouTube chính thức (kênh Vũ Official), chỉ tải khi bấm. Nhạc chỉ kêu khi người xem bấm.

Logo game trong `public/world/games/` gồm 4 icon do Gnas gửi (Roblox, Arena of Valor, League of Legends, Teamfight Tactics) và logo Valorant từ Wikimedia Commons (`Valorant logo - pink color version.svg`). Logo Valorant đã có tên nên không ghi chữ bên dưới. Đây là nhãn hiệu của các hãng game.

## Bưu điện đang có

- **Hộp thư:** viết thư rồi mở app email của người xem (`mailto:`); trang web không tự gửi gì.
- **Hai cổng:** GitHub, LinkedIn. **Kệ:** CV. **Chuông:** email và số điện thoại.

## Việc tiếp theo

1. Thử trên laptop và điện thoại thật. Đến giờ mới chỉ chạy trên máy ảo không có card đồ họa, và Unikey mới chỉ được giả lập.
2. Đã đổi `DEFAULT_3D` sang `"world"` (28/12/2026).

Thêm một phòng: viết hàm trả về `Room` (xem `library.ts`), thêm `id` vào `RoomId` và `enterRoom` trong `engine.ts`, rồi thêm bảng điều khiển React.

## Quy tắc

- Chữ trên web bằng tiếng Anh. Mỗi phòng tối đa 4 chỗ tương tác.
- Thứ gì là mô phỏng thì ghi rõ là demo. Số liệu và câu trả lời phải lấy từ dự án thật, không tự bịa.
- Luôn giữ thanh menu đi thẳng tới từng nhà và nút Résumé cho người xem vội.
- MAIFit đã tắt server từ đầu 12/2026: không ghi "live" hay "in production".
- Commit theo Conventional Commits (`feat:`, `fix:`, `docs:`…).
- Trước khi commit: `npx tsc -b`, `npm run lint`, `npm run build`.

## Lưu ý kỹ thuật

- Chú chó cao khoảng 2 đơn vị, nhìn về +z, chân ở y = 0.
- Class CSS trong `world.css` có tiền tố `w-` hoặc `at-`. Đừng dùng tên trần như `organic`, `contact`: chúng trùng với `index.css`.
- Trong phòng, camera xoay đủ 360 độ quanh chú chó và dừng lại trước tường, trần, đồ cao (`circles` có `h`). Góc máy của `Shot` được phép đứng ngoài phòng.
- Phụ đề của màn chiếu là chữ HTML đặt lên hai thanh dưới video, và canvas không trong suốt. Trên máy của Sang, trình duyệt bỏ không vẽ phần canvas ngay dưới video, nên nền trang lộ ra thành mảng nhạt. `engine.backdrop()` đặt một ảnh chụp cùng góc nhìn ở phía sau canvas để chỗ bị bỏ vẫn hiện đúng bức tường.
- Unikey nuốt phím thật và gửi ký tự khác không có `code` (`w` thành `ư`). Logic đoán lại phím nằm trong `keys.ts`.
- Thêm `#debug` vào địa chỉ để dùng `window.__world` trong console (`stats()`, `open(id)`, `enterRoom(id)`, `use(id)`).
