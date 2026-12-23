import SwiftUI
import ImageIO
import AVFoundation

struct Album: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var parent: UUID?
    var lock: Seal? = nil
    var deleted: Date? = nil
    var created = Date.now
    static func == (a: Album, b: Album) -> Bool { a.id == b.id && a.name == b.name && a.parent == b.parent && a.lock == b.lock && a.deleted == b.deleted }
    func hash(into h: inout Hasher) { h.combine(id) }
}

struct Item: Codable, Identifiable, Hashable {
    var id = UUID()
    var album: UUID
    var file: String
    var thumb: String
    var live: String?
    var video = false
    var name: String
    var taken: Date
    var added = Date.now
    var width = 0
    var height = 0
    var seconds = 0.0
    var bytes: Int64 = 0
    var favorite = false
    var deleted: Date? = nil
}

private struct Library: Codable { var albums: [Album] = []; var items: [Item] = [] }

struct Confirm: Identifiable {
    let id = UUID()
    var title: String
    var text: String
    var button: String
    var action: @MainActor () -> Void
}

@MainActor @Observable final class Vault {
    static let shared = Vault()
    private(set) var albums: [UUID: Album] = [:]
    private(set) var items: [UUID: Item] = [:]
    private(set) var loadError: String?
    var unlocked: Set<UUID> = []
    var confirm: Confirm?
    var notice: String?
    @ObservationIgnored let root: URL
    @ObservationIgnored private let index: URL

    private init() {
        root = URL.applicationSupportDirectory.appending(path: "Vault"); index = root.appending(path: "library.json")
        // iOS mã hóa các tệp này bằng mật mã iPhone; máy khóa thì không đọc được.
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
        load()
    }
    func load() {
        guard FileManager.default.fileExists(atPath: index.path) else { loadError = nil; return }
        do {
            let l = try JSONDecoder().decode(Library.self, from: Data(contentsOf: index))
            albums = Dictionary(l.albums.map { ($0.id, $0) }) { a, _ in a }; items = Dictionary(l.items.map { ($0.id, $0) }) { a, _ in a }; loadError = nil
        } catch { loadError = error.localizedDescription } // không ghi đè khi chưa đọc được
    }
    @discardableResult func save() -> Bool {
        guard loadError == nil else { return false }
        do { try JSONEncoder().encode(Library(albums: Array(albums.values), items: Array(items.values))).write(to: index, options: [.atomic, .completeFileProtection]); return true }
        catch { notice = L("Chưa lưu được thay đổi: ", "Couldn't save the change: ") + error.localizedDescription; return false }
    }
    func url(_ file: String) -> URL { root.appending(path: file) }

    // MARK: Cây album: mỗi album chỉ nhớ album cha, nên lồng bao nhiêu cấp cũng được
    func chain(_ id: UUID?) -> [Album] {
        var r: [Album] = [], seen = Set<UUID>(), cur = id
        while let c = cur, let a = albums[c], seen.insert(c).inserted { r.insert(a, at: 0); cur = a.parent }
        return r
    }
    func path(_ id: UUID?) -> String { chain(id).map(\.name).joined(separator: " › ") }
    func isLive(_ id: UUID?) -> Bool { let c = chain(id); return !c.isEmpty && c.allSatisfy { $0.deleted == nil } }
    func isOpen(_ id: UUID?) -> Bool { chain(id).allSatisfy { $0.lock == nil || unlocked.contains($0.id) } }
    func children(_ id: UUID?) -> [Album] { albums.values.filter { $0.parent == id && $0.deleted == nil }.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending } }
    func subtree(_ id: UUID) -> Set<UUID> {
        var r: Set<UUID> = [], stack = [id]; let by = Dictionary(grouping: albums.values, by: \.parent)
        while let x = stack.popLast() { if r.insert(x).inserted { stack += (by[x] ?? []).map(\.id) } }
        return r
    }
    func sorted(_ l: [Item]) -> [Item] {
        switch Settings.shared.sort {
        case .newest: l.sorted { $0.taken > $1.taken }; case .oldest: l.sorted { $0.taken < $1.taken }
        case .added: l.sorted { $0.added > $1.added }; case .name: l.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        }
    }
    func contents(_ album: UUID) -> [Item] { sorted(items.values.filter { $0.album == album && $0.deleted == nil }) }
    func everything() -> [Item] {
        let ok = Set(albums.keys.filter { isLive($0) && isOpen($0) }); return sorted(items.values.filter { $0.deleted == nil && ok.contains($0.album) })
    }
    func destinations(excluding: Set<UUID> = []) -> [Album] {
        albums.values.filter { !excluding.contains($0.id) && isLive($0.id) && isOpen($0.id) }.sorted { path($0.id).localizedStandardCompare(path($1.id)) == .orderedAscending }
    }

    // MARK: Thay đổi
    @discardableResult func create(_ name: String, in parent: UUID?) -> UUID { let a = Album(name: name, parent: parent); albums[a.id] = a; save(); return a.id }
    func edit(_ id: UUID, _ f: (inout Album) -> Void) { guard var a = albums[id] else { return }; f(&a); albums[id] = a; save() }
    func edit(_ ids: some Sequence<UUID>, _ f: (inout Item) -> Void) { for i in ids { if var x = items[i] { f(&x); items[i] = x } }; save() }
    func add(_ x: Item) -> Bool { items[x.id] = x; if save() { return true }; items[x.id] = nil; return false }
    func copy(_ ids: some Sequence<UUID>, to album: UUID) { // bản sao dùng chung tệp gốc
        for i in ids { if var x = items[i] { x.id = UUID(); x.album = album; x.added = .now; items[x.id] = x } }; save()
    }
    func trash(_ ids: [UUID], done: @escaping @MainActor () -> Void = {}) {
        guard !ids.isEmpty else { return }
        confirm = Confirm(title: ids.count == 1 ? L("Xóa?", "Delete?") : L("Xóa \(ids.count) mục?", "Delete \(ids.count) items?"),
            text: ids.count == 1 ? L("Mục này sẽ chuyển vào Thùng rác.", "This item will be moved to the Trash.") : L("Các mục này sẽ chuyển vào Thùng rác.", "These items will be moved to the Trash."), button: L("Xóa", "Delete")) { [self] in
            edit(ids) { $0.deleted = .now }; done()
        }
    }
    /// Xóa hẳn. Ghi danh mục trước, xóa tệp sau; tệp còn bản sao khác dùng thì giữ lại.
    func erase(items ids: Set<UUID>, albums gone: Set<UUID> = []) {
        let files = ids.compactMap { items[$0] }.flatMap { [$0.file, $0.thumb, $0.live].compactMap { $0 } }, before = (items, albums)
        ids.forEach { items[$0] = nil }; gone.forEach { albums[$0] = nil }
        guard save() else { (items, albums) = before; return }
        let used = Set(items.values.flatMap { [$0.file, $0.thumb, $0.live].compactMap { $0 } })
        for f in Set(files).subtracting(used) { try? FileManager.default.removeItem(at: url(f)) }
    }
}

// MARK: - Ảnh

enum Pictures {
    static let cache: NSCache<NSString, UIImage> = { let c = NSCache<NSString, UIImage>(); c.countLimit = 500; return c }()
    /// Đọc ảnh ở đúng cỡ cần hiện để không tốn bộ nhớ.
    nonisolated static func read(_ url: URL, max: CGFloat) -> UIImage? {
        guard let s = CGImageSourceCreateWithURL(url as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        let o: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: max, kCGImageSourceShouldCacheImmediately: true]
        return CGImageSourceCreateThumbnailAtIndex(s, 0, o as CFDictionary).map { UIImage(cgImage: $0) }
    }
    nonisolated static func pixelSize(_ url: URL) -> CGSize {
        guard let s = CGImageSourceCreateWithURL(url as CFURL, nil), let p = CGImageSourceCopyPropertiesAtIndex(s, 0, nil) as? [CFString: Any],
              let w = p[kCGImagePropertyPixelWidth] as? CGFloat, let h = p[kCGImagePropertyPixelHeight] as? CGFloat else { return .zero }
        return (p[kCGImagePropertyOrientation] as? UInt32 ?? 1) > 4 ? CGSize(width: h, height: w) : CGSize(width: w, height: h)
    }
}

struct Thumb: View {
    let url: URL
    @State private var image: UIImage?
    var body: some View {
        Color(.secondarySystemBackground).overlay { if let image { Image(uiImage: image).resizable().scaledToFill() } }.clipped()
            .task(id: url) {
                let k = url.lastPathComponent as NSString
                if let c = Pictures.cache.object(forKey: k) { image = c; return }
                let u = url, i = await Task.detached(priority: .userInitiated) { Pictures.read(u, max: 420) }.value
                if let i { Pictures.cache.setObject(i, forKey: k) }
                if !Task.isCancelled { image = i }
            }
    }
}
