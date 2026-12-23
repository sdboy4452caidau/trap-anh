# Minhducphoto cho iPhone

Cần: máy Mac có Xcode 16 trở lên, iPhone chạy iOS 17 trở lên, cáp nối và một Apple ID.

## Cài lên iPhone

1. Mở `TrapAnh.xcodeproj` bằng Xcode.
2. Xcode > Settings > Accounts: thêm Apple ID của bạn.
3. Chọn dự án TrapAnh ở cột trái > target TrapAnh > Signing & Capabilities > Team: chọn tên bạn. Nếu báo trùng Bundle Identifier, đổi `com.sdboy4452caidau.trapanh` thành tên khác.
4. Nối iPhone với Mac, chọn iPhone ở thanh trên cùng, bấm nút chạy.
5. Trên iPhone: bật Developer Mode (Cài đặt > Quyền riêng tư & Bảo mật), rồi tin cậy tài khoản ở Cài đặt > Cài đặt chung > VPN & Quản lý thiết bị.

Apple ID miễn phí: app hết hạn sau 7 ngày, nối Mac và bấm chạy lại là dùng tiếp, ảnh vẫn còn miễn là không xóa app. Muốn gửi cho người khác qua TestFlight hoặc App Store cần Apple Developer Program trả phí.

## Lưu ý

- Xóa app là mất hết ảnh trong kho. Luôn có bản sao lưu.
- Mã PIN chặn vào app; tệp được iOS mã hóa khi iPhone khóa.
- Khi nhập, chọn "Allow Full Access" để app giữ được Live Photo và để iOS cho xóa bản gốc.
