package dev.keydocs.intellij

import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.callback.CefCallback
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceHandlerAdapter
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.misc.IntRef
import org.cef.misc.StringRef
import org.cef.network.CefRequest
import org.cef.network.CefResponse

// 웹 빌드(플러그인 리소스 /webview)를 가짜 주소 https://keydocs.local/ 로 내줘요.
// file:// 로 열면 type="module" 스크립트가 출처(origin null) 때문에 막혀서, 요청을 가로채 직접 응답해요 (네트워크 안 씀)
const val ORIGIN = "https://keydocs.local"

class WebviewServer(private val index: () -> String) : CefRequestHandlerAdapter() {
    override fun getResourceRequestHandler(
        browser: CefBrowser?, frame: CefFrame?, request: CefRequest,
        isNavigation: Boolean, isDownload: Boolean, requestInitiator: String?, disableDefaultHandling: BoolRef?,
    ): CefResourceRequestHandler? {
        if (!request.url.startsWith("$ORIGIN/")) return null
        return object : CefResourceRequestHandlerAdapter() {
            override fun getResourceHandler(browser: CefBrowser?, frame: CefFrame?, request: CefRequest): CefResourceHandler =
                respond(request.url.removePrefix(ORIGIN).substringBefore('?').substringBefore('#'))
        }
    }

    private fun respond(path: String): CefResourceHandler {
        if (path == "/" || path == "/index.html") return Bytes(index().toByteArray(), "text/html")
        // ../ 로 리소스 밖을 읽지 않게
        val bytes = if (".." in path) null else javaClass.getResourceAsStream("/webview$path")?.use { it.readBytes() }
        return if (bytes == null) Bytes(ByteArray(0), "text/plain", 404) else Bytes(bytes, mimeOf(path))
    }

    private fun mimeOf(path: String) = when (path.substringAfterLast('.').lowercase()) {
        "js", "mjs" -> "text/javascript"
        "css" -> "text/css"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "woff2" -> "font/woff2"
        "json" -> "application/json"
        else -> "application/octet-stream"
    }

    private class Bytes(private val data: ByteArray, private val mime: String, private val status: Int = 200) : CefResourceHandlerAdapter() {
        private var offset = 0

        override fun processRequest(request: CefRequest, callback: CefCallback): Boolean {
            callback.Continue()
            return true
        }

        override fun getResponseHeaders(response: CefResponse, length: IntRef, redirectUrl: StringRef) {
            response.mimeType = mime
            response.status = status
            length.set(data.size)
        }

        override fun readResponse(out: ByteArray, bytesToRead: Int, bytesRead: IntRef, callback: CefCallback): Boolean {
            if (offset >= data.size) {
                bytesRead.set(0)
                return false
            }
            val n = minOf(bytesToRead, data.size - offset)
            System.arraycopy(data, offset, out, 0, n)
            offset += n
            bytesRead.set(n)
            return true
        }
    }
}
