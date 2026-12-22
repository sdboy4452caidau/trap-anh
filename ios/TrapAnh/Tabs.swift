import SwiftUI

struct AllTab: View {
    enum Kind: CaseIterable { case all, photo, video, favorite }
    @State private var vault = Vault.shared
    @State private var kind = Kind.all
    @State private var selecting = false
    @State private var picked: Set<UUID> = []
    var body: some View {
        let items = vault.everything().filter { x in switch kind { case .all: true; case .photo: !x.video; case .video: x.video; case .favorite: x.favorite } }
        NavigationStack {
            ScrollView {
                Picker("", selection: $kind) { ForEach(Kind.allCases, id: \.self) { k in Text(k == .all ? L("Tất cả", "All") : k == .photo ? L("Ảnh", "Photos") : k == .video ? "Video" : L("Yêu thích", "Favorites")) } }.pickerStyle(.segmented).padding(.horizontal, 12).padding(.bottom, 8)
                if items.isEmpty { ContentUnavailableView(L("Chưa có gì ở đây", "Nothing here yet"), systemImage: "photo.on.rectangle", description: Text(L("Mục trong album đang khóa chỉ hiện sau khi bạn mở khóa album đó.", "Items in a locked album appear only after you unlock it."))).padding(.top, 60) } else { ItemGrid(items: items, selecting: selecting, picked: $picked) }
            }
            .navigationTitle(selecting ? L("Đã chọn \(picked.count)", "\(picked.count) selected") : L("Tất cả", "All"))
            .toolbar { if selecting { SelectionBar(all: items.map(\.id), picked: $picked, selecting: $selecting) } else { ToolbarItemGroup(placement: .topBarTrailing) { if !items.isEmpty { Button(L("Chọn", "Select")) { picked = []; selecting = true } }; Menu { SortMenu() } label: { Image(systemName: "arrow.up.arrow.down") }.accessibilityLabel(L("Sắp xếp", "Sort")) } } }
            .toolbar(selecting ? .hidden : .automatic, for: .tabBar)
        }
    }
}

struct TrashTab: View {
    @State private var vault = Vault.shared
    @State private var chosen: Item?
    @State private var restoring: Item?
    var body: some View {
        let albums = vault.albums.values.filter { $0.deleted != nil && vault.isOpen($0.id) }.sorted { $0.deleted! > $1.deleted! }
        let all = vault.items.values.filter { $0.deleted != nil }, items = all.filter { vault.isOpen($0.album) }.sorted { $0.deleted! > $1.deleted! }
        let hidden = all.count - items.count + vault.albums.values.filter { $0.deleted != nil }.count - albums.count
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    if hidden > 0 { Text(L("Còn \(hidden) mục đang khóa bằng mật khẩu album.", "\(hidden) more are locked with an album password.")).font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 16) }
                    if albums.isEmpty, items.isEmpty { ContentUnavailableView(L("Thùng rác trống", "Trash is empty"), systemImage: "trash", description: Text(L("Mục bạn xóa sẽ nằm ở đây cho đến khi bạn xóa hẳn.", "Items you delete stay here until you delete them permanently."))).padding(.top, 80) }
                    ForEach(albums) { a in
                        HStack(spacing: 14) {
                            AlbumCover(id: a.id, shut: false).frame(width: 52, height: 52).clipShape(.rect(cornerRadius: 9)); Text(a.name).font(.headline); Spacer()
                            Button(L("Khôi phục", "Restore")) { vault.edit(a.id) { if $0.parent != nil, !vault.isLive($0.parent) { $0.parent = nil }; $0.deleted = nil } }.buttonStyle(.bordered)
                            Button(role: .destructive) { let t = vault.subtree(a.id); wipe(Set(vault.items.values.filter { t.contains($0.album) }.map(\.id)), t) } label: { Image(systemName: "trash") }.buttonStyle(.bordered).accessibilityLabel(L("Xóa hẳn ", "Delete permanently ") + a.name)
                        }.padding(.horizontal, 16)
                    }
                    ItemGrid(items: items, picked: .constant([])) { chosen = $0 }
                }
            }
            .navigationTitle(L("Thùng rác", "Trash"))
            .toolbar { if !albums.isEmpty || !items.isEmpty { Button(L("Xóa hẳn tất cả", "Delete all"), role: .destructive) { let t = albums.reduce(into: Set<UUID>()) { $0.formUnion(vault.subtree($1.id)) }; wipe(Set(items.map(\.id)).union(vault.items.values.filter { t.contains($0.album) }.map(\.id)), t) } } }
            .confirmationDialog(chosen?.name ?? "", isPresented: bind($chosen), titleVisibility: .visible, presenting: chosen) { x in
                Button(L("Khôi phục", "Restore")) { if vault.isLive(x.album) { vault.edit([x.id]) { $0.deleted = nil } } else { later { restoring = x } } }
                Button(L("Xóa hẳn", "Delete permanently"), role: .destructive) { wipe([x.id], []) }
            }
            .sheet(item: $restoring) { x in AlbumPicker(title: L("Khôi phục vào", "Restore to")) { d in if let d { vault.edit([x.id]) { $0.album = d; $0.deleted = nil } } } }
        }
    }
    private func wipe(_ i: Set<UUID>, _ a: Set<UUID>) {
        vault.confirm = Confirm(title: L("Xóa hẳn?", "Delete permanently?"), text: L("\(i.count) mục sẽ mất vĩnh viễn, không khôi phục được.", count(i.count, "", "item", "items") + " will be gone for good and can't be restored."), button: L("Xóa hẳn", "Delete permanently")) { vault.erase(items: i, albums: a) }
    }
}

struct SettingsTab: View {
    @State private var set = Settings.shared
    @State private var vault = Vault.shared
    @State private var gate: Gate?
    @State private var pin = ""
    @State private var changing = false
    @State private var code: String?
    enum Gate { case pin, recovery }
    var body: some View {
        NavigationStack {
            Form {
                Section(L("Hiển thị", "Display")) {
                    HStack { ForEach(Theme.allCases) { t in Button { set.theme = t } label: { Circle().fill(t.color).frame(width: 34, height: 34).padding(4).overlay { if set.theme == t { Circle().stroke(Color.primary, lineWidth: 2.5) } }.frame(maxWidth: .infinity, minHeight: 46) }.buttonStyle(.plain).accessibilityLabel(t.name).accessibilityAddTraits(set.theme == t ? .isSelected : []) } }
                    Picker(L("Ngôn ngữ", "Language"), selection: $set.english) { Text("Tiếng Việt").tag(false); Text("English").tag(true) }
                    Picker(L("Số cột ảnh", "Photo columns"), selection: $set.columns) { ForEach(3...5, id: \.self) { Text("\($0)") } }
                }
                Section { Toggle(L("Hỏi xóa bản gốc sau khi nhập", "Offer to delete originals after import"), isOn: $set.askDelete) } header: { Text(L("Nhập ảnh", "Importing")) } footer: { Text(L("iOS luôn hỏi bạn trước khi xóa. Ảnh đã xóa nằm trong mục Đã xóa gần đây của ứng dụng Ảnh 30 ngày.", "iOS always asks before deleting. Deleted photos stay in Recently Deleted in the Photos app for 30 days.")) }
                Section {
                    if let b = AppLock.biometryName { Toggle(L("Mở khóa bằng ", "Unlock with ") + b, isOn: $set.faceID) }
                    Picker(L("Tự khóa khi rời app", "Auto-lock when you leave"), selection: $set.autoLockMinutes) { Text(L("Ngay lập tức", "Immediately")).tag(0); ForEach([1, 5, 15], id: \.self) { Text(count($0, "phút", "minute", "minutes")).tag($0) } }
                    Button(L("Đổi mã PIN", "Change PIN")) { pin = ""; gate = .pin }
                    Button(L("Tạo mã khôi phục mới", "Create a new recovery code")) { pin = ""; gate = .recovery }
                    Button(L("Khóa ngay", "Lock now")) { PrivacyCover.lock() }
                } header: { Text(L("Bảo mật", "Security")) } footer: { Text(L("Ảnh chỉ nằm trong iPhone này và được iOS mã hóa khi máy khóa. Xóa app là mất hết ảnh trong kho, hãy giữ thêm một bản sao lưu.", "Photos stay on this iPhone and iOS encrypts them while it is locked. Deleting the app erases the vault, so keep a backup.")) }
                Section(L("Dung lượng", "Storage")) { LabeledContent(count(vault.items.count, "mục trong kho", "item in the vault", "items in the vault"), value: Dictionary(vault.items.values.map { ($0.file, $0.bytes) }) { a, _ in a }.values.reduce(0, +).formatted(.byteCount(style: .file))) }
            }
            .navigationTitle(L("Cài đặt", "Settings"))
            .alert(L("Nhập mã PIN hiện tại", "Enter your current PIN"), isPresented: bind($gate)) {
                SecureField(L("Mã PIN", "PIN"), text: $pin).keyboardType(.numberPad)
                Button(L("Tiếp tục", "Continue")) { let g = gate, ok = AppLock.shared.check(pin); later { if !ok { vault.notice = L("Mã PIN chưa đúng.", "That PIN is not correct.") } else if g == .pin { changing = true } else { code = AppLock.shared.newRecovery() } } }
                Button(L("Hủy", "Cancel"), role: .cancel) {}
            }
            .fullScreenCover(isPresented: $changing) { LockView { changing = false } }
            .sheet(isPresented: bind($code)) { RecoverySheet(code: code ?? "") { code = nil }.interactiveDismissDisabled() }
        }
    }
}
