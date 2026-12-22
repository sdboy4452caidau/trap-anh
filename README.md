# Tráp ảnh (Photo box)

Kho ảnh và video riêng tư chạy trong trình duyệt, khóa bằng mã PIN, có Tiếng Việt và English.

- Album con lồng nhau không giới hạn, mật khẩu riêng cho từng album
- Nhập nhiều ảnh, video cùng lúc; trình chiếu; yêu thích; thùng rác khôi phục được
- Mỗi người có kho riêng trên máy mình, không gửi gì lên máy chủ

## Cách dùng trên iPhone

1. Mở trang trong Safari.
2. Chạm Chia sẻ, chọn "Thêm vào MH chính" (Add to Home Screen).
3. Mở app từ Màn hình chính rồi mới tạo mã PIN và nhập ảnh. Kho trong Safari và kho của app trên Màn hình chính là hai kho riêng.

## Lưu ý

- Xóa dữ liệu trình duyệt hoặc gỡ app là mất hết ảnh trong kho. Safari cũng có thể tự xóa dữ liệu của trang lâu không mở nếu chưa thêm vào Màn hình chính. Luôn giữ một bản khác.
- Mã PIN chỉ che màn hình, không mã hóa tệp.

## Chạy trên máy

```
python3 -m http.server 8000
```

Rồi mở http://localhost:8000. Không cần cài đặt hay build.

## In English

A private photo and video vault that runs in the browser: PIN lock, unlimited nested albums, per-album passwords, slideshow and trash. Everything stays on your device. The PIN hides the screen but does not encrypt files, and clearing browser data erases the vault, so keep another copy.
