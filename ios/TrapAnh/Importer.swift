import SwiftUI
import PhotosUI
import Photos
import AVFoundation
import UniformTypeIdentifiers

enum ImportError: LocalizedError { case unreadable, save, live
    var errorDescription: String? {
        switch self { case .unreadable: L("Không đọc được tệp này", "This file can't be read"); case .save: L("Không lưu được vào kho", "It couldn't be saved to the vault"); case .live: L("Không lấy được phần động của Live Photo", "The Live Photo's motion couldn't be read") }
    }
}

/// Nhập từ thư viện Ảnh rồi hỏi xóa bản gốc bằng hộp thoại của iOS.
@MainActor @Observable final class Importer {
    static let shared = Importer()
    var total = 0
    var finished = 0
    var running = false
    var result: String?
    private(set) var failures: [String] = []
    /// Ảnh gốc đã vào kho an toàn, chờ người dùng cho phép xóa.
    @ObservationIgnored private var originals: [String] = []

    func run(_ results: [PHPickerResult], into album: UUID) {
        guard !results.isEmpty, !running else { return }
        running = true; total = results.count; finished = 0; failures = []; originals = []
        UIApplication.shared.isIdleTimerDisabled = true
        Task {
            for r in results {
                do { let safe = try await store(r, album); if safe, let id = r.assetIdentifier { originals.append(id) } }
                catch { failures.append(error.localizedDescription) }
                finished += 1
            }
            UIApplication.shared.isIdleTimerDisabled = false; running = false
            await finish()
        }
    }

    /// Trả về true khi đã giữ được đầy đủ bản gốc, tức là xóa bản gốc sẽ không mất gì.
    private func store(_ r: PHPickerResult, _ album: UUID) async throws -> Bool {
        let p = r.itemProvider, types = p.registeredContentTypes, movie = types.first { $0.conforms(to: .movie) }, still = types.first { $0.conforms(to: .image) }
        let live = types.contains { $0.conforms(to: .livePhoto) }
        let asset = r.assetIdentifier.flatMap { PHAsset.fetchAssets(withLocalIdentifiers: [$0], options: nil).firstObject }
        let isVideo = still == nil && movie != nil
        guard let type = isVideo ? movie : still else { throw ImportError.unreadable }
        let id = UUID(), file = id.uuidString + "." + (type.preferredFilenameExtension ?? (isVideo ? "mov" : "jpg")), dest = Vault.shared.url(file)
        try await Self.copy(p, type, to: dest)
        var made = [dest], liveFile: String?, complete = true
        do {
            if live || asset?.mediaSubtypes.contains(.photoLive) == true {
                if let asset, let res = PHAssetResource.assetResources(for: asset).first(where: { $0.type == .fullSizePairedVideo }) ?? PHAssetResource.assetResources(for: asset).first(where: { $0.type == .pairedVideo }) {
                    let f = id.uuidString + "-live.mov", o = PHAssetResourceRequestOptions(); o.isNetworkAccessAllowed = true
                    do { try await PHAssetResourceManager.default().writeData(for: res, toFile: Vault.shared.url(f), options: o); Self.protect(Vault.shared.url(f)); liveFile = f; made.append(Vault.shared.url(f)) }
                    catch { try? FileManager.default.removeItem(at: Vault.shared.url(f)); complete = false }
                } else { complete = false }
                if !complete { failures.append(L("Một Live Photo chỉ lưu được phần ảnh, nên bản gốc được giữ lại", "One Live Photo was saved as a still only, so its original is kept")) }
            }
            let x = try await Self.describe(id, file, dest, album, isVideo, p.suggestedName, liveFile, asset?.creationDate)
            made.append(Vault.shared.url(x.thumb))
            guard Vault.shared.add(x) else { throw ImportError.save }
            return complete
        } catch { made.forEach { try? FileManager.default.removeItem(at: $0) }; throw error }
    }

    nonisolated private static func protect(_ u: URL) { try? FileManager.default.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: u.path) }

    nonisolated private static func copy(_ p: NSItemProvider, _ type: UTType, to dest: URL) async throws {
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
            _ = p.loadFileRepresentation(for: type) { url, _, error in
                guard let url else { return c.resume(throwing: error ?? ImportError.unreadable) }
                do { try FileManager.default.copyItem(at: url, to: dest); protect(dest); c.resume() } catch { c.resume(throwing: error) }
            }
        }
    }

    /// Tạo ảnh xem trước và đọc thông tin. Không tạo được nghĩa là tệp hỏng: coi như chưa nhập.
    nonisolated static func describe(_ id: UUID, _ file: String, _ src: URL, _ album: UUID, _ isVideo: Bool, _ name: String?, _ live: String?, _ date: Date?) async throws -> Item {
        var size = CGSize.zero, secs = 0.0; let image: UIImage?
        if isVideo {
            let a = AVURLAsset(url: src), g = AVAssetImageGenerator(asset: a); g.appliesPreferredTrackTransform = true; g.maximumSize = CGSize(width: 900, height: 900)
            secs = try await a.load(.duration).seconds
            if let t = try await a.loadTracks(withMediaType: .video).first { let (s, m) = try await t.load(.naturalSize, .preferredTransform); let q = s.applying(m); size = CGSize(width: abs(q.width), height: abs(q.height)) }
            image = UIImage(cgImage: try await g.image(at: CMTime(seconds: min(0.3, secs / 3), preferredTimescale: 600)).image)
        } else { size = Pictures.pixelSize(src); image = Pictures.read(src, max: 600) }
        guard let data = image?.jpegData(compressionQuality: 0.8) else { throw ImportError.unreadable }
        let thumb = id.uuidString + "-thumb.jpg", dir = src.deletingLastPathComponent()
        try data.write(to: dir.appending(path: thumb), options: [.atomic, .completeFileProtection])
        func length(_ u: URL) -> Int64 { Int64((try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0) }
        return Item(id: id, album: album, file: file, thumb: thumb, live: live, video: isVideo, name: name ?? (isVideo ? "Video" : L("Ảnh", "Photo")), taken: date ?? .now,
                    width: Int(size.width), height: Int(size.height), seconds: secs.isFinite ? secs : 0, bytes: length(src) + (live.map { length(dir.appending(path: $0)) } ?? 0))
    }

    private func finish() async {
        let ok = originals.count, stored = total - failures.count
        var text = count(stored, "mục đã vào kho.", "item is in the vault.", "items are in the vault.")
        if !failures.isEmpty { text += "\n" + Set(failures).sorted().prefix(3).joined(separator: "\n") }
        if ok > 0, Settings.shared.askDelete {
            let status = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
            let found = PHAsset.fetchAssets(withLocalIdentifiers: originals, options: nil)
            if (status == .authorized || status == .limited), found.count > 0 {
                do {
                    // iOS tự hiện hộp hỏi "Cho phép xóa ảnh này?"; ảnh nằm trong Đã xóa gần đây 30 ngày.
                    try await PHPhotoLibrary.shared().performChanges { PHAssetChangeRequest.deleteAssets(found) }
                    text += "\n" + L("Bản gốc đã được xóa khỏi ứng dụng Ảnh.", "The originals were deleted from the Photos app.")
                    if found.count < ok { text += " " + L("\(ok - found.count) mục chưa xóa vì app không được cấp quyền xem.", "\(ok - found.count) were kept because the app can't access them.") }
                } catch { text += "\n" + L("Bản gốc vẫn còn trong ứng dụng Ảnh.", "The originals are still in the Photos app.") }
            } else { text += "\n" + L("Bản gốc vẫn còn. Để app xóa được, hãy cho phép truy cập Tất cả ảnh trong Cài đặt của iPhone.", "The originals are still there. To let the app delete them, allow access to All Photos in iPhone Settings.") }
        }
        result = text
    }

    /// Ảnh hoặc video chụp ngay trong app.
    func capture(image: UIImage?, movie: URL?, into album: UUID) {
        Task {
            let id = UUID(), v = movie != nil, file = id.uuidString + (v ? ".mov" : ".jpg"), dest = Vault.shared.url(file)
            do {
                if let movie { try FileManager.default.copyItem(at: movie, to: dest); Self.protect(dest); try? FileManager.default.removeItem(at: movie) }
                else if let d = image?.jpegData(compressionQuality: 0.95) { try d.write(to: dest, options: .completeFileProtection) } else { throw ImportError.unreadable }
                let x = try await Self.describe(id, file, dest, album, v, nil, nil, .now)
                guard Vault.shared.add(x) else { throw ImportError.save }
            } catch { try? FileManager.default.removeItem(at: dest); result = error.localizedDescription }
        }
    }
}

/// Lưu ngược ra ứng dụng Ảnh, giữ nguyên Live Photo.
enum Exporter {
    @MainActor static func save(_ list: [Item]) async -> String {
        guard [.authorized, .limited].contains(await PHPhotoLibrary.requestAuthorization(for: .addOnly)) else { return L("Hãy cho phép app thêm ảnh trong Cài đặt của iPhone.", "Allow the app to add photos in iPhone Settings.") }
        let v = Vault.shared, jobs = list.map { (v.url($0.file), $0.live.map(v.url), $0.video, $0.taken) }
        do {
            try await PHPhotoLibrary.shared().performChanges {
                for (file, live, video, date) in jobs { let r = PHAssetCreationRequest.forAsset(); r.creationDate = date; r.addResource(with: video ? .video : .photo, fileURL: file, options: nil); if let live { r.addResource(with: .pairedVideo, fileURL: live, options: nil) } }
            }
            return L("Đã lưu vào ứng dụng Ảnh", "Saved to Photos")
        } catch { return error.localizedDescription }
    }
}

struct PhotoPicker: UIViewControllerRepresentable {
    var done: ([PHPickerResult]) -> Void
    func makeCoordinator() -> C { C(done) }
    func makeUIViewController(context: Context) -> PHPickerViewController {
        var c = PHPickerConfiguration(photoLibrary: .shared()); c.filter = .any(of: [.images, .videos]); c.selectionLimit = 0; c.preferredAssetRepresentationMode = .current
        let v = PHPickerViewController(configuration: c); v.delegate = context.coordinator; return v
    }
    func updateUIViewController(_ v: PHPickerViewController, context: Context) {}
    final class C: NSObject, PHPickerViewControllerDelegate { let done: ([PHPickerResult]) -> Void; init(_ d: @escaping ([PHPickerResult]) -> Void) { done = d }
        func picker(_ picker: PHPickerViewController, didFinishPicking r: [PHPickerResult]) { done(r) } }
}

struct CameraPicker: UIViewControllerRepresentable {
    var done: (UIImage?, URL?) -> Void
    func makeCoordinator() -> C { C(done) }
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let v = UIImagePickerController(); v.sourceType = .camera; v.mediaTypes = [UTType.image.identifier, UTType.movie.identifier]; v.videoQuality = .typeHigh; v.delegate = context.coordinator; return v
    }
    func updateUIViewController(_ v: UIImagePickerController, context: Context) {}
    final class C: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate { let done: (UIImage?, URL?) -> Void; init(_ d: @escaping (UIImage?, URL?) -> Void) { done = d }
        func imagePickerController(_ p: UIImagePickerController, didFinishPickingMediaWithInfo i: [UIImagePickerController.InfoKey: Any]) { done(i[.originalImage] as? UIImage, i[.mediaURL] as? URL) }
        func imagePickerControllerDidCancel(_ p: UIImagePickerController) { done(nil, nil) } }
}
