import Foundation
import AppKit
import WebKit

@main struct App {
  @MainActor static func runCheck() async throws {
    let config=WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    let view = WKWebView(frame:CGRect(x:0,y:0,width:1440,height:900),configuration:config)
    let frame=NSWindow(contentRect:view.bounds,styleMask:.borderless,backing:.buffered,defer:false)
    frame.contentView=view
    let pages:[(String,String,String)] = [
       ("home","/","document.querySelector('.poster img')?.naturalWidth>400"),
       ("books","/books/","document.querySelectorAll('[data-entry-book]').length===110"),
       ("book","/books/intervaly/","!!document.querySelector('[data-edition=p04] [data-pdf]')"),
       ("read","/read/odna-nota/","!!document.querySelector('[data-chapter]')"),
       ("gear","/gear/","document.querySelectorAll('[data-diagram]').length===4 && document.querySelector('#gear img')?.naturalWidth>=720"),
       ("catalog","/lessons/","document.querySelectorAll('li[data-entry]').length===100"),
       ("anatomy","/lessons/guitars-01/","document.querySelectorAll('figure svg text').length===6"),
       ("practice","/lessons/hands-05/","!!document.querySelector('figure.image img')"),
       ("audio","/lessons/pedals-05/","document.querySelectorAll('[data-tone]').length===3"),
       ("packs","/packs/?view=levels","document.querySelectorAll('[data-list=levels] [data-save-title]').length===4"),
       ("shelf","/library/#saved","document.querySelector('[data-local-id=level-0]')?.hidden===false"),
       ("downloads","/downloads/","document.querySelectorAll('main a[download]').length===6"),
       ("programs","/programs/","document.querySelectorAll('[data-plan-id]').length===10"),
       ("course","/programs/all-set/","document.querySelectorAll('[data-title-ref]').length===110"),
       ("theory","/tools/chord-finder/?shape=xx3210","document.querySelector('#mt-result')?.innerText.includes('Fmaj7')===true"),
       ("exam","/diagnostic/","document.querySelectorAll('.mt-form input').length>1"),
       ("capo","/guides/kak-rabotaet-kapodastr/","document.querySelector('[data-capo] output')?.value==='A'"),
       ("fmaj","/chords/fmaj7/","document.querySelectorAll('.ch-formula button').length===4"),
       ("keywheel","/tools/circle-of-fifths/","document.querySelectorAll('.dm-wheel button').length===24"),
       ("scale","/scales/a-minor/","document.querySelectorAll('.dm-tab button>b').length===8"),
       ("capotool","/tools/capo-calculator/","document.querySelectorAll('.cp-work tbody tr').length===13"),
       ("notes","/notes/guitar-fretboard/?string=3&fret=2&match=exact","document.querySelectorAll('.nm-points button').length===4"),
       ("calendar","/school/month/","!!document.querySelector('.dm-day')"),
       ("metro","/tools/metronome/?bpm=84","document.querySelector('.mn-tempo strong')?.innerText==='84'"),
       ("challenge","/challenges/","document.querySelectorAll('.cg-modes button').length===4"),
       ("lesson","/learn/akkordy/","document.querySelectorAll('.plan label').length>2")]
    for (name,path,condition) in pages {
       let url=URL(string:"http://localhost:4342"+path)!
       _=view.load(URLRequest(url:url))
       try await Task.sleep(nanoseconds:300_000_000)
       var count=0
       while view.isLoading && count<70 {
           count+=1;try await Task.sleep(nanoseconds:100_000_000)
       }
       try await Task.sleep(nanoseconds:1_150_000_000)
       let valid=try await view.evaluateJavaScript("document.documentElement.scrollWidth<=innerWidth && document.fonts.status==='loaded' && ("+condition+")") as? Bool
       let report=try await view.evaluateJavaScript("[location.pathname,document.title,innerWidth,innerHeight,document.documentElement.scrollWidth].join(' | ')")
       print(name,valid==true ? "ok" : "failed",report ?? "??")
       if valid != true { throw NSError(domain:"shape",code:1) }
       let snap=try await view.takeSnapshot(configuration:nil)
       let bitmap=NSBitmapImageRep(data:snap.tiffRepresentation!)!
       let bytes=bitmap.representation(using:.jpeg, properties:[.compressionFactor:0.9])!
       try bytes.write(to:URL(fileURLWithPath:".work/kit-"+name+".jpg"))
       if name=="metro" {
          _=try await view.evaluateJavaScript("document.querySelector('.mn-tempo button:last-child').click();true")
          try await Task.sleep(nanoseconds:350_000_000)
          let valid=try await view.evaluateJavaScript("document.querySelector('.mn-tempo strong').innerText==='85'") as? Bool
          if valid != true { throw NSError(domain:"metronome",code:1) }
       }
       if name=="gear" {
          _=try await view.evaluateJavaScript("document.querySelector('[data-route=\"1\"]').click();true")
          try await Task.sleep(nanoseconds:700_000_000)
          let active=try await view.evaluateJavaScript("document.querySelector('[data-diagram=\"1\"]').hidden===false && location.hash==='#setup-2'") as? Bool
          if active != true {throw NSError(domain:"gear",code:1)}
          print("Pedal selected")
       }
       if name=="packs" {
          let selected=try await view.evaluateJavaScript("var button=document.querySelector('[data-save-title=level-0]'); button.click(); button.getAttribute('aria-pressed')==='true'") as? Bool
          if selected != true { throw NSError(domain:"shelf", code:1) }
       }
       if name=="catalog" {
          let first=try await view.evaluateJavaScript("var q=document.querySelector('#lesson-search'); q.value='как держать медиатор';q.dispatchEvent(new Event('input'));document.querySelector('[data-entry]:not([hidden]) strong').innerText")
          print("search",first ?? "??")
          if (first as? String) != "Как держать медиатор" { throw NSError(domain:"library",code:1) }
       }
    }
    frame.orderOut(nil)
  }
  @MainActor static func main() {
     let app=NSApplication.shared
     app.setActivationPolicy(.prohibited)
     Task { @MainActor in
        do { try await runCheck(); exit(0) }
        catch { print(error); exit(1) }
     }
     app.run()
  }
}
