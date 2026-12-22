import SwiftUI
import PhotosUI

struct AlbumsTab: View {
    @State private var path: [UUID] = []
    var body: some View { NavigationStack(path: $path) { AlbumPage(id: nil, path: $path).navigationDestination(for: UUID.self) { AlbumPage(id: $0, path: $path) } } }
}

/// Một album (id == nil là ngoài cùng): album con ở trên, ảnh và video ở dưới.
struct AlbumPage: View {
    let id: UUID?
    @Binding var path: [UUID]
    @State private var vault = Vault.shared
    @State private var search = ""
    @State private var selecting = false
    @State private var picked: Set<UUID> = []
    @State private var naming: Naming?
    @State private var name = ""
    @State private var unlocking: UUID?
    @State private var opening: [UUID] = []
    @State private var password = ""
    @State private var locking: UUID?
    @State private var moving: UUID?
    @State private var target: UUID?
    @State private var sheet: Sheet?
    @State private var problem: String?
    @State private var recovering: UUID?
    @State private var showing: [UUID]?
    enum Naming { case create(UUID?), rename(UUID) }
    enum Sheet: Int, Identifiable { case photos, camera, choosePhotos, chooseCamera; var id: Int { rawValue } }

    private var list: [Album] {
        guard id == nil, !search.isEmpty else { return vault.children(id) }
        return vault.albums.values.filter { vault.isLive($0.id) && vault.isOpen($0.parent) && $0.name.localizedStandardContains(search) }.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    var body: some View {
        let items = id.map(vault.contents) ?? [], subs = list
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                if let id, !vault.chain(id).dropLast().isEmpty { Text(vault.path(vault.albums[id]?.parent)).font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 16) }
                ForEach(subs) { a in row(a); Divider().padding(.leading, 98) }
            }
            if !items.isEmpty { ItemGrid(items: items, selecting: selecting, picked: $picked).padding(.top, 10) }
            if subs.isEmpty, items.isEmpty { empty }
        }
        .navigationTitle(selecting ? L("Đã chọn \(picked.count)", "\(picked.count) selected") : id.flatMap { vault.albums[$0]?.name } ?? "Album")
        .modifier(SearchIf(on: id == nil, text: $search))
        .toolbar {
            if selecting { SelectionBar(all: items.map(\.id), picked: $picked, selecting: $selecting) } else {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    if !items.isEmpty { Button(L("Chọn", "Select")) { picked = []; selecting = true } }
                    if let id { Menu { albumActions(id, items); SortMenu() } label: { Image(systemName: "ellipsis.circle") }.accessibilityLabel(L("Tùy chọn album", "Album options")) }
                    addMenu
                }
                if id == nil { ToolbarItem(placement: .topBarLeading) { Button { PrivacyCover.lock() } label: { Image(systemName: "lock") }.accessibilityLabel(L("Khóa ngay", "Lock now")) } }
            }
        }
        .toolbar(selecting ? .hidden : .automatic, for: .tabBar)
        .alert(namingTitle, isPresented: bind($naming)) { TextField(L("Tên album", "Album name"), text: $name); Button(L("Lưu", "Save"), action: commitName); Button(L("Hủy", "Cancel"), role: .cancel) {} }
        .alert(L("Mở khóa ", "Unlock ") + (unlocking.flatMap { vault.albums[$0]?.name } ?? ""), isPresented: bind($unlocking)) {
            SecureField(L("Mật khẩu album", "Album password"), text: $password)
            Button(L("Mở khóa", "Unlock"), action: tryUnlock); Button(L("Quên mật khẩu?", "Forgot password?")) { let u = unlocking; password = ""; later { recovering = u } }; Button(L("Hủy", "Cancel"), role: .cancel) { opening = [] }
        }
        .alert(L("Gỡ mật khẩu album", "Remove album password"), isPresented: bind($recovering)) {
            TextField(L("Mã khôi phục", "Recovery code"), text: $password).textInputAutocapitalization(.characters).autocorrectionDisabled()
            Button(L("Gỡ mật khẩu", "Remove password")) { if let r = recovering { if AppLock.shared.checkRecovery(password) { vault.edit(r) { $0.lock = nil }; later { advance() } } else { opening = []; later { problem = L("Mã khôi phục chưa đúng.", "That recovery code is not correct.") } } } }
            Button(L("Hủy", "Cancel"), role: .cancel) { opening = [] }
        }
        .alert(problem ?? "", isPresented: bind($problem)) { Button("OK") {} }
        .sheet(isPresented: bind($locking)) { if let l = locking { PasswordSheet(album: l) { locking = nil } } }
        .sheet(isPresented: bind($moving)) { if let m = moving { AlbumPicker(title: L("Chuyển vào", "Move to"), excluding: vault.subtree(m), allowRoot: true) { d in vault.edit(m) { $0.parent = d } } } }
        .sheet(item: $sheet) { s in
            switch s {
            case .photos: PhotoPicker { r in sheet = nil; if let t = target { Importer.shared.run(r, into: t) } }.ignoresSafeArea()
            case .camera: CameraPicker { i, m in sheet = nil; if let t = target, i != nil || m != nil { Importer.shared.capture(image: i, movie: m, into: t) } }.ignoresSafeArea()
            case .choosePhotos, .chooseCamera: AlbumPicker(title: L("Lưu vào album", "Save to album")) { d in target = d; later { sheet = s == .choosePhotos ? .photos : .camera } }
            }
        }
        .fullScreenCover(isPresented: bind($showing)) { Slideshow(ids: showing ?? [], start: nil) }
    }

    private var empty: some View {
        ContentUnavailableView {
            Label(!search.isEmpty ? L("Không thấy album nào", "No albums found") : id == nil ? L("Tạo album đầu tiên", "Create your first album") : L("Album đang trống", "This album is empty"), systemImage: id == nil ? "folder" : "photo.on.rectangle")
        } description: { if search.isEmpty { Text(L("Mỗi album chứa được ảnh, video và bao nhiêu album con tùy ý, lồng sâu bao nhiêu cấp cũng được.", "Each album holds photos, videos and as many sub-albums as you like, nested as deep as you like.")) } }
        actions: { if search.isEmpty { Button(id == nil ? L("Tạo album", "Create album") : L("Tạo album con", "Create sub-album")) { name = ""; naming = .create(id) }.buttonStyle(.borderedProminent) } }.padding(.top, 60)
    }
    private var addMenu: some View {
        Menu {
            Button { start(.photos) } label: { Label(L("Nhập ảnh và video", "Import photos and videos"), systemImage: "photo.badge.plus") }.disabled(Importer.shared.running)
            if UIImagePickerController.isSourceTypeAvailable(.camera) { Button { start(.camera) } label: { Label(L("Chụp ảnh hoặc quay video", "Take a photo or video"), systemImage: "camera") } }
            Button { name = ""; naming = .create(id) } label: { Label(id == nil ? L("Album mới", "New album") : L("Album con mới", "New sub-album"), systemImage: "folder.badge.plus") }
        } label: { Image(systemName: "plus") }.accessibilityLabel(L("Thêm", "Add"))
    }
    private func start(_ s: Sheet) {
        Task { // cần quyền đọc-ghi để giữ Live Photo và để iOS cho xóa bản gốc
            if s == .photos { _ = await PHPhotoLibrary.requestAuthorization(for: .readWrite) }
            if let id { target = id; sheet = s } else if vault.albums.values.allSatisfy({ $0.deleted != nil }) { target = vault.create(L("Album chính", "Main album"), in: nil); sheet = s } else { sheet = s == .photos ? .choosePhotos : .chooseCamera }
        }
    }
    private func row(_ a: Album) -> some View {
        let shut = a.lock != nil && !vault.unlocked.contains(a.id)
        return HStack(spacing: 0) {
            Button { open(a.id) } label: {
                HStack(spacing: 14) {
                    AlbumCover(id: a.id, shut: shut).frame(width: 68, height: 68).clipShape(.rect(cornerRadius: 10))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(a.name).font(.headline).foregroundStyle(.primary).multilineTextAlignment(.leading)
                        Text(shut ? L("Đang khóa", "Locked") : summary(a.id)).font(.subheadline).foregroundStyle(.secondary)
                        if !search.isEmpty, a.parent != nil { Text(vault.path(a.parent)).font(.footnote).foregroundStyle(.secondary) }
                    }
                    Spacer(minLength: 0)
                }.contentShape(.rect).padding(.vertical, 10).padding(.leading, 16)
            }.buttonStyle(.plain)
            Menu { if shut { Button { open(a.id) } label: { Label(L("Mở khóa", "Unlock"), systemImage: "lock.open") } } else { albumActions(a.id, vault.contents(a.id)) } } label: { Image(systemName: "ellipsis").frame(width: 52, height: 60).contentShape(.rect) }.foregroundStyle(.secondary).accessibilityLabel(L("Tùy chọn cho ", "Options for ") + a.name)
        }
    }
    private func summary(_ id: UUID) -> String {
        let l = vault.items.values.filter { $0.album == id && $0.deleted == nil }, v = l.filter(\.video).count, k = vault.children(id).count
        let p = [k > 0 ? count(k, "album con", "sub-album", "sub-albums") : nil, l.count - v > 0 ? count(l.count - v, "ảnh", "photo", "photos") : nil, v > 0 ? count(v, "video", "video", "videos") : nil].compactMap { $0 }
        return p.isEmpty ? L("Trống", "Empty") : p.joined(separator: ", ")
    }
    @ViewBuilder private func albumActions(_ a: UUID, _ items: [Item]) -> some View {
        if !items.isEmpty { Button { showing = items.map(\.id) } label: { Label(L("Trình chiếu", "Slideshow"), systemImage: "play") } }
        Button { name = ""; naming = .create(a) } label: { Label(L("Tạo album con", "Create sub-album"), systemImage: "folder.badge.plus") }
        Button { name = vault.albums[a]?.name ?? ""; naming = .rename(a) } label: { Label(L("Đổi tên", "Rename"), systemImage: "pencil") }
        Button { moving = a } label: { Label(L("Chuyển sang album khác", "Move to another album"), systemImage: "folder") }
        Button { locking = a } label: { Label(vault.albums[a]?.lock == nil ? L("Đặt mật khẩu", "Set password") : L("Đổi mật khẩu", "Change password"), systemImage: "lock") }
        if vault.albums[a]?.lock != nil { Button { vault.edit(a) { $0.lock = nil } } label: { Label(L("Bỏ mật khẩu", "Remove password"), systemImage: "lock.open") } }
        Button(role: .destructive) { remove(a) } label: { Label(L("Xóa album", "Delete album"), systemImage: "trash") }
    }
    private func remove(_ a: UUID) {
        let t = vault.subtree(a), n = vault.items.values.filter { $0.deleted == nil && t.contains($0.album) }.count, title = vault.albums[a]?.name ?? ""
        vault.confirm = Confirm(title: L("Xóa \(title)?", "Delete \(title)?"), text: L("Album cùng \(t.count - 1) album con và \(n) mục bên trong sẽ vào Thùng rác.", "The album will go to the Trash with ") + (Settings.shared.english ? count(t.count - 1, "", "sub-album", "sub-albums") + " and " + count(n, "", "item", "items") + "." : ""), button: L("Xóa", "Delete")) {
            path.removeAll { t.contains($0) }; vault.edit(a) { $0.deleted = .now }
        }
    }
    private var namingTitle: String { if case .rename = naming { L("Đổi tên album", "Rename album") } else { L("Album mới", "New album") } }
    private func commitName() {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines); guard !n.isEmpty, let naming else { return }
        switch naming { case .create(let p): vault.create(n, in: p); case .rename(let a): vault.edit(a) { $0.name = n } }
    }
    // Mở khóa lần lượt từ album ngoài vào trong
    private func open(_ a: UUID) { opening = [a]; advance() }
    private func advance() {
        guard let goal = opening.first else { return }
        if let next = vault.chain(goal).first(where: { $0.lock != nil && !vault.unlocked.contains($0.id) }) { password = ""; unlocking = next.id } else { opening = []; path = vault.chain(goal).map(\.id) }
    }
    private func tryUnlock() {
        guard let u = unlocking, let l = vault.albums[u]?.lock else { return }
        if l.matches(password) { vault.unlocked.insert(u); later { advance() } } else { opening = []; later { problem = L("Mật khẩu chưa đúng.", "That password is not correct.") } }
    }
}

/// Chờ hộp thoại trước đóng hẳn rồi mới mở cái tiếp theo.
@MainActor func later(_ f: @escaping @MainActor () -> Void) { Task { try? await Task.sleep(for: .milliseconds(450)); f() } }
@MainActor func bind<T>(_ b: Binding<T?>) -> Binding<Bool> { Binding { b.wrappedValue != nil } set: { if !$0 { b.wrappedValue = nil } } }

private struct SearchIf: ViewModifier { let on: Bool; @Binding var text: String
    func body(content: Content) -> some View { if on { content.searchable(text: $text, prompt: L("Tìm album", "Search albums")) } else { content.navigationBarTitleDisplayMode(.inline) } } }

struct AlbumCover: View {
    let id: UUID, shut: Bool
    @State private var vault = Vault.shared
    private var file: String? {
        var stack = [id], seen = Set<UUID>()
        while !stack.isEmpty { let x = stack.removeFirst(); guard seen.insert(x).inserted else { continue }
            if let i = vault.items.values.filter({ $0.album == x && $0.deleted == nil }).max(by: { $0.added < $1.added }) { return i.thumb }
            stack += vault.children(x).filter { $0.lock == nil || vault.unlocked.contains($0.id) }.map(\.id) }
        return nil
    }
    var body: some View {
        if shut { Settings.shared.theme.color.overlay { Image(systemName: "lock.fill").foregroundStyle(.yellow) } }
        else if let file { Thumb(url: vault.url(file)) } else { Color(.secondarySystemBackground).overlay { Image(systemName: "folder").foregroundStyle(.secondary) } }
    }
}

struct SortMenu: View {
    var body: some View { Picker(selection: Binding { Settings.shared.sort } set: { Settings.shared.sort = $0 }) { ForEach(SortMode.allCases, id: \.self) { Text($0.label) } } label: { Label(L("Sắp xếp", "Sort"), systemImage: "arrow.up.arrow.down") }.pickerStyle(.menu) }
}

struct ItemGrid: View {
    let items: [Item]; var selecting = false; @Binding var picked: Set<UUID>; var onTap: ((Item) -> Void)?
    @State private var open: Start?
    struct Start: Identifiable { let id: UUID }
    var body: some View {
        LazyVGrid(columns: UIDevice.current.userInterfaceIdiom == .pad ? [GridItem(.adaptive(minimum: 140), spacing: 3)] : Array(repeating: GridItem(.flexible(), spacing: 3), count: Settings.shared.columns), spacing: 3) {
            ForEach(items) { x in
                Button { if let onTap { onTap(x) } else if selecting { picked.formSymmetricDifference([x.id]) } else { open = Start(id: x.id) } } label: { cell(x) }.buttonStyle(.plain)
                    .accessibilityLabel((x.video ? "Video " : L("Ảnh ", "Photo ")) + x.name).accessibilityAddTraits(picked.contains(x.id) ? .isSelected : [])
            }
        }
        .fullScreenCover(item: $open) { Viewer(ids: items.map(\.id), start: $0.id) }
    }
    private func cell(_ x: Item) -> some View {
        Thumb(url: Vault.shared.url(x.thumb)).aspectRatio(1, contentMode: .fit).opacity(picked.contains(x.id) ? 0.55 : 1)
            .overlay(alignment: .bottomTrailing) { if x.video { Text(Duration.seconds(x.seconds).formatted(.time(pattern: .minuteSecond))).font(.caption2.bold()).foregroundStyle(.white).padding(4).background(.black.opacity(0.55), in: .capsule).padding(3) } }
            .overlay(alignment: .topLeading) { HStack(spacing: 3) { if x.favorite { Image(systemName: "heart.fill") }; if x.live != nil { Image(systemName: "livephoto") } }.font(.caption).foregroundStyle(.white).shadow(radius: 2).padding(5) }
            .overlay(alignment: .topTrailing) { if selecting { Image(systemName: picked.contains(x.id) ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(.white, Settings.shared.theme.color).shadow(radius: 2).padding(5) } }
            .contentShape(.rect)
    }
}

struct SelectionBar: ToolbarContent {
    let all: [UUID]; @Binding var picked: Set<UUID>; @Binding var selecting: Bool
    @State private var vault = Vault.shared
    @State private var place: Place?
    enum Place: Int, Identifiable { case move, copy; var id: Int { rawValue } }
    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { Button(L("Tất cả", "All")) { picked = picked.count == all.count ? [] : Set(all) } }
        ToolbarItem(placement: .topBarTrailing) { Button(L("Xong", "Done")) { selecting = false; picked = [] } }
        ToolbarItemGroup(placement: .bottomBar) {
            let l = all.filter(picked.contains)
            Group {
                button("heart", L("Yêu thích", "Favorite")) { let on = !l.allSatisfy { vault.items[$0]?.favorite == true }; vault.edit(l) { $0.favorite = on }; end() }
                Spacer(); button("folder", L("Chuyển", "Move")) { place = .move }
                Spacer(); button("doc.on.doc", L("Sao chép", "Copy")) { place = .copy }
                Spacer(); button("square.and.arrow.down", L("Lưu vào Ảnh", "Save to Photos")) { Task { vault.notice = await Exporter.save(l.compactMap { vault.items[$0] }) }; end() }
                Spacer(); button("trash", L("Xóa", "Delete")) { vault.trash(l) { end() } }
            }.disabled(l.isEmpty)
            .sheet(item: $place) { p in AlbumPicker(title: p == .move ? L("Chuyển vào", "Move to") : L("Sao chép vào", "Copy to")) { d in if let d { if p == .move { vault.edit(l) { $0.album = d } } else { vault.copy(l, to: d) } }; end() } }
        }
    }
    private func end() { selecting = false; picked = [] }
    private func button(_ i: String, _ t: String, _ f: @escaping () -> Void) -> some View { Button(action: f) { Image(systemName: i) }.accessibilityLabel(t) }
}

struct AlbumPicker: View {
    let title: String; var excluding: Set<UUID> = []; var allowRoot = false; let choose: (UUID?) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var vault = Vault.shared
    @State private var naming = false
    @State private var name = ""
    @State private var search = ""
    var body: some View {
        NavigationStack {
            List {
                if allowRoot { Button { choose(nil); dismiss() } label: { Label(L("Ngoài cùng", "Top level"), systemImage: "house") } }
                Button { name = ""; naming = true } label: { Label(L("Album mới", "New album"), systemImage: "folder.badge.plus") }
                ForEach(vault.destinations(excluding: excluding).filter { search.isEmpty || $0.name.localizedStandardContains(search) }) { a in
                    Button { choose(a.id); dismiss() } label: { Label { VStack(alignment: .leading) { Text(a.name).foregroundStyle(Color.primary); if a.parent != nil { Text(vault.path(a.parent)).font(.footnote).foregroundStyle(.secondary) } } } icon: { Image(systemName: "folder") } }
                }
            }
            .searchable(text: $search, prompt: L("Tìm album", "Search albums")).navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("Hủy", "Cancel")) { dismiss() } } }
            .alert(L("Album mới", "New album"), isPresented: $naming) { TextField(L("Tên album", "Album name"), text: $name); Button(L("Tạo", "Create")) { let n = name.trimmingCharacters(in: .whitespaces); if !n.isEmpty { choose(vault.create(n, in: nil)); dismiss() } }; Button(L("Hủy", "Cancel"), role: .cancel) {} }
        }
    }
}

struct PasswordSheet: View {
    let album: UUID, done: () -> Void
    @State private var a = ""
    @State private var b = ""
    @State private var error = ""
    var body: some View {
        NavigationStack {
            Form {
                Section { SecureField(L("Mật khẩu", "Password"), text: $a); SecureField(L("Nhập lại mật khẩu", "Repeat password"), text: $b) } footer: { Text(error.isEmpty ? L("Album con bên trong cũng được che cùng.", "Sub-albums inside are hidden too.") : error).foregroundStyle(error.isEmpty ? Color.secondary : .red) }
            }.textContentType(.oneTimeCode).navigationTitle(L("Mật khẩu album", "Album password")).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(L("Hủy", "Cancel"), action: done) }
                ToolbarItem(placement: .confirmationAction) { Button(L("Lưu", "Save")) {
                    if a.count < 4 { error = L("Dùng ít nhất 4 ký tự.", "Use at least 4 characters.") } else if a != b { error = L("Hai lần nhập chưa giống nhau.", "The two entries don't match.") }
                    else { let s = Seal(a); Vault.shared.edit(album) { $0.lock = s }; Vault.shared.unlocked.insert(album); done() } } }
            }
        }.presentationDetents([.medium])
    }
}
