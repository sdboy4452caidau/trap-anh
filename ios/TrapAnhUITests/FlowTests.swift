import XCTest

/// Chạy trọn vòng chính trên máy giả lập: tạo mã, album con, nhập ảnh, xóa bản gốc, xóa và khôi phục trong kho.
final class FlowTests: XCTestCase {
    private let app = XCUIApplication(), board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
    private func pin(_ s: String) { for c in s { app.buttons[String(c)].firstMatch.tap() }; sleep(1) }
    private func tap(_ e: XCUIElement, _ t: TimeInterval = 15, line: UInt = #line) { XCTAssertTrue(e.waitForExistence(timeout: t), "Không thấy \(e)", line: line); press(e) }
    /// Chạm theo tọa độ: nút Menu trên thanh công cụ đôi khi không nhận tap() của XCTest.
    private func press(_ e: XCUIElement) { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    private func newAlbum(_ menu: String, _ name: String) {
        tap(app.buttons["Thêm"].firstMatch); tap(app.buttons[menu].firstMatch); let f = app.textFields.firstMatch
        XCTAssertTrue(f.waitForExistence(timeout: 10)); f.typeText(name); press(app.alerts.buttons["Lưu"].firstMatch); sleep(1)
    }
    private func openAlbum(_ name: String) { tap(app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch); XCTAssertTrue(app.navigationBars[name].waitForExistence(timeout: 10)); sleep(1) }

    func testFlow() {
        continueAfterFailure = false; app.launch()
        XCTAssertTrue(app.staticTexts["Tạo mã PIN"].waitForExistence(timeout: 30)); shot("1-tao-ma")
        tap(app.buttons["4 số"]); pin("1234"); XCTAssertTrue(app.staticTexts["Nhập lại mã PIN"].waitForExistence(timeout: 5)); pin("1234")
        tap(app.buttons["Tôi đã lưu"]); sleep(1); shot("2-trong")
        newAlbum("Album mới", "Gia dinh"); openAlbum("Gia dinh"); newAlbum("Album con mới", "Tet"); openAlbum("Tet"); newAlbum("Album con mới", "Nam 2026"); shot("3-album-con")

        tap(app.buttons["Thêm"].firstMatch); tap(app.buttons["Nhập ảnh và video"].firstMatch)
        let allow = board.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'Full Access'")).firstMatch
        let photos = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Photo' AND label CONTAINS ','"))
        for _ in 0..<60 { if photos.firstMatch.exists { break }; if allow.exists { shot("4a-xin-quyen"); press(allow) }; sleep(1) }
        shot("4b-bo-chon")
        guard photos.firstMatch.exists else { return XCTFail("Không thấy ảnh. App: " + app.descendants(matching: .any).allElementsBoundByIndex.map(\.label).filter { !$0.isEmpty }.prefix(40).joined(separator: " | ") + " || Board: " + board.buttons.allElementsBoundByIndex.map(\.label).prefix(15).joined(separator: " | ")) }
        sleep(3); press(photos.element(boundBy: 0)); sleep(1); press(photos.element(boundBy: 1)); sleep(1); shot("4-chon-anh")
        tap(app.buttons["Add"].firstMatch)
        let del = NSPredicate(format: "label == 'Delete'"), a = board.buttons.matching(del).firstMatch, b = app.buttons.matching(del).firstMatch
        for _ in 0..<40 where !a.exists && !b.exists { sleep(1) }; shot("5-ios-hoi-xoa")
        if a.exists { a.tap() } else { tap(b) }
        let done = app.alerts["Nhập xong"]; XCTAssertTrue(done.waitForExistence(timeout: 30)); shot("6-nhap-xong")
        XCTAssertTrue(done.staticTexts.matching(NSPredicate(format: "label CONTAINS 'đã được xóa'")).firstMatch.exists, "iOS chưa xóa bản gốc"); done.buttons["OK"].tap()

        let items = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Ảnh '")); XCTAssertTrue(items.firstMatch.waitForExistence(timeout: 10)); XCTAssertEqual(items.count, 2); shot("7-trong-album")
        press(items.firstMatch); XCTAssertTrue(app.staticTexts["1 trên 2"].waitForExistence(timeout: 10)); sleep(2); shot("8-xem-anh")
        press(app.buttons["Xóa"].firstMatch); XCTAssertTrue(app.staticTexts["Xóa?"].waitForExistence(timeout: 5)); shot("9-hop-xoa")
        press(app.buttons.matching(NSPredicate(format: "label == 'Xóa'")).allElementsBoundByIndex.last!); XCTAssertTrue(app.staticTexts["1 trên 1"].waitForExistence(timeout: 10))
        tap(app.buttons["Trình chiếu"]); tap(app.buttons["Bắt đầu"]); sleep(2); shot("10-trinh-chieu"); app.tap(); if !app.buttons["Đóng"].firstMatch.waitForExistence(timeout: 2) { app.tap() }

        // Tắt hẳn rồi mở lại: phải hỏi mã và còn đủ dữ liệu
        app.terminate(); app.launch(); XCTAssertTrue(app.staticTexts["Nhập mã PIN"].waitForExistence(timeout: 20)); pin("9999"); XCTAssertTrue(app.staticTexts["Mã PIN chưa đúng."].waitForExistence(timeout: 5)); pin("1234")
        tap(app.tabBars.buttons["Thùng rác"]); XCTAssertTrue(items.firstMatch.waitForExistence(timeout: 10)); shot("11-thung-rac"); press(items.firstMatch); tap(app.buttons["Khôi phục"].firstMatch); sleep(1)
        tap(app.tabBars.buttons["Tất cả"]); XCTAssertTrue(items.element(boundBy: 1).waitForExistence(timeout: 10), "Chưa khôi phục đủ 2 ảnh")
        tap(app.tabBars.buttons["Cài đặt"]); press(app.buttons["Tím"].firstMatch); sleep(1); shot("12-cai-dat")
    }
}
