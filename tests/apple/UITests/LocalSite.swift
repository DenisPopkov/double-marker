import XCTest

final class LocalSite: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier:"com.apple.mobilesafari")
    override func setUpWithError() throws {
        #if !targetEnvironment(simulator)
        throw XCTSkip("Используйте только новый тестовый симулятор")
        #endif
    }
    func open(_ path:String) {
        if safari.state != .notRunning { safari.terminate() }
        safari.open(URL(string:"http://localhost:4342" + path)!)
        waitUntilSettled()
        #if targetEnvironment(simulator)
        // The dedicated disposable simulator can show a search-engine information panel on first launch.
        if safari.staticTexts["Выбор поисковой системы"].exists && safari.buttons["Продолжить"].exists {
            safari.buttons["Продолжить"].tap()
            waitUntilSettled()
        }
        #endif
    }
    func waitUntilSettled() { RunLoop.current.run(until: Date().addingTimeInterval(1.55)) }
    func save(_ name:String) {
        let attachment = XCTAttachment(screenshot:XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
    func testPractice() {
        continueAfterFailure = false
        let web=safari.webViews.firstMatch
        func item(_ text:String) -> XCUIElement {
            web.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] %@",text)).firstMatch
        }
        open("/chords/am7/")
        XCTAssertTrue(item("Am7").waitForExistence(timeout:10))
        save("Аккорд")
        web.swipeUp()
        waitUntilSettled()
        XCTAssertTrue(item("Состав и формула").waitForExistence(timeout:6))
        save("Формула")
        open("/tools/metronome/?bpm=84")
        let faster=web.buttons["На один удар быстрее"].firstMatch
        XCTAssertTrue(faster.waitForExistence(timeout:10))
        faster.tap()
        waitUntilSettled()
        XCTAssertTrue(item("85").waitForExistence(timeout:8))
        save("Метроном")
        open("/tools/circle-of-fifths/")
        XCTAssertTrue(item("Квинтовый круг").waitForExistence(timeout:10))
        web.swipeUp()
        waitUntilSettled()
        save("Круг")
        open("/tools/capo-calculator/")
        XCTAssertTrue(item("Калькулятор").waitForExistence(timeout:10))
        save("Каподастр")
        open("/challenges/?mode=notes&seed=713")
        let start=web.buttons.matching(NSPredicate(format:"label CONTAINS[c] %@", "Начать тренировку")).firstMatch
        XCTAssertTrue(start.waitForExistence(timeout:10))
        start.tap()
        waitUntilSettled()
        XCTAssertTrue(item("Какая нота на грифе?").waitForExistence(timeout:6))
        save("Челлендж")
        let keys=["В G", "Б 2", "А G", "В 4", "Б E"]
        for index in 1...5 {
            let choice=web.switches[keys[index-1]].firstMatch
            XCTAssertTrue(choice.waitForExistence(timeout:6))
            choice.tap()
            let title=index == 5 ? "Показать результат" : "Дальше"
            let next=web.buttons.matching(NSPredicate(format:"label CONTAINS[c] %@", title)).firstMatch
            XCTAssertTrue(next.waitForExistence(timeout:6))
            next.tap()
        }
        XCTAssertTrue(item("Все ответы верны").waitForExistence(timeout:6))
        let make=web.buttons["Создать карточку PNG"].firstMatch
        XCTAssertTrue(make.waitForExistence(timeout:8))
        make.tap()
        XCTAssertTrue(item("Скачать PNG").waitForExistence(timeout:8))
        XCTAssertTrue(item("Карточка готова").waitForExistence(timeout:6))
        web.swipeUp()
        waitUntilSettled()
        save("Результат")
        open("/school/month/")
        XCTAssertTrue(item("Мой месяц").waitForExistence(timeout:10))
        save("Календарь")
    }
    func testLocal() {
        continueAfterFailure=false
        open("/")
        let web=safari.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout:15))
        let button=web.buttons["Открыть меню"]
        XCTAssertTrue(button.waitForExistence(timeout:10))
        save("Главная")
        button.tap()
        waitUntilSettled()
        save("Меню")
        let tool = web.links.matching(NSPredicate(format:"label CONTAINS[c] %@", "Оборудование")).firstMatch
        XCTAssertTrue(tool.waitForExistence(timeout:10))
        tool.tap()
        let scheme=web.links.matching(NSPredicate(format:"label CONTAINS[c] %@", "Как всё подключить")).firstMatch
        XCTAssertTrue(scheme.waitForExistence(timeout:10))
        waitUntilSettled()
        save("Оборудование")
        scheme.tap()
        waitUntilSettled()
        let pedals=web.links.matching(NSPredicate(format:"label CONTAINS[c] %@", "С педалью")).firstMatch
        XCTAssertTrue(pedals.waitForExistence(timeout:5))
        pedals.tap()
        waitUntilSettled()
        save("Цепочка")
        open("/lessons/")
        save("Уроки")
        open("/lessons/hands-05/")
        save("Медиатор")
        open("/packs/?view=levels")
        save("Наборы")
        open("/packs/level-0/")
        XCTAssertTrue(web.links.matching(NSPredicate(format:"label CONTAINS[c] %@", "Скачать PDF")).firstMatch.waitForExistence(timeout:10))
        save("Тетрадь")
        open("/diagnostic/")
        XCTAssertTrue(web.radioButtons.firstMatch.waitForExistence(timeout:8) || web.buttons.count > 1)
        save("Диагностика")
        open("/tools/chord-finder/?shape=xx3210")
        let maj = web.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] %@", "Fmaj7")).firstMatch
        XCTAssertTrue(maj.waitForExistence(timeout:10))
        save("Определитель")
        open("/books/")
        save("Каталог")
        open("/read/odna-nota/")
        let title=web.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] %@", "Одна нота на разных струнах")).firstMatch
        XCTAssertTrue(title.waitForExistence(timeout:12))
        save("Первая глава")
        open("/lessons/notes-01/")
        let mark=web.switches.matching(NSPredicate(format:"label CONTAINS[c] %@", "Отметить пройденным")).firstMatch
        XCTAssertTrue(mark.waitForExistence(timeout:10))
        waitUntilSettled()
        save("После чтения")
        mark.tap()
        waitUntilSettled()
        let marked=web.switches.matching(NSPredicate(format:"label CONTAINS[c] %@", "Урок пройден")).firstMatch
        XCTAssertTrue(marked.waitForExistence(timeout:7))
        save("Отметка")
        marked.tap()
        XCTAssertTrue(mark.waitForExistence(timeout:5))
    }

    func testFreeLibrary() {
        continueAfterFailure=false
        let web=safari.webViews.firstMatch
        func item(_ text:String) -> XCUIElement {
            web.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] %@",text)).firstMatch
        }
        open("/books/akustika-s-nulya/")
        XCTAssertTrue(item("Акустическая гитара с нуля").waitForExistence(timeout:12))
        XCTAssertTrue(item("Скачать PDF").waitForExistence(timeout:10))
        save("Книга")
        let add=web.switches.matching(NSPredicate(format:"label BEGINSWITH[c] %@", "На полку")).firstMatch
        if add.waitForExistence(timeout:4) {
            add.tap()
            waitUntilSettled()
        }
        XCTAssertTrue(item("На полке").waitForExistence(timeout:7))
        open("/library/#saved")
        XCTAssertTrue(item("Акустическая гитара с нуля").waitForExistence(timeout:10))
        XCTAssertTrue(item("Убрать с полки").waitForExistence(timeout:8))
        save("Полка")
        let read = web.links.matching(NSPredicate(format:"label BEGINSWITH[c] %@", "Читать")).firstMatch
        let resume = web.links.matching(NSPredicate(format:"label BEGINSWITH[c] %@", "Продолжить")).firstMatch
        if read.exists { read.tap() } else { resume.tap() }
        waitUntilSettled()
        XCTAssertTrue(item("Акустическая гитара с нуля").waitForExistence(timeout:8))
        XCTAssertTrue(item("Оглавление").waitForExistence(timeout:8))
        save("Чтение")
    }
}
