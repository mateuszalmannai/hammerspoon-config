// Opens the decision tools' panel in an invisible WebKit window and runs drive.js
// in it, for each tool: once in an empty panel ("use"), and once after reloading
// it ("reopen"). The decision matrix also has "reminder" runs, which
// ask for the journal as soon as the panel has loaded. Prints one line of JSON
// per run. tools.test.js starts this:
//   swift run.swift <panel URL> <drive.js> <tool>...
import AppKit
import WebKit

let arguments = CommandLine.arguments
let panelURL = URL(string: arguments[1])!
let driver = try! String(contentsOfFile: arguments[2], encoding: .utf8)

// Errors of the panel and the tool in it, collected for drive.js
let collectErrors = """
(() => {
  const errors = window.top.testErrors ??= [];
  const add = text => errors.push(location.pathname + ': ' + text);
  addEventListener('error', e => add(e.message));
  addEventListener('unhandledrejection', e => add('unhandled: ' + e.reason));
  const { error } = console;
  console.error = (...args) => { add('console.error: ' + args.join(' ')); error.apply(console, args); };
})()
"""

// Takes the place of the spoon: hands the panel's messages to drive.js
class Spoon: NSObject, WKScriptMessageHandler {
  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    message.webView?.callAsyncJavaScript("(window.testMessages ??= []).push(message)",
      arguments: ["message": message.body], in: nil, in: .page, completionHandler: nil)
  }
}

class Loader: NSObject, WKNavigationDelegate {
  var loaded = false
  var script: String?   // run at once when the panel has loaded, as the spoon does
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    if let script { webView.evaluateJavaScript(script, completionHandler: nil) }
    loaded = true
  }
}

// A run that couldn't finish, in the shape drive.js returns, so that the other
// tools are still tested
func failure(_ tool: String, _ phase: String, _ text: String) -> String {
  let run: [String: Any] = ["tool": tool, "phase": phase, "steps": [String: Any](), "errors": [text]]
  return String(data: try! JSONSerialization.data(withJSONObject: run), encoding: .utf8)!
}

func wait(until done: () -> Bool) -> Bool {
  let deadline = Date(timeIntervalSinceNow: 60)
  while !done() {
    if Date() > deadline { return false }
    RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.01))
  }
  return true
}

NSApplication.shared.setActivationPolicy(.prohibited)

for tool in arguments.dropFirst(3) {
  let configuration = WKWebViewConfiguration()
  configuration.websiteDataStore = .nonPersistent()   // each tool starts empty
  configuration.userContentController.add(Spoon(), name: "decisiontools")
  configuration.userContentController.addUserScript(
    WKUserScript(source: collectErrors, injectionTime: .atDocumentStart, forMainFrameOnly: false))
  // WebKit slows the timers of a page that isn't visible to about two a second.
  // The switch isn't public; without it the test is only slow and unreliable.
  for name in ["hiddenPageDOMTimerThrottlingEnabled", "pageVisibilityBasedProcessSuppressionEnabled"]
  where configuration.preferences.responds(to: Selector(("_" + name))) {
    configuration.preferences.setValue(false, forKey: name)
  }
  let frame = NSRect(x: 0, y: 0, width: 1240, height: 860)
  let webView = WKWebView(frame: frame, configuration: configuration)
  let window = NSWindow(contentRect: frame, styleMask: .borderless, backing: .buffered, defer: false)
  window.contentView = webView   // never shown
  let loader = Loader()
  webView.navigationDelegate = loader

  // "reminder" needs a panel that opens another tool than the journal by itself.
  // Several times, since WebKit drops the journal only now and then.
  for phase in ["use", "reopen"] + (tool == "decision-matrix" ? Array(repeating: "reminder", count: 40) : []) {
    loader.loaded = false
    loader.script = phase == "reminder" ? "focusTool(); openToolFile({ file: 'decision-journal-tool.html' })" : nil
    webView.load(URLRequest(url: panelURL))
    guard wait(until: { loader.loaded }) else {
      print(failure(tool, phase, "timed out loading the panel"))
      continue
    }
    var result: String?
    webView.callAsyncJavaScript(driver, arguments: ["tool": tool, "phase": phase], in: nil, in: .page) {
      switch $0 {
      case .success(let value): result = value as? String ?? failure(tool, phase, "drive.js returned nothing")
      case .failure(let error): result = failure(tool, phase, "\(error)")
      }
    }
    _ = wait(until: { result != nil })
    print(result ?? failure(tool, phase, "timed out"))
  }
}
