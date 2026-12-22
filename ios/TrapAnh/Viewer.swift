import SwiftUI
import AVKit

struct Viewer: View {
    @State var ids: [UUID]
    @State private var at: UUID?
    @State private var vault = Vault.shared
    @State private var panel: Panel?
    @State private var playing: Item?
    @State private var show = false
    @State private var message: String?
    @Environment(\.dismiss) private var dismiss
    enum Panel: Int, Identifiable { case move, copy, info; var id: Int { rawValue } }
    init(ids: [UUID], start: UUID) { _ids = State(initialValue: ids); _at = State(initialValue: start) }
    private var item: Item? { at.flatMap { vault.items[$0] } }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Button { dismiss() } label: { Image(systemName: "chevron.left").frame(width: 48, height: 48) }.accessibilityLabel(L("Đóng", "Close"))
                Spacer(); Text(L("\((at.flatMap(ids.firstIndex) ?? 0) + 1) trên \(ids.count)", "\((at.flatMap(ids.firstIndex) ?? 0) + 1) of \(ids.count)")).font(.headline); Spacer()
                if let x = item, x.live != nil { Button { playing = x } label: { Image(systemName: "livephoto.play").frame(width: 48, height: 48) }.accessibilityLabel(L("Phát Live Photo", "Play Live Photo")) } else { Color.clear.frame(width: 48, height: 48) }
            }
            ScrollView(.horizontal) {
                LazyHStack(spacing: 0) { ForEach(ids, id: \.self) { i in page(i).containerRelativeFrame([.horizontal, .vertical]) } }.scrollTargetLayout()
            }.scrollTargetBehavior(.paging).scrollPosition(id: $at).scrollIndicators(.hidden)
            HStack {
                Menu {
                    if let x = item {
                        Button { Task { message = await Exporter.save([x]) } } label: { Label(L("Lưu vào Ảnh", "Save to Photos"), systemImage: "square.and.arrow.down") }
                        ShareLink(item: vault.url(x.file)) { Label(L("Chia sẻ", "Share"), systemImage: "square.and.arrow.up") }
                        Button { panel = .move } label: { Label(L("Chuyển sang album khác", "Move to another album"), systemImage: "folder") }
                        Button { panel = .copy } label: { Label(L("Sao chép sang album khác", "Copy to another album"), systemImage: "doc.on.doc") }
                    }
                } label: { icon("square.and.arrow.up") }.accessibilityLabel(L("Lưu, chuyển hoặc chia sẻ", "Save, move or share"))
                Button { show = true } label: { icon("play.fill") }.accessibilityLabel(L("Trình chiếu", "Slideshow"))
                Button { if let at { vault.edit([at]) { $0.favorite.toggle() } } } label: { icon(item?.favorite == true ? "heart.fill" : "heart") }.accessibilityLabel(L("Yêu thích", "Favorite"))
                Button { panel = .info } label: { icon("info.circle") }.accessibilityLabel(L("Thông tin", "Details"))
                Button { if let at { vault.trash([at]) { drop(at) } } } label: { icon("trash") }.accessibilityLabel(L("Xóa", "Delete"))
            }
        }
        .foregroundStyle(.white).background(Color.black.ignoresSafeArea()).environment(\.colorScheme, .dark).confirmHost()
        .alert(message ?? "", isPresented: bind($message)) { Button("OK") {} }
        .sheet(item: $panel) { p in
            if p == .info { if let item { Info(item: item).presentationDetents([.medium]) } }
            else { AlbumPicker(title: p == .move ? L("Chuyển vào", "Move to") : L("Sao chép vào", "Copy to")) { d in if let d, let at { if p == .move { vault.edit([at]) { $0.album = d } } else { vault.copy([at], to: d) } } } }
        }
        .fullScreenCover(item: $playing) { x in MoviePlayer(url: vault.url(x.live ?? x.file)) }
        .fullScreenCover(isPresented: $show) { Slideshow(ids: ids, start: at) }
    }
    private func icon(_ n: String) -> some View { Image(systemName: n).font(.title2).frame(maxWidth: .infinity, minHeight: 54).contentShape(.rect) }
    private func drop(_ id: UUID) {
        guard let i = ids.firstIndex(of: id) else { return }; ids.remove(at: i)
        if ids.isEmpty { dismiss() } else { at = ids[min(i, ids.count - 1)] }
    }
    @ViewBuilder private func page(_ id: UUID) -> some View {
        if let x = vault.items[id] {
            if x.video { FullImage(url: vault.url(x.thumb)).overlay { Button { playing = x } label: { Image(systemName: "play.circle.fill").font(.system(size: 76)).foregroundStyle(.white, .black.opacity(0.5)) }.accessibilityLabel(L("Phát video", "Play video")) } }
            else { ZoomImage(url: vault.url(x.file)) }
        }
    }
}

private struct Info: View { let item: Item
    var body: some View { List {
        LabeledContent(L("Tên", "Name"), value: item.name); LabeledContent(L("Ngày chụp", "Taken"), value: item.taken.formatted(date: .long, time: .shortened))
        LabeledContent(L("Kích thước", "Dimensions"), value: "\(item.width) × \(item.height)"); LabeledContent(L("Dung lượng", "Size"), value: item.bytes.formatted(.byteCount(style: .file)))
        LabeledContent("Album", value: Vault.shared.path(item.album)) } }
}

struct FullImage: View {
    let url: URL
    @State private var image: UIImage?
    var body: some View { ZStack { Color.clear; if let image { Image(uiImage: image).resizable().scaledToFit() } }.task(id: url) { let u = url; image = await Task.detached { Pictures.read(u, max: 2200) }.value } }
}

/// Chụm để phóng to, chạm hai lần để phóng/thu.
private struct ZoomImage: View {
    let url: URL
    @State private var image: UIImage?
    var body: some View { ZStack { Color.clear; if let image { ZoomScroll(image: image) } }.task(id: url) { let u = url; image = await Task.detached { Pictures.read(u, max: 3600) }.value }.onDisappear { image = nil } }
}
private struct ZoomScroll: UIViewRepresentable {
    let image: UIImage
    func makeCoordinator() -> C { C() }
    func makeUIView(context: Context) -> UIScrollView {
        let s = UIScrollView(), v = context.coordinator.view; s.delegate = context.coordinator; s.maximumZoomScale = 5; s.showsVerticalScrollIndicator = false; s.showsHorizontalScrollIndicator = false; s.contentInsetAdjustmentBehavior = .never
        v.contentMode = .scaleAspectFit; v.frame = s.bounds; v.autoresizingMask = [.flexibleWidth, .flexibleHeight]; s.addSubview(v)
        let t = UITapGestureRecognizer(target: context.coordinator, action: #selector(C.tap)); t.numberOfTapsRequired = 2; s.addGestureRecognizer(t); return s
    }
    func updateUIView(_ s: UIScrollView, context: Context) { context.coordinator.view.image = image }
    final class C: NSObject, UIScrollViewDelegate { let view = UIImageView()
        func viewForZooming(in s: UIScrollView) -> UIView? { view }
        @objc func tap(_ g: UITapGestureRecognizer) { guard let s = g.view as? UIScrollView else { return }
            if s.zoomScale > 1 { s.setZoomScale(1, animated: true) } else { let p = g.location(in: view), w = s.bounds.width / 2.5, h = s.bounds.height / 2.5; s.zoom(to: CGRect(x: p.x - w / 2, y: p.y - h / 2, width: w, height: h), animated: true) } } }
}

private struct MoviePlayer: View {
    @State private var player: AVPlayer
    @Environment(\.dismiss) private var dismiss
    init(url: URL) { _player = State(initialValue: AVPlayer(url: url)) }
    var body: some View {
        VideoPlayer(player: player).ignoresSafeArea().background(.black).onAppear { try? AVAudioSession.sharedInstance().setCategory(.playback); player.play() }.onDisappear { player.pause() }
            .overlay(alignment: .topLeading) { Button { dismiss() } label: { Image(systemName: "xmark").font(.headline).foregroundStyle(.white).frame(width: 46, height: 46).background(.black.opacity(0.6), in: .circle) }.padding(.leading, 12).padding(.top, 52).accessibilityLabel(L("Đóng", "Close")) }
    }
}

// MARK: - Trình chiếu

struct Slideshow: View {
    let ids: [UUID], start: UUID?
    @State private var set = Settings.shared
    @State private var list: [UUID] = []
    @State private var i = 0
    @State private var on = true
    @State private var controls = true
    @State private var player: AVPlayer?
    @State private var empty = false
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        if list.isEmpty { options } else { stage }
    }
    private var options: some View {
        NavigationStack {
            Form {
                Picker(L("Mỗi ảnh hiện", "Show each photo for"), selection: $set.slideSeconds) { ForEach([2, 3, 5, 8, 10, 15, 30], id: \.self) { Text(L("\($0) giây", "\($0) seconds")) } }
                Toggle(L("Trộn ngẫu nhiên", "Shuffle"), isOn: $set.slideShuffle); Toggle(L("Lặp lại", "Repeat"), isOn: $set.slideLoop); Toggle(L("Chiếu cả video", "Include videos"), isOn: $set.slideVideos)
                Section { Button { begin() } label: { Text(L("Bắt đầu", "Start slideshow")).font(.headline).frame(maxWidth: .infinity) } } footer: { if empty { Text(L("Không có ảnh nào để chiếu.", "There are no photos to show.")).foregroundStyle(.red) } }
            }.navigationTitle(L("Trình chiếu", "Slideshow")).navigationBarTitleDisplayMode(.inline).toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("Hủy", "Cancel")) { dismiss() } } }
        }
    }
    private func begin() {
        var l = ids.filter { id in Vault.shared.items[id].map { !$0.video || set.slideVideos } ?? false }
        if l.isEmpty { empty = true; return }
        if set.slideShuffle { l.shuffle(); if let start, let k = l.firstIndex(of: start) { l.swapAt(0, k) } } else { i = start.flatMap(l.firstIndex) ?? 0 }
        UIApplication.shared.isIdleTimerDisabled = true; list = l
    }
    private var item: Item? { list.indices.contains(i) ? Vault.shared.items[list[i]] : nil }
    private var stage: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if let x = item { Group { if x.video, let player { PlayerLayer(player: player) } else { FullImage(url: Vault.shared.url(x.video ? x.thumb : x.file)) } }.id("\(i)").transition(.opacity).ignoresSafeArea() }
            Color.clear.contentShape(.rect).onTapGesture { withAnimation { controls.toggle() } }
            if controls { VStack {
                HStack { button("xmark", L("Đóng", "Close")) { dismiss() }; Spacer(); Text(L("\(i + 1) trên \(list.count)", "\(i + 1) of \(list.count)")).font(.headline); Spacer(); Color.clear.frame(width: 56, height: 52) }.background(.black.opacity(0.5))
                Spacer()
                HStack(spacing: 36) { button("backward.fill", L("Mục trước", "Previous")) { move(-1) }; button(on ? "pause.fill" : "play.fill", on ? L("Tạm dừng", "Pause") : L("Chiếu tiếp", "Resume")) { if !on, !set.slideLoop, i == list.count - 1 { i = 0 }; on.toggle() }; button("forward.fill", L("Mục tiếp", "Next")) { move(1) } }.frame(maxWidth: .infinity).background(.black.opacity(0.5))
            }.transition(.opacity) }
        }
        .foregroundStyle(.white).statusBarHidden(!controls)
        .task(id: "\(i)-\(on)") { await run() }
        .task(id: "\(controls)-\(on)") { if controls, on { try? await Task.sleep(for: .seconds(2.5)); if !Task.isCancelled { withAnimation { controls = false } } } }
        .onDisappear { player?.pause(); UIApplication.shared.isIdleTimerDisabled = false }
    }
    private func button(_ n: String, _ t: String, _ f: @escaping () -> Void) -> some View { Button(action: f) { Image(systemName: n).font(.title2).frame(width: 56, height: 52) }.accessibilityLabel(t) }
    private func move(_ d: Int) { player?.pause(); player = nil; withAnimation(.easeInOut(duration: 0.5)) { i = (i + d + list.count) % list.count } }
    private func next() { if !set.slideLoop, i == list.count - 1 { on = false; withAnimation { controls = true } } else if list.count == 1 { player?.seek(to: .zero); on = false; Task { on = true } } else { move(1) } }
    private func run() async {
        guard let x = item else { return }
        if !on { player?.pause(); return }
        if x.video { // chiếu hết video rồi mới sang mục sau
            let p = player ?? AVPlayer(url: Vault.shared.url(x.file)); player = p; p.play()
            while !Task.isCancelled { try? await Task.sleep(for: .milliseconds(250)); if p.currentItem?.status == .failed { break }; if let d = p.currentItem?.duration.seconds, d.isFinite, d > 0, p.currentTime().seconds >= d - 0.15 { break } }
        } else { try? await Task.sleep(for: .seconds(set.slideSeconds)) }
        if !Task.isCancelled { next() }
    }
}

private struct PlayerLayer: UIViewRepresentable { let player: AVPlayer
    final class V: UIView { override static var layerClass: AnyClass { AVPlayerLayer.self } }
    func makeUIView(context: Context) -> V { let v = V(); (v.layer as? AVPlayerLayer)?.videoGravity = .resizeAspect; return v }
    func updateUIView(_ v: V, context: Context) { (v.layer as? AVPlayerLayer)?.player = player } }
