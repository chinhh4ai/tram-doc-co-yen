# Trạm đọc Cô Yến (bản mẫu)

Chạy: `docker compose up -d --build`, rồi mở http://localhost:8095

- **Học sinh:** chọn tên trong danh sách lớp. **Cô giáo:** nhập mã trong biến `TEACHER_PIN` (giá trị thử nằm ở `.env.example`; tạo `.env` để đổi).
- Dừng: `docker compose down`. Dữ liệu vẫn còn trong volume `nhatky`.
- Lần chạy đầu, ứng dụng tạo dữ liệu từ `data/initial.db` (tên học sinh đã thay bằng "Học sinh 01…36"). Dữ liệu đang dùng không bị ghi đè.
- Danh sách lớp thật nằm ở `private/lop-4-9.json`, không đưa lên Git. Nếu không có file này, ứng dụng dùng `data/lop-mau.json`; chép file mẫu sang `private/lop-4-9.json` rồi sửa tên để dùng cho lớp. Danh sách thật (chỉ gồm số thứ tự và họ tên), không đóng vào Docker image. Không chia sẻ thư mục này. Sửa file rồi chạy `docker compose restart` để cập nhật tên.
- 36 em bắt đầu với nhật ký trống. Chỉ "Học sinh mẫu" có nhật ký giả, không tính vào số liệu lớp; cô xóa được bằng nút "Xóa tài khoản mẫu".
- Bảng khảo sát để trống; cô nhập số liệu thật, ứng dụng tính tỉ lệ trên 36 em.

## Nguồn sách
- StoryWeaver (CC BY 4.0) và thegioicotich.com: hiển thị trong khung đọc, cần có mạng.
- cotich.net: mở thẻ mới vì trang không cho nhúng.
- 7 bài đọc ngay trong ứng dụng: `data/stories.json`, cô nên duyệt lại nội dung trước khi giao.
- Sách còn bản quyền: chỉ ghi tên để tìm ở thư viện.

## Tranh, ảnh và phông chữ
- Tranh truyện vẽ mới cho ứng dụng (`public/art.js`), không chép từ sách đã xuất bản.
- Ảnh Ngũ Hành Sơn lấy từ Wikimedia Commons; tác giả và giấy phép ghi ngay trên ảnh và trong `data/extras.json`.
- Phông Andika (SIL) và Baloo 2 (Ek Type), giấy phép SIL Open Font License, lưu sẵn trong `public/fonts`.

## Trước khi dùng thật với học sinh
Bản mẫu chỉ mở trên máy này. Học sinh chọn tên không cần mật khẩu, nên cần thêm mã riêng cho từng em, HTTPS và sao lưu trước khi đưa lên mạng.
