import SwiftUI

@main struct TrapAnhApp: App {
    @State private var cover = PrivacyCover()
    var body: some Scene { WindowGroup { RootView().tint(Settings.shared.theme.tint).onAppear { cover.start() } } }
}

/// Che nội dung ngay khi rời app, kể cả trong ảnh chụp của trình chuyển ứng dụng, rồi tự khóa.
@MainActor final class PrivacyCover {
    private var view: UIView?, left: Date?, started = false
    func start() {
        guard !started else { return }; started = true; let n = NotificationCenter.default
        n.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.show() } }
        n.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.view?.removeFromSuperview(); self?.view = nil } }
        n.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.left = .now; if Settings.shared.autoLockMinutes == 0 { Self.lock() } } }
        n.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated {
            if let l = self?.left, Date.now.timeIntervalSince(l) >= Double(Settings.shared.autoLockMinutes) * 60 { Self.lock() }
            if Vault.shared.loadError != nil { Vault.shared.load() }
        } }
    }
    private static var window: UIWindow? { UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first }
    private func show() {
        guard view == nil, let w = Self.window else { return }
        let v = UIView(frame: w.bounds); v.backgroundColor = UIColor(Settings.shared.theme.color); v.autoresizingMask = [.flexibleWidth, .flexibleHeight]; w.addSubview(v); view = v
    }
    static func lock() { window?.rootViewController?.dismiss(animated: false); Vault.shared.unlocked = []; Vault.shared.confirm = nil; AppLock.shared.locked = true }
}

struct RootView: View {
    @State private var lock = AppLock.shared
    var body: some View {
        if lock.locked { LockView() } else { MainView() }
    }
}

struct MainView: View {
    @State private var importer = Importer.shared
    @State private var vault = Vault.shared
    var body: some View {
        TabView {
            AlbumsTab().tabItem { Label("Album", systemImage: "folder") }
            AllTab().tabItem { Label(L("Tất cả", "All"), systemImage: "square.grid.2x2") }
            TrashTab().tabItem { Label(L("Thùng rác", "Trash"), systemImage: "trash") }
            SettingsTab().tabItem { Label(L("Cài đặt", "Settings"), systemImage: "gearshape") }
        }
        .overlay(alignment: .bottom) {
            if importer.running {
                VStack(alignment: .leading, spacing: 6) {
                    Text(L("Đang nhập \(min(importer.finished + 1, importer.total)) trên \(importer.total)", "Importing \(min(importer.finished + 1, importer.total)) of \(importer.total)")).font(.subheadline.bold())
                    Text(L("Giữ app mở cho đến khi xong.", "Keep the app open until it finishes.")).font(.footnote)
                    ProgressView(value: Double(importer.finished), total: Double(max(1, importer.total)))
                }.padding(14).background(.thickMaterial, in: .rect(cornerRadius: 16)).padding(.horizontal, 16).padding(.bottom, 70)
            }
        }
        .confirmHost()
        .alert(L("Nhập xong", "Import finished"), isPresented: Binding { importer.result != nil } set: { if !$0 { importer.result = nil } }) { Button("OK") {} } message: { Text(importer.result ?? "") }
        .alert(vault.notice ?? "", isPresented: Binding { vault.notice != nil } set: { if !$0 { vault.notice = nil } }) { Button("OK") {} }
        .alert(L("Chưa đọc được danh mục ảnh", "The photo index can't be read"), isPresented: .constant(vault.loadError != nil)) { Button(L("Thử lại", "Try again")) { vault.load() } } message: { Text(vault.loadError ?? "") }
    }
}

// MARK: - Hộp xác nhận xóa

private struct ConfirmHost: ViewModifier {
    @State private var vault = Vault.shared
    func body(content: Content) -> some View {
        content.overlay {
            if let c = vault.confirm {
                ZStack {
                    Color.black.opacity(0.55).ignoresSafeArea().onTapGesture { vault.confirm = nil }
                    VStack(spacing: 14) {
                        Text(c.title).font(.title2.bold()).multilineTextAlignment(.center)
                        Text(c.text).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        Button { vault.confirm = nil; c.action() } label: { Text(c.button).font(.headline).foregroundStyle(.white).frame(maxWidth: .infinity, minHeight: 52).background(Color(red: 0.85, green: 0.21, blue: 0.21), in: .capsule) }
                    }
                    .padding(.top, 58).padding([.horizontal, .bottom], 22).frame(maxWidth: 400).background(Color(.systemBackground), in: .rect(cornerRadius: 28))
                    .overlay(alignment: .topTrailing) { Button { vault.confirm = nil } label: { Image(systemName: "xmark").font(.title3).frame(width: 48, height: 48) }.foregroundStyle(.secondary).padding(6).accessibilityLabel(L("Đóng", "Close")) }
                    .overlay(alignment: .top) { Image(systemName: "xmark.bin.fill").font(.system(size: 34)).foregroundStyle(.white).frame(width: 82, height: 82).background(Color(red: 0.85, green: 0.21, blue: 0.21), in: .circle).offset(y: -41).accessibilityHidden(true) }
                    .padding(20)
                }.accessibilityAddTraits(.isModal)
            }
        }
    }
}
extension View { func confirmHost() -> some View { modifier(ConfirmHost()) } }

// MARK: - Màn hình khóa

struct LockView: View {
    enum Stage { case enter, choose, again(String) }
    @State private var lock = AppLock.shared
    @State private var stage = Stage.enter
    @State private var length = 6
    @State private var code = ""
    @State private var message = ""
    @State private var recovery: String?
    @State private var asking = false
    @State private var typed = ""
    @State private var shake = 0
    @State private var now = Date.now
    var changing: (() -> Void)? // đặt lại mã từ Cài đặt

    private var need: Int { if case .enter = stage { lock.pin?.length ?? 6 } else { length } }
    private var wait: Int { max(0, Int(lock.retryAt.timeIntervalSince(now).rounded(.up))) }
    private var title: String { switch stage { case .enter: L("Nhập mã PIN", "Enter PIN"); case .choose: L("Tạo mã PIN", "Create a PIN"); case .again: L("Nhập lại mã PIN", "Repeat your PIN") } }

    var body: some View {
        VStack(spacing: 0) {
            Spacer()
            Image(systemName: "photo.on.rectangle.angled").font(.system(size: 60)).foregroundStyle(.yellow).accessibilityHidden(true)
            Text(title).font(.title.bold()).padding(.top, 18)
            Text(wait > 0 ? L("Thử lại sau \(wait) giây", "Try again in \(wait) seconds") : message).font(.subheadline).multilineTextAlignment(.center).frame(minHeight: 44).padding(.horizontal, 30)
            if case .choose = stage {
                HStack(spacing: 6) { ForEach([4, 6, 8], id: \.self) { n in
                    Button { length = n; code = "" } label: { Text(L("\(n) số", "\(n) digits")).font(.headline).frame(maxWidth: .infinity, minHeight: 44).background(n == length ? Color.yellow : .clear, in: .rect(cornerRadius: 10)).foregroundStyle(n == length ? .black : .white) }.accessibilityAddTraits(n == length ? .isSelected : [])
                } }.padding(4).background(.black.opacity(0.22), in: .rect(cornerRadius: 14)).frame(maxWidth: 300).padding(.bottom, 14)
            }
            HStack(spacing: 16) { ForEach(0..<need, id: \.self) { i in Circle().fill(i < code.count ? Color.yellow : .clear).stroke(.yellow, lineWidth: 2).frame(width: 14, height: 14) } }.padding(.vertical, 12).accessibilityLabel(L("Đã nhập \(code.count) trên \(need) số", "\(code.count) of \(need) digits entered"))
            Spacer()
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 14), count: 3), spacing: 14) {
                ForEach(1..<10, id: \.self) { key("\($0)") }
                if case .enter = stage, Settings.shared.faceID, AppLock.biometryName != nil { Button { Task { await biometric() } } label: { Image(systemName: "faceid").font(.title).frame(maxWidth: .infinity, minHeight: 66) }.accessibilityLabel(AppLock.biometryName ?? "") } else { Color.clear.frame(height: 66) }
                key("0")
                Button { if !code.isEmpty { code.removeLast() } } label: { Image(systemName: "delete.left").font(.title2).frame(maxWidth: .infinity, minHeight: 66) }.accessibilityLabel(L("Xóa một số", "Delete a digit"))
            }.frame(maxWidth: 310).disabled(wait > 0).opacity(wait > 0 ? 0.4 : 1)
            HStack(spacing: 24) {
                if let changing { Button(L("Hủy", "Cancel"), action: changing) }
                else if case .enter = stage, lock.pin != nil { Button(L("Quên mã PIN?", "Forgot PIN?")) { typed = ""; asking = true } }
                Button(Settings.shared.english ? "Tiếng Việt" : "English") { Settings.shared.english.toggle(); message = "" }
            }.font(.subheadline.weight(.semibold)).frame(minHeight: 60)
        }
        .foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity).background(Settings.shared.theme.color.ignoresSafeArea())
        .sensoryFeedback(.error, trigger: shake)
        .task { if changing != nil || lock.pin == nil { stage = .choose; message = L("Chọn độ dài, rồi nhập mã.", "Choose a length, then enter your PIN.") } else if Settings.shared.faceID { await biometric() } }
        .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { now = $0 }
        .alert(L("Đặt lại mã PIN", "Reset PIN"), isPresented: $asking) {
            TextField(L("Mã khôi phục", "Recovery code"), text: $typed).textInputAutocapitalization(.characters).autocorrectionDisabled()
            Button(L("Tiếp tục", "Continue")) { if lock.checkRecovery(typed) { code = ""; stage = .choose; message = L("Chọn mã PIN mới.", "Choose a new PIN.") } else { message = L("Mã khôi phục chưa đúng.", "That recovery code is not correct."); shake += 1 } }
            Button(L("Hủy", "Cancel"), role: .cancel) {}
        } message: { Text(L("Nhập mã khôi phục bạn nhận được khi tạo mã PIN.", "Enter the recovery code you got when you created your PIN.")) }
        .sheet(isPresented: Binding { recovery != nil } set: { if !$0 { recovery = nil } }) { RecoverySheet(code: recovery ?? "") { recovery = nil; lock.locked = false }.interactiveDismissDisabled() }
    }
    private func key(_ n: String) -> some View {
        Button { press(n) } label: { Text(n).font(.title.weight(.medium)).frame(maxWidth: .infinity, minHeight: 66).background(.black.opacity(0.22), in: .rect(cornerRadius: 18)) }
    }
    private func press(_ n: String) {
        guard code.count < need else { return }; code += n; guard code.count == need else { return }
        let c = code; Task { try? await Task.sleep(for: .milliseconds(120)); code = ""; submit(c) }
    }
    private func submit(_ c: String) {
        switch stage {
        case .enter: if lock.check(c) { message = ""; lock.locked = false } else { now = .now; message = L("Mã PIN chưa đúng.", "That PIN is not correct."); shake += 1 }
        case .choose: stage = .again(c); message = L("Nhập lại đúng mã vừa chọn.", "Enter the same PIN again.")
        case .again(let first):
            guard c == first else { stage = .choose; shake += 1; message = L("Hai lần nhập chưa giống nhau. Chọn lại mã PIN.", "The two entries don't match. Choose your PIN again."); return }
            let isNew = lock.pin == nil
            guard lock.setPin(c) else { stage = .choose; message = L("Chưa lưu được mã PIN. Hãy thử lại.", "The PIN couldn't be saved. Try again."); return }
            if let changing { changing() } else if isNew { recovery = lock.newRecovery() } else { lock.locked = false }
        }
    }
    private func biometric() async { if case .enter = stage, lock.locked, await lock.biometric() { lock.locked = false } }
}

struct RecoverySheet: View {
    var code: String, done: () -> Void
    @State private var copied = false
    var body: some View {
        VStack(spacing: 18) {
            Text(L("Lưu lại mã khôi phục", "Save your recovery code")).font(.title2.bold())
            Text(L("Đây là cách duy nhất để đặt lại mã PIN hoặc mật khẩu album khi bạn quên. Mã chỉ hiện một lần, hãy chép vào nơi an toàn.", "This is the only way to reset your PIN or an album password if you forget it. It is shown once, so write it down somewhere safe.")).foregroundStyle(.secondary).multilineTextAlignment(.center)
            Text(code).font(.title2.monospaced().bold()).textSelection(.enabled).padding().frame(maxWidth: .infinity).background(Color(.secondarySystemBackground), in: .rect(cornerRadius: 14))
            Button(copied ? L("Đã sao chép", "Copied") : L("Sao chép", "Copy")) { UIPasteboard.general.setItems([["public.utf8-plain-text": code]], options: [.localOnly: true, .expirationDate: Date.now.addingTimeInterval(300)]); copied = true }.buttonStyle(.bordered).controlSize(.large)
            Button(action: done) { Text(L("Tôi đã lưu", "I've saved it")).frame(maxWidth: .infinity) }.buttonStyle(.borderedProminent).tint(Settings.shared.theme.color).controlSize(.large)
        }.padding(24).presentationDetents([.medium, .large])
    }
}
