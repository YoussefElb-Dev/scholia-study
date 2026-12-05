import SwiftUI
import WebKit

private let scholiaAppURL = URL(string: "https://scholia-study.youssef-elboraei-2010.workers.dev")!

@main
struct ScholiaApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        }
    }
}

struct ContentView: View {
    @State private var isLoading = true
    @State private var loadError: String? = nil
    @State private var reloadToken = UUID()

    var body: some View {
        ZStack {
            Color(red: 11.0 / 255.0, green: 11.0 / 255.0, blue: 12.0 / 255.0)
                .ignoresSafeArea()

            ScholiaWebView(
                url: scholiaAppURL,
                reloadToken: reloadToken,
                isLoading: $isLoading,
                loadError: $loadError
            )
            .ignoresSafeArea()

            if isLoading && loadError == nil {
                VStack(spacing: 14) {
                    Text("SCHOLIA")
                        .font(.custom("Georgia", size: 28))
                        .tracking(4)
                        .foregroundColor(Color(red: 244.0 / 255.0, green: 241.0 / 255.0, blue: 234.0 / 255.0))
                    ProgressView()
                        .tint(Color(red: 229.0 / 255.0, green: 193.0 / 255.0, blue: 133.0 / 255.0))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(red: 11.0 / 255.0, green: 11.0 / 255.0, blue: 12.0 / 255.0))
                .ignoresSafeArea()
            }

            if let errorMessage = loadError {
                VStack(spacing: 16) {
                    Text("SCHOLIA")
                        .font(.custom("Georgia", size: 26))
                        .tracking(4)
                        .foregroundColor(Color(red: 244.0 / 255.0, green: 241.0 / 255.0, blue: 234.0 / 255.0))
                    Text("Could not connect to Scholia Studio")
                        .font(.headline)
                        .foregroundColor(.white)
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundColor(.gray)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 32)
                    Button("Retry Connection") {
                        loadError = nil
                        isLoading = true
                        reloadToken = UUID()
                    }
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(Color(red: 11.0 / 255.0, green: 11.0 / 255.0, blue: 12.0 / 255.0))
                    .padding(.horizontal, 22)
                    .padding(.vertical, 12)
                    .background(Color(red: 229.0 / 255.0, green: 193.0 / 255.0, blue: 133.0 / 255.0))
                    .cornerRadius(12)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(red: 11.0 / 255.0, green: 11.0 / 255.0, blue: 12.0 / 255.0))
                .ignoresSafeArea()
            }
        }
    }
}

struct ScholiaWebView: UIViewRepresentable {
    let url: URL
    let reloadToken: UUID
    @Binding var isLoading: Bool
    @Binding var loadError: String?

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.websiteDataStore = .default()

        let webView = WKWebView(frame: .zero, configuration: config)
        let darkBg = UIColor(red: 11.0 / 255.0, green: 11.0 / 255.0, blue: 12.0 / 255.0, alpha: 1.0)
        webView.isOpaque = false
        webView.backgroundColor = darkBg
        webView.scrollView.backgroundColor = darkBg
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = true
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator

        context.coordinator.lastReloadToken = reloadToken
        webView.load(URLRequest(url: url, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 30))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
        if context.coordinator.lastReloadToken != reloadToken {
            context.coordinator.lastReloadToken = reloadToken
            webView.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var parent: ScholiaWebView
        var lastReloadToken: UUID = UUID()

        init(parent: ScholiaWebView) {
            self.parent = parent
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.async {
                self.parent.isLoading = false
                self.parent.loadError = nil
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleError(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleError(error)
        }

        private func handleError(_ error: Error) {
            let nsError = error as NSError
            if nsError.code == NSURLErrorCancelled { return }
            DispatchQueue.main.async {
                self.parent.isLoading = false
                self.parent.loadError = error.localizedDescription
            }
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if navigationAction.targetFrame == nil, let targetURL = navigationAction.request.url {
                UIApplication.shared.open(targetURL)
            }
            return nil
        }
    }
}
