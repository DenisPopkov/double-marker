import XCTest

// Run on a fresh disposable simulator against a local copy of the open library.
extension LocalSite {
    func testAcademy() throws {
        #if targetEnvironment(simulator)
        continueAfterFailure = false
        let web = safari.webViews.firstMatch
        func find(_ query: XCUIElementQuery, _ text: String) -> XCUIElement {
            query.matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
        }
        func verify(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
            XCTAssertTrue(find(web.descendants(matching: .any), text).waitForExistence(timeout: 12),
                          "Не найдено «\(text)»", file: file, line: line)
        }
        func tap(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
            let button = find(web.buttons, text)
            XCTAssertTrue(button.waitForExistence(timeout: 12), "Нет кнопки «\(text)»", file: file, line: line)
            button.tap()
            waitUntilSettled()
        }

        open("/read/odna-nota/?chapter=1&intro=1")
        verify("Первые 15 минут с гитарой")
        // Restart after a previous local run that left the lesson on step 2 or 3.
        for _ in 0..<5 {
            let back = find(web.buttons, "← Назад")
            if !back.exists { break }
            back.tap()
            waitUntilSettled()
        }
        verify("Шаг 1 из 6")
        save("Первая практика")
        tap("Посадка")
        verify("Шаг 2 из 6")
        save("Положение гитары")
        tap("Медиатор")
        verify("Шаг 3 из 6")
        save("Медиатор")

        open("/school/month/")
        verify("Мой месяц")
        tap("День 02.")
        verify("Ля в двух местах")
        save("Второй день")

        open("/school/")
        verify("План на сегодня")
        // Mobile Safari exposes aria-pressed controls as switches.
        let halfHour = find(web.switches, "30 мин")
        XCTAssertTrue(halfHour.waitForExistence(timeout: 10))
        halfHour.tap()
        waitUntilSettled()
        XCTAssertEqual(halfHour.value as? String, "1")
        verify("Мой прогресс")
        save("План")
        find(web.links, "Мой прогресс").tap()
        waitUntilSettled()
        verify("Карта навыков")
        save("Мой прогресс")

        open("/school/doctor/?issue=buzz")
        verify("Струна дребезжит")
        tap("Только на прижатой ноте")
        verify("Стало чище")
        save("Диагностика")

        open("/school/coach/")
        tap("Как держать медиатор?")
        verify("Открыть практику")
        save("Подсказка")

        open("/programs/")
        verify("Моя первая гитара")
        verify("Гитарист за 90 дней")
        save("Программы")

        open("/programs/first-set/#program")
        verify("План занятий")
        verify("План и все PDF в ZIP")
        verify("Самопроверка")
        save("Этап")

        open("/downloads/")
        verify("Книги в PDF")
        verify("Блокноты для практики")
        save("Загрузки")
        #else
        throw XCTSkip("Только тестовый симулятор")
        #endif
    }
}
