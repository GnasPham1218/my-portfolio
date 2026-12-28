# Khu phố 3D (`src/world`)

File bàn giao: đọc file này trước khi làm tiếp phần khu phố 3D.

## Ý tưởng

Portfolio là một khu phố nhỏ low-poly trên đảo bay. Người xem điều khiển chú chó Gnas đi quanh 5 ngôi nhà. Mỗi nhà là một phần của portfolio:

| `id` | Nhà | Nội dung | Bên trong |
|---|---|---|---|
| `home` | Nhà gỗ | About, Skills, CV | chưa làm |
| `maifit` | Phòng tập | MAIFit | **đã làm** |
| `organic` | Cửa hàng | Organic Food | chưa làm |
| `mesub` | Thư viện | meSub | **làm tiếp theo** |
| `contact` | Bưu điện | Contact | không cần vào trong |

Bản vũ trụ (`src/space`) và bản 2D (`src/Portfolio.tsx`) phải được giữ nguyên. Bản mặc định chọn bằng `DEFAULT_3D` trong `src/App.tsx`, hiện là `"space"`. Xem khu phố: `npm run dev`, mở `/?view=world`.

Ảnh mẫu nằm trong `docs/world-ref/`: `town.jpg`, `dog.jpg`, `gym.jpg`, `bot.jpg`. Model dựng bằng code theo các ảnh này, không dùng file `.glb`.

## Các file

| File | Việc |
|---|---|
| `places.ts` | Vị trí, hướng cửa, kích thước 5 nhà; kiểu dùng chung cho vật cản và chỗ tương tác |
| `kit.ts` | `Kit` gom nhiều khối nhỏ thành một mesh có màu theo từng mặt; `loft`, `ringY`, `plank` để tạo hình |
| `town.ts` | Đảo, 5 nhà, đường, sông, cây, biển hiệu, màn hình phụ đề ngoài trời |
| `dog.ts` | Chú chó: có gối, khuỷu tay; đi, nhảy, vẫy tay, squat, hít đất (`pose`) |
| `bot.ts` | MBotFit: mặt là canvas, các kiểu `happy`, `think`, `talk`, `cheer` |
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

## Việc tiếp theo

1. **Phòng của meSub** (chờ ảnh mẫu). Bốn chỗ chơi đã chốt:
   - Ghế lười và màn chiếu: xem video mẫu, đổi giữa song ngữ, tiếng Việt và tiếng gốc.
   - Bàn học: AI chỉ ra từ nghe sai trong phụ đề, người chơi chọn sửa hay giữ nguyên.
   - Micro: nghe bản dịch, chữ đổi màu theo từng từ.
   - Bảng 9 thẻ: ôn từ vựng, nghe câu rồi gõ từ bị che.
2. **Cửa hàng Organic Food:** bỏ rau củ vào giỏ, quét QR giả ở quầy, đơn đổi sang "đã thanh toán" và in hóa đơn; kho hàng; điện thoại lớn chiếu app mobile.
3. **Nhà About me:** kệ kỹ năng, bằng HUIT, TOEIC, bàn có CV, góc kể về kỳ thực tập.
4. Thử trên laptop và điện thoại thật. Đến giờ mới chỉ chạy trên máy ảo không có card đồ họa, và Unikey mới chỉ được giả lập.
5. Khi ưng thì đổi `DEFAULT_3D` sang `"world"`.

Để thêm phòng thứ hai, nên tách phần đang viết riêng cho phòng tập trong `engine.ts` (`zone`, `GYM_*`, `enterGym`, `leaveGym`, `use`) thành một kiểu `Room` chung trước.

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
- Unikey nuốt phím thật và gửi ký tự khác không có `code` (`w` thành `ư`). Logic đoán lại phím nằm trong `keys.ts`.
- Thêm `#debug` vào địa chỉ để dùng `window.__world` trong console (`stats()`, `open(id)`, `enterGym()`, `use(id)`).
