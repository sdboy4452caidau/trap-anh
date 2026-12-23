/* Song ngữ. Giao diện viết bằng tiếng Việt; tr() đổi các cụm trong bảng dưới sang tiếng Anh.
   Chỉ áp dụng cho chữ của app: tr`...${x}...` không bao giờ dịch x (tên album, tên tệp). */
const EN = Object.fromEntries(`
Kho đã đầy. Hãy xóa bớt trong Thùng rác rồi thử lại.|Your storage is full. Empty some of the Trash and try again.
Tệp vượt quá 32 MB.|The file is over 32 MB.
Máy chủ đang bận, hãy thử lại sau ít phút.|The server is busy. Try again in a few minutes.
Phiên đăng nhập đã hết. Hãy tải lại trang.|Your session has expired. Reload the page.
Có lỗi xảy ra.|Something went wrong.
Ảnh|Photos
Màn hình khóa|Lock screen
Album|Albums
Album,|Album,
album|albums
Lưu, chuyển hoặc chia sẻ|Save, move or share
Trình chiếu|Slideshow
Lưu hoặc chia sẻ|Save or share
Trên iPhone: lưu vào Ảnh, Tệp, AirDrop, Tin nhắn|On iPhone: Photos, Files, AirDrop, Messages
Sao chép sang album khác|Copy to another album
mục chưa sao chép được. Hãy thử lại.|items could not be copied. Try again.
Mỗi ảnh hiện|Show each photo for
giây|seconds
Trộn ngẫu nhiên|Shuffle
Lặp lại|Repeat
Chiếu cả video|Include videos
Bắt đầu|Start slideshow
Không có ảnh nào để chiếu.|There are no photos to show.
Tạm dừng|Pause
Chiếu tiếp|Resume
trên khoảng|of about
trình duyệt cho phép|allowed by the browser
Ảnh và video chỉ nằm trong trình duyệt trên máy này, không gửi lên mạng. Xóa dữ liệu trình duyệt là mất hết, nên hãy giữ thêm một bản ở nơi khác. Mã PIN chỉ che màn hình, không mã hóa tệp.|Photos and videos stay in the browser on this device and are never uploaded. Clearing browser data erases everything, so keep another copy elsewhere. The PIN only hides the screen; it does not encrypt files.
Màu giao diện|Interface color
Xanh dương|Blue
Đỏ|Red
Tím|Purple
Hồng|Pink
Xanh ngọc|Teal
Đen|Black
mục?|items?
Xóa?|Delete?
Mục này sẽ chuyển vào Thùng rác.|This item will be moved to the Trash.
Các mục này sẽ chuyển vào Thùng rác.|These items will be moved to the Trash.
Bản gốc vẫn còn trong ứng dụng Ảnh. Sau khi kiểm tra ảnh trong kho, bạn mở ứng dụng Ảnh, chọn các ảnh đó rồi bấm thùng rác để xóa.|The originals are still in the Photos app. Once you've checked the items here, open Photos, select them and tap the trash button to delete them.
Không nhắc lại|Don't remind me
Ảnh gốc|Original
Đang khóa|Locked
mục|items
Đã chọn|Selected:
album con|sub-albums
Bộ sưu tập|All items
Thùng rác|Trash
Cài đặt|Settings
Tất cả|All
Quay lại|Back
Khóa ngay|Lock now
Sắp xếp|Sort
Chọn|Select
Tùy chọn album|Album options
Tùy chọn cho|Options for
Yêu thích|Favorite
Chuyển|Move
Chuyển album|Move to album
Lưu về máy|Save to device
Xóa|Delete
Thêm|Add
Tìm album|Search albums
Không thấy album nào|No albums found
Thử một tên khác.|Try another name.
Album đang trống|This album is empty
Thêm ảnh, video hoặc tạo album con ngay trong album này.|Add photos and videos, or create sub-albums right inside it.
Thêm vào album|Add to album
Tạo album đầu tiên|Create your first album
Mỗi album chứa được ảnh, video và bao nhiêu album con tùy ý, lồng sâu bao nhiêu cấp cũng được.|Each album holds photos, videos and as many sub-albums as you like, nested as deep as you like.
Tạo album|Create album
Đang tải album|Loading albums
Chờ một chút.|One moment.
Chưa có gì ở đây|Nothing here yet
Mục trong album đang khóa chỉ hiện sau khi bạn mở khóa album đó.|Items in a locked album appear only after you unlock it.
Xem thêm|Show more:
xóa|deleted
ngày trước|days ago
xóa hôm nay|deleted today
Thùng rác trống|Trash is empty
Còn|There are
mục thuộc album đang khóa. Mở khóa album để thấy.|items from locked albums. Unlock the albums to see them.
Mục bạn xóa sẽ nằm ở đây cho đến khi bạn xóa hẳn.|Items you delete stay here until you delete them permanently.
Mục ở đây vẫn chiếm dung lượng cho đến khi bạn xóa hẳn.|Items here still use storage until you delete them permanently.
Ngoài ra còn|Also here:
mục thuộc album đang khóa.|items from locked albums.
Ảnh và video|Photos and videos
Xóa hẳn tất cả|Delete all permanently
Xóa hẳn tất cả?|Delete all permanently?
Dung lượng|Storage
Nhập ảnh|Importing
Hiển thị|Display
Bảo mật|Security
Ngôn ngữ|Language
Đổi mã PIN|Change PIN
Tạo mã khôi phục mới|Create a new recovery code
Mã cũ sẽ hết hiệu lực|The old code will stop working
Mã PIN và mật khẩu album che nội dung trên màn hình này. Tệp được lưu cùng trang trong tài khoản Claude của bạn và không được mã hóa bằng mã PIN, vì vậy đừng chia sẻ trang này cho người khác.|The PIN and album passwords hide content on this screen. Files are stored with this page in your Claude account and are not encrypted with the PIN, so don't share this page with anyone.
trên|of
tệp. Mỗi ảnh thường dùng 2 tệp: bản gốc và ảnh xem trước.|files. Each photo usually uses 2 files: the original and a preview.
Đang đo…|Measuring…
Chất lượng ảnh|Photo quality
Video luôn giữ nguyên chất lượng|Videos always keep their quality
Tiết kiệm|Save space
Số cột trên điện thoại|Columns on phone
cột|columns
Tự khóa khi rời app|Auto-lock when you leave
Ngay lập tức|Immediately
Sau 1 phút|After 1 minute
Sau 5 phút|After 5 minutes
Sau 15 phút|After 15 minutes
Lưu|Save
Hủy|Cancel
Đóng|Close
Album con mới|New sub-album
Album mới|New album
Nằm trong|Inside
Tên album|Album name
Tạo|Create
Hãy nhập tên album.|Enter an album name.
Tạo nhiều album|Create several albums
Mỗi dòng một album. Dùng dấu / để tạo album con, sâu bao nhiêu cấp cũng được.|One album per line. Use / to create sub-albums, as many levels as you like.
Danh sách album|Album list
Gia đình|Family
Tết / 2026|Holidays / 2026
Giấy tờ / Xe|Documents / Car
Hãy nhập ít nhất một tên.|Enter at least one name.
Đã tạo|Created
Mở khóa|Unlock
Mật khẩu album|Album password
Quên mật khẩu?|Forgot password?
Mật khẩu chưa đúng.|That password is not correct.
Gỡ mật khẩu album|Remove album password
Nhập mã khôi phục bạn nhận được khi tạo mã PIN.|Enter the recovery code you got when you created your PIN.
Mã khôi phục|Recovery code
Gỡ mật khẩu|Remove password
Mã khôi phục chưa đúng.|That recovery code is not correct.
Đã gỡ mật khẩu album|Album password removed
Tạo album con|Create sub-album
Đổi tên|Rename
Chuyển sang album khác|Move to another album
Đổi mật khẩu|Change password
Đặt mật khẩu|Set password
Bỏ mật khẩu|Remove password
Xóa album|Delete album
Đổi tên album|Rename album
vào|to
Đã chuyển album|Album moved
Album con bên trong cũng được che cùng.|Sub-albums inside are hidden too.
Mật khẩu|Password
Nhập lại mật khẩu|Repeat password
Dùng ít nhất 4 ký tự.|Use at least 4 characters.
Hai lần nhập chưa giống nhau.|The two entries don't match.
Đã khóa album|Album locked
Đã bỏ mật khẩu|Password removed
Album cùng|The album,
album con và|sub-albums and
mục bên trong sẽ vào Thùng rác. Bạn khôi phục được bất cứ lúc nào.|items inside will go to Trash. You can restore them at any time.
Ngoài cùng|Top level
Không nằm trong album nào|Not inside any album
Album đang khóa không có trong danh sách. Mở khóa trước nếu muốn chọn.|Locked albums are not listed. Unlock one first to choose it.
Không đọc được tệp này|This file can't be read
Không xử lý được ảnh|This photo can't be processed
Video WebM chỉ nhập được tối đa 32 MB|WebM videos can be up to 32 MB
Chỉ nhận ảnh và video|Only photos and videos can be added
Chưa nhận ảnh SVG|SVG images are not supported
Không đọc được cấu trúc video|This video's structure can't be read
Video này không có phần hình đọc được|This video has no readable picture
Âm thanh của video này chưa được hỗ trợ|This video's sound format is not supported
Đang nhập|Importing
Giữ app mở cho đến khi xong.|Keep the app open until it finishes.
mục chưa nhập được|items could not be imported
Thử lại|Try again
Bỏ qua|Dismiss
Đã nhập|Imported
mục. Kiểm tra lại trước khi xóa bản gốc trong ứng dụng Ảnh.|items. Check them before you delete the originals in Photos.
mục vào|items to
Đang xử lý|Working on
mục chưa cập nhật được. Hãy thử lại.|items could not be updated. Try again.
Đang xóa|Deleting
Đã xóa|Deleted
mục chưa xóa được. Hãy thử lại.|items could not be deleted. Try again.
Đã xóa hẳn|Deleted permanently
Đã chuyển|Moved
Đã đưa|Moved
mục vào Thùng rác|items to Trash
Đang chuẩn bị tệp…|Preparing the file…
Không tải được tệp gốc|The original file can't be loaded
Đã gửi tệp ra máy|File sent to your device
Đã hủy lưu|Save canceled
Ứng dụng này chưa lưu tệp được. Hãy mở trang trong trình duyệt.|This app can't save files. Open the page in a browser.
Chưa lưu được tệp. Hãy thử lại.|The file could not be saved. Try again.
Đoạn|Part
Đoạn trước|Previous part
Đoạn sau|Next part
Thông tin|Details
Mục trước|Previous item
Mục tiếp|Next item
Không rõ kích thước|Unknown dimensions
Ngày của tệp gốc|Date of the original file
Thêm vào|Add to
Thêm vào kho|Add to your vault
Nhập ảnh và video|Import photos and videos
Chọn nhiều mục cùng lúc từ thư viện|Pick many at once from your library
Chụp ảnh|Take a photo
Lưu thẳng vào kho|Goes straight into your vault
Không giới hạn số lượng và số cấp|No limit on number or depth
Gõ danh sách tên, mỗi dòng một album|Type a list of names, one album per line
Chỉ chủ trang mới nhập được ảnh ở đây.|Only the page owner can import here.
Ngày chụp mới nhất|Newest taken
Ngày chụp cũ nhất|Oldest taken
Mới nhập gần đây|Recently added
Tên tệp|File name
Đang dùng|In use
album và|albums and
mục sẽ mất vĩnh viễn, không khôi phục được.|items will be gone for good and can't be restored.
Xóa hẳn|Delete permanently
Nhập mã PIN hiện tại|Enter your current PIN
Mã PIN|PIN
Tiếp tục|Continue
Mã PIN chưa đúng.|That PIN is not correct.
Chọn mã PIN mới|Choose a new PIN
Đã đổi mã PIN|PIN changed
Nhập mã PIN|Enter PIN
Quên mã PIN?|Forgot PIN?
Khôi phục|Restore
Về|To
Album cũ đã xóa, bạn sẽ chọn album khác|Its album was deleted, so you'll choose another
Không khôi phục được|This can't be undone
Khôi phục vào|Restore to
Đã khôi phục|Restored
Xóa hẳn mục này?|Delete this item permanently?
Mục này sẽ mất vĩnh viễn, không khôi phục được.|This item will be gone for good and can't be restored.
Khôi phục album|Restore album
Đã khôi phục ra ngoài cùng|Restored to the top level
mục bên trong sẽ mất vĩnh viễn.|items inside will be gone for good.
Xóa một số|Delete a digit
Xong|Done
Sai|Wrong PIN
lần. Thử lại sau|times. Try again in
giây.|seconds.
Chọn độ dài, rồi nhập mã.|Choose a length, then enter your PIN.
số|digits
Nhập lại mã PIN|Repeat your PIN
Nhập lại đúng mã vừa chọn.|Enter the same PIN again.
Hai lần nhập chưa giống nhau. Chọn lại mã PIN.|The two entries don't match. Choose your PIN again.
Lưu lại mã khôi phục|Save your recovery code
Đây là cách duy nhất để đặt lại mã PIN hoặc mật khẩu album khi bạn quên. Mã chỉ hiện một lần, hãy chép vào nơi an toàn.|This is the only way to reset your PIN or an album password if you forget it. It is shown once, so write it down somewhere safe.
Sao chép|Copy
Tôi đã lưu|I've saved it
Đã sao chép|Copied
Chưa sao chép được. Hãy chạm giữ vào mã để chép.|Couldn't copy. Touch and hold the code to copy it.
Đặt lại mã PIN|Reset PIN
Minhducphoto|Minhducphoto
Đang mở kho…|Opening your vault…
Chưa kết nối được với kho. Hãy kiểm tra mạng, app vẫn đang thử lại.|Can't reach your vault yet. Check your connection; the app is still trying.
Hãy mở trang này trong Claude để dùng kho ảnh.|Open this page in Claude to use your vault.
Hãy đăng nhập Claude bằng tài khoản chủ trang để mở kho.|Sign in to Claude with the page owner's account to open the vault.
Mất kết nối với kho. Hãy tải lại trang.|The connection to your vault was lost. Reload the page.
Tạo mã PIN|Create a PIN`.trim().split('\n').map(l => l.split('|')));
let LANG = 'vi'; try { if (localStorage.getItem('trap-lang') === 'en') LANG = 'en'; } catch {}
const loc = () => LANG === 'en' ? 'en-US' : 'vi-VN';
const RX = new RegExp('(?<![\\p{L}\\p{N}])(?:' + Object.keys(EN).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}])', 'gu'), memo = new Map();
const word = s => { if (LANG === 'vi') return s; let r = memo.get(s); if (r === undefined) memo.set(s, r = s.replace(RX, m => EN[m])); return r; };
const one = { items: 'item', 'sub-albums': 'sub-album', albums: 'album', days: 'day' };
function tr(s, ...v) {
  if (!Array.isArray(s)) return word(String(s));
  return s.reduce((r, q, i) => { q = word(q); if (LANG === 'en' && String(v[i - 1]) === '1') q = q.replace(/^ (items|sub-albums|albums|days)\b/, (_, w) => ' ' + one[w]); return r + (i ? v[i - 1] : '') + q; }, '');
}
