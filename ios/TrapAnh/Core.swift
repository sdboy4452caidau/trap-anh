import SwiftUI
import CryptoKit
import CommonCrypto
import LocalAuthentication

// MARK: - Ngôn ngữ và màu

enum Theme: String, CaseIterable, Identifiable {
    case blue, red, purple, pink, teal, black
    var id: String { rawValue }
    private var hex: UInt32 {
        switch self { case .blue: 0x2457DC; case .red: 0x8F1D16; case .purple: 0x6A35B8; case .pink: 0xB8286B; case .teal: 0x0B6B74; case .black: 0x24262C }
    }
    var color: Color { Color(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
    /// Màu nhấn trên nền sáng/tối của hệ thống, đủ tương phản khi bật chế độ tối.
    var tint: Color {
        let base = UIColor(color)
        return Color(uiColor: UIColor { t in
            guard t.userInterfaceStyle == .dark else { return base }
            var h: CGFloat = 0, s: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
            base.getHue(&h, saturation: &s, brightness: &b, alpha: &a)
            return UIColor(hue: h, saturation: min(s, 0.42), brightness: 0.98, alpha: 1)
        })
    }
    var name: String {
        switch self { case .blue: L("Xanh dương", "Blue"); case .red: L("Đỏ", "Red"); case .purple: L("Tím", "Purple"); case .pink: L("Hồng", "Pink"); case .teal: L("Xanh ngọc", "Teal"); case .black: L("Đen", "Black") }
    }
}

enum SortMode: String, CaseIterable { case newest, oldest, added, name
    var label: String {
        switch self { case .newest: L("Ngày chụp mới nhất", "Newest taken"); case .oldest: L("Ngày chụp cũ nhất", "Oldest taken"); case .added: L("Mới nhập gần đây", "Recently added"); case .name: L("Tên tệp", "File name") }
    }
}

@Observable final class Settings {
    static let shared = Settings()
    @ObservationIgnored private let d = UserDefaults.standard
    var english: Bool { didSet { d.set(english, forKey: "english") } }
    var theme: Theme { didSet { d.set(theme.rawValue, forKey: "theme") } }
    var columns: Int { didSet { d.set(columns, forKey: "columns") } }
    var autoLockMinutes: Int { didSet { d.set(autoLockMinutes, forKey: "autoLock") } }
    var sort: SortMode { didSet { d.set(sort.rawValue, forKey: "sort") } }
    var faceID: Bool { didSet { d.set(faceID, forKey: "faceID") } }
    var askDelete: Bool { didSet { d.set(askDelete, forKey: "askDelete") } }
    var slideSeconds: Int { didSet { d.set(slideSeconds, forKey: "slideSeconds") } }
    var slideShuffle: Bool { didSet { d.set(slideShuffle, forKey: "slideShuffle") } }
    var slideLoop: Bool { didSet { d.set(slideLoop, forKey: "slideLoop") } }
    var slideVideos: Bool { didSet { d.set(slideVideos, forKey: "slideVideos") } }
    private init() {
        d.register(defaults: ["columns": 4, "autoLock": 1, "askDelete": true, "slideSeconds": 5, "slideLoop": true, "slideVideos": true])
        english = d.bool(forKey: "english"); theme = Theme(rawValue: d.string(forKey: "theme") ?? "") ?? .blue
        columns = d.integer(forKey: "columns"); autoLockMinutes = d.integer(forKey: "autoLock")
        sort = SortMode(rawValue: d.string(forKey: "sort") ?? "") ?? .newest
        faceID = d.bool(forKey: "faceID"); askDelete = d.bool(forKey: "askDelete")
        slideSeconds = d.integer(forKey: "slideSeconds"); slideShuffle = d.bool(forKey: "slideShuffle")
        slideLoop = d.bool(forKey: "slideLoop"); slideVideos = d.bool(forKey: "slideVideos")
    }
}

func L(_ vi: String, _ en: String) -> String { Settings.shared.english ? en : vi }
/// Số lượng kèm danh từ, đúng số ít/số nhiều trong tiếng Anh.
func count(_ n: Int, _ vi: String, _ one: String, _ many: String) -> String { "\(n.formatted()) " + L(vi, n == 1 ? one : many) }

// MARK: - Mật khẩu

struct Seal: Codable, Equatable {
    var salt: Data, hash: Data, length: Int
    init(_ secret: String) { salt = Data((0..<16).map { _ in UInt8.random(in: 0...255) }); length = secret.count; hash = Seal.derive(secret, salt) }
    func matches(_ secret: String) -> Bool { Seal.derive(secret, salt) == hash }
    private static func derive(_ secret: String, _ salt: Data) -> Data {
        var out = [UInt8](repeating: 0, count: 32); let s = [UInt8](salt)
        CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), secret, secret.utf8.count, s, s.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 200_000, &out, out.count)
        return Data(out)
    }
}

enum Keychain {
    private static func query(_ key: String) -> [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "trap-anh", kSecAttrAccount: key] }
    static func load(_ key: String) -> Seal? {
        var q = query(key); q[kSecReturnData] = true; var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return try? JSONDecoder().decode(Seal.self, from: d)
    }
    @discardableResult static func save(_ key: String, _ seal: Seal) -> Bool {
        guard let d = try? JSONEncoder().encode(seal) else { return false }
        let set: [CFString: Any] = [kSecValueData: d, kSecAttrAccessible: kSecAttrAccessibleWhenUnlocked]
        let s = SecItemUpdate(query(key) as CFDictionary, set as CFDictionary)
        if s == errSecItemNotFound { return SecItemAdd(query(key).merging(set) { $1 } as CFDictionary, nil) == errSecSuccess }
        return s == errSecSuccess
    }
}

/// Trạng thái khóa của cả app: mã PIN, Face ID, mã khôi phục.
@MainActor @Observable final class AppLock {
    static let shared = AppLock()
    var locked = true
    private(set) var pin: Seal?
    private(set) var retryAt: Date
    private var recovery: Seal?
    @ObservationIgnored private var misses: Int { get { UserDefaults.standard.integer(forKey: "misses") } set { UserDefaults.standard.set(newValue, forKey: "misses") } }

    private init() {
        pin = Keychain.load("pin"); recovery = Keychain.load("recovery")
        retryAt = Date(timeIntervalSince1970: UserDefaults.standard.double(forKey: "retryAt"))
    }
    func check(_ code: String) -> Bool {
        guard Date.now >= retryAt else { return false }
        if pin?.matches(code) == true { misses = 0; return true }
        misses += 1
        if misses >= 5 { retryAt = .now.addingTimeInterval(min(900, 30 * pow(2, Double(misses - 5)))); UserDefaults.standard.set(retryAt.timeIntervalSince1970, forKey: "retryAt") }
        return false
    }
    func setPin(_ code: String) -> Bool { let s = Seal(code); guard Keychain.save("pin", s) else { return false }; pin = s; misses = 0; retryAt = .distantPast; UserDefaults.standard.set(0, forKey: "retryAt"); return true }
    /// Tạo mã khôi phục mới; chỉ trả về một lần để hiện cho người dùng.
    func newRecovery() -> String {
        let abc = Array("ABCDEFGHJKMNPQRSTUVWXYZ23456789"), code = String((0..<12).map { _ in abc.randomElement()! })
        let s = Seal(code); Keychain.save("recovery", s); recovery = s
        return stride(from: 0, to: 12, by: 4).map { String(Array(code)[$0..<$0 + 4]) }.joined(separator: "-")
    }
    func checkRecovery(_ code: String) -> Bool { recovery?.matches(code.uppercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber) }) == true }

    static var biometryName: String? {
        let c = LAContext(); guard c.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) else { return nil }
        return c.biometryType == .faceID ? "Face ID" : c.biometryType == .touchID ? "Touch ID" : nil
    }
    func biometric() async -> Bool {
        let c = LAContext(); c.localizedFallbackTitle = ""
        return (try? await c.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: L("Mở kho ảnh của bạn", "Open your vault"))) ?? false
    }
}
