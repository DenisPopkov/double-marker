import AppKit
import Foundation
import WebKit

@main struct App {
  @MainActor static func runCheck() async throws {
    let local = ProcessInfo.processInfo.environment["DM_LOCAL_URL"] ?? "http://localhost:4342"
    guard let base = URL(string: local), base.scheme == "http",
      ["localhost", "127.0.0.1", "[::1]"].contains(base.host ?? "")
    else {
      throw NSError(domain: "Expected a loopback server", code: 1)
    }
    let snapshots = !CommandLine.arguments.contains("--no-snapshots")
    if snapshots {
      try FileManager.default.createDirectory(atPath: ".work", withIntermediateDirectories: true)
    }
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 1440, height: 900), configuration: config)
    let frame = NSWindow(
      contentRect: view.bounds, styleMask: .borderless, backing: .buffered, defer: false)
    frame.contentView = view
    let pages: [(String, String, String)] = [
      ("home", "/", "document.querySelector('.poster img')?.naturalWidth>400"),
      ("books", "/books/", "document.querySelectorAll('[data-entry-book]').length===110"),
      ("book", "/books/intervaly/", "!!document.querySelector('[data-edition=p04] [data-pdf]')"),
      ("read", "/read/odna-nota/", "!!document.querySelector('[data-chapter]')"),
      (
        "gear", "/gear/",
        "document.querySelectorAll('[data-diagram]').length===4 && document.querySelector('#gear img')?.naturalWidth>=720"
      ),
      ("catalog", "/lessons/", "document.querySelectorAll('li[data-entry]').length===500"),
      (
        "anatomy", "/lessons/guitars-01/", "document.querySelectorAll('figure svg text').length===6"
      ),
      (
        "practice", "/lessons/hands-05/",
        "!!document.querySelector('figure.image img') && !!document.querySelector('.dm-hands button.dm-lens-trigger')"
      ),
      ("audio", "/lessons/pedals-05/", "document.querySelectorAll('[data-tone]').length===3"),
      (
        "packs", "/packs/?view=levels",
        "document.querySelectorAll('[data-list=levels] [data-save-title]').length===4"
      ),
      (
        "shelf", "/library/#saved",
        "document.querySelector('[data-local-id=level-0]')?.hidden===false"
      ),
      (
        "downloads", "/downloads/",
        "['/handouts/first-month.pdf', '/handouts/listening.zip', ...['books.zip', 'complete.zip', 'notebooks.zip', 'practice.pdf', 'studies.zip', 'workbooks.zip'].map(x=>'/api/downloads/'+x)].every(href=>[...document.querySelectorAll('main a[download]')].some(a=>a.pathname===href && a.offsetWidth>0))"
      ),
      ("programs", "/programs/", "document.querySelectorAll('[data-plan-id]').length===30"),
      (
        "course", "/programs/all-set/", "document.querySelectorAll('[data-title-ref]').length===110"
      ),
      (
        "theory", "/tools/chord-finder/?shape=xx3210",
        "document.querySelector('#mt-result')?.innerText.includes('Fmaj7')===true"
      ),
      ("exam", "/diagnostic/", "document.querySelectorAll('.mt-form input').length>1"),
      (
        "capo", "/guides/kak-rabotaet-kapodastr/",
        "document.querySelector('[data-capo] output')?.value==='A'"
      ),
      ("fmaj", "/chords/fmaj7/", "document.querySelectorAll('.ch-formula button').length===4"),
      (
        "keywheel", "/tools/circle-of-fifths/",
        "document.querySelectorAll('.dm-wheel button').length===24"
      ),
      ("scale", "/scales/a-minor/", "document.querySelectorAll('.dm-tab button>b').length===8"),
      (
        "capotool", "/tools/capo-calculator/",
        "document.querySelectorAll('.cp-work tbody tr').length===13"
      ),
      (
        "notes", "/notes/guitar-fretboard/?string=3&fret=2&match=exact",
        "document.querySelectorAll('.nm-points button').length===4"
      ),
      (
        "calendar", "/school/month/?day=8",
        "document.querySelector('.dm-day .dm-steps')?.children.length===4 && document.querySelector('.dm-month-book a[target]')?.hash==='#page=19'"
      ),
      (
        "cards", "/school/ear/cards/?cards=055,093#n093",
        "document.querySelectorAll('#ear-pack.ready #go option').length===2 && document.querySelectorAll('#n093 .measure ol li').length===4 && !!document.querySelector('#n093 audio[src]')"
      ),
      (
        "sight", "/read/chtenie-s-lista/?chapter=14&sheet=1",
        "document.querySelector('.ac-sheet-media .dm-note-steps')?.textContent.includes('си-бемоль первой октавы')===true"
      ),
      (
        "metro", "/tools/metronome/?bpm=84",
        "document.querySelector('.mn-tempo strong')?.innerText==='84'"
      ),
      ("challenge", "/challenges/", "document.querySelectorAll('.cg-modes button').length===4"),
      ("lesson", "/learn/akkordy/", "document.querySelectorAll('.plan label').length>2"),
    ]
    for (name, path, condition) in pages {
      let url = URL(string: path, relativeTo: base)!.absoluteURL
      _ = view.load(URLRequest(url: url))
      try await Task.sleep(nanoseconds: 300_000_000)
      var count = 0
      while view.isLoading && count < 70 {
        count += 1
        try await Task.sleep(nanoseconds: 100_000_000)
      }
      let predicate =
        "document.documentElement.scrollWidth<=innerWidth && document.fonts.status==='loaded' && ("
        + condition + ")"
      var valid = false
      for _ in 0..<60 {
        try await Task.sleep(nanoseconds: 120_000_000)
        if view.url?.path == url.path, try await view.evaluateJavaScript(predicate) as? Bool == true
        {
          valid = true
          break
        }
      }
      let report = try await view.evaluateJavaScript(
        "[location.pathname,document.title,innerWidth,innerHeight,document.documentElement.scrollWidth].join(' | ')"
      )
      print(name, valid == true ? "ok" : "failed", report ?? "??")
      if valid != true { throw NSError(domain: "shape", code: 1) }
      if snapshots {
        let snap = try await view.takeSnapshot(configuration: nil)
        let bitmap = NSBitmapImageRep(data: snap.tiffRepresentation!)!
        let bytes = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.9])!
        try bytes.write(to: URL(fileURLWithPath: ".work/kit-" + name + ".jpg"))
      }
      if name == "practice" {
        let zoomed =
          try await view.evaluateJavaScript(
            """
            (() => {
              const gallery = document.querySelector('details.dm-hands');
              gallery.open = true;
              const photo = gallery.querySelector('figure img');
              gallery.querySelector('button.dm-lens-trigger').click();
              const dialog = document.querySelector('dialog.dm-lens[open]');
              const same = dialog?.querySelector('img')?.src === photo.src;
              dialog?.close();
              return same;
            })()
            """) as? Bool
        if zoomed != true { throw NSError(domain: "hands", code: 1) }
      }
      if name == "cards" {
        let checked =
          try await view.evaluateJavaScript(
            """
            (() => {
              const panel = document.querySelector('#n093');
              panel.querySelector('.measure summary').click();
              const step = panel.querySelector('.measure ol li');
              if (step.offsetWidth === 0 || !step.innerText.includes('до малой октавы')) return false;
              panel.querySelector('[data-option="' + panel.dataset.answer + '"]').click();
              return panel.querySelector('.solution').open && panel.querySelector('.message').dataset.result === 'right';
            })()
            """) as? Bool
        if checked != true { throw NSError(domain: "cards", code: 1) }
      }
      if name == "metro" {
        _ = try await view.evaluateJavaScript(
          "document.querySelector('.mn-tempo button:last-child').click();true")
        try await Task.sleep(nanoseconds: 350_000_000)
        let valid =
          try await view.evaluateJavaScript(
            "document.querySelector('.mn-tempo strong').innerText==='85'") as? Bool
        if valid != true { throw NSError(domain: "metronome", code: 1) }
      }
      if name == "gear" {
        _ = try await view.evaluateJavaScript(
          "document.querySelector('[data-route=\"1\"]').click();true")
        try await Task.sleep(nanoseconds: 700_000_000)
        let active =
          try await view.evaluateJavaScript(
            "document.querySelector('[data-diagram=\"1\"]').hidden===false && location.hash==='#setup-2'"
          ) as? Bool
        if active != true { throw NSError(domain: "gear", code: 1) }
        print("Pedal selected")
      }
      if name == "packs" {
        let selected =
          try await view.evaluateJavaScript(
            "var button=document.querySelector('[data-save-title=level-0]'); button.click(); button.getAttribute('aria-pressed')==='true'"
          ) as? Bool
        if selected != true { throw NSError(domain: "shelf", code: 1) }
      }
      if name == "catalog" {
        let first = try await view.evaluateJavaScript(
          "var q=document.querySelector('#lesson-search'); q.value='как держать медиатор';q.dispatchEvent(new Event('input'));document.querySelector('[data-entry]:not([hidden]) strong').innerText"
        )
        print("search", first ?? "??")
        if (first as? String) != "Как держать медиатор" {
          throw NSError(domain: "library", code: 1)
        }
      }
    }
    frame.orderOut(nil)
  }
  @MainActor static func main() {
    let app = NSApplication.shared
    app.setActivationPolicy(.prohibited)
    Task { @MainActor in
      do {
        try await runCheck()
        exit(0)
      } catch {
        print(error)
        exit(1)
      }
    }
    app.run()
  }
}
