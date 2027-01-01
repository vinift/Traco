package io.github.vinift.traco.nativo

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.LayerDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResult
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.ServiceWorkerClientCompat
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebMessagePortCompat
import androidx.webkit.WebViewCompat
import io.github.vinift.traco.nativo.page.PageView
import androidx.webkit.ServiceWorkerControllerCompat
import androidx.webkit.WebViewFeature
import io.github.vinift.traco.nativo.ink.InkView
import org.json.JSONObject

/**
 * Traço Nativo: a parte web vem do site (como no app atual) dentro de um WebView;
 * por cima dele fica a camada de tinta nativa (InkView), que desenha o traço enquanto a caneta escreve.
 * Ponte com a web: Bridge (window.TracoNative) ↔ js/native.js (Native).
 */
class MainActivity : ComponentActivity() {
    companion object {
        val HOME: String = BuildConfig.HOME /* v2.20: release = GitHub Pages; debug ("Traço Dev") = notebook */
        val HOST: String = BuildConfig.HOST
    }

    lateinit var web: WebView
    lateinit var ink: InkView
    lateinit var bridge: Bridge
    lateinit var page: PageView
    var pageOk = false
    var bootColor = Color.parseColor("#171614")
    private var pgPort: WebMessagePortCompat? = null
    private val pgThread by lazy { HandlerThread("traco-pg").apply { start() } }
    val pgHandler by lazy { Handler(pgThread.looper) } /* v1.46.15: mesma fila dos pixels da página (o Bridge.inkClear passa por ela) */
    val inbox by lazy { Inbox(this) }
    val bak by lazy { LocalBak(this) } /* v1.90: cópia das notas em Documentos/Traço/Backup */
    private var loaded = false

    /* seletor de arquivos (<input type=file>) */
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r: ActivityResult ->
        /* v1.37.1: vários arquivos de uma vez chegam em clipData (o parseResult só lê data.data → devolvia null e a página
           ficava esperando para sempre) */
        val d = r.data
        val c = d?.clipData
        val uris: Array<Uri>? = if (r.resultCode != android.app.Activity.RESULT_OK || d == null) null
            else if (c != null && c.itemCount > 0) Array(c.itemCount) { c.getItemAt(it).uri }
            else WebChromeClient.FileChooserParams.parseResult(r.resultCode, d)
        fileCb?.onReceiveValue(uris); fileCb = null
    }
    /* tela de permissão do Google (Drive) */
    var authCb: ((Intent?) -> Unit)? = null
    val authLauncher = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r -> authCb?.invoke(r.data); authCb = null }
    /* permissão de notificações */
    val notifyPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }
    var btCb: ((Boolean) -> Unit)? = null
    val btPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> val c = btCb; btCb = null; c?.invoke(ok) } // v2.99.0: Bluetooth
    /* v1.90: escolher a pasta da cópia (depois de reinstalar o app) */
    var treeCb: ((Boolean) -> Unit)? = null
    val treePick = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { u: Uri? -> if (u != null) bak.chooseTree(u); treeCb?.invoke(u != null); treeCb = null }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        /* v2.15.5: se o app cair por erro do código (Kotlin), guarda o motivo em crash.txt; a página lê no próximo início (TracoNative.lastExit) */
        try { val prev = Thread.getDefaultUncaughtExceptionHandler(); val f = java.io.File(filesDir, "crash.txt")
            Thread.setDefaultUncaughtExceptionHandler { t, e -> try { f.writeText("${System.currentTimeMillis()}\n${t.name}\n" + android.util.Log.getStackTraceString(e).take(6000)) } catch (_: Throwable) {}; prev?.uncaughtException(t, e) } } catch (_: Throwable) {}
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        immersive()

        WebView.setWebContentsDebuggingEnabled(true) // chrome://inspect no computador, para depurar
        web = WebView(this)
        ink = InkView(this)
        bridge = Bridge(this)
        page = PageView(this)
        pageOk = WebViewFeature.isFeatureSupported(WebViewFeature.CREATE_WEB_MESSAGE_CHANNEL) && WebViewFeature.isFeatureSupported(WebViewFeature.POST_WEB_MESSAGE) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER) && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_PORT_SET_MESSAGE_CALLBACK)
        /* v1.88: abertura sem tela branca — fundo na cor da tela inicial (guardada pela página em bootBg) com o ícone no meio,
           até a página desenhar; depois só a cor (o ícone não pode aparecer atrás da nota, que tem o WebView transparente) */
        bootColor = try { Color.parseColor(getSharedPreferences("traco", MODE_PRIVATE).getString("bootBg", null) ?: "#171614") } catch (_: Exception) { Color.parseColor("#171614") }
        try {
            val ic = getDrawable(R.mipmap.ic_launcher)
            if (ic != null) {
                val ld = LayerDrawable(arrayOf<android.graphics.drawable.Drawable>(ColorDrawable(bootColor), ic)); val sz = (96 * resources.displayMetrics.density).toInt()
                ld.setLayerSize(1, sz, sz); ld.setLayerGravity(1, Gravity.CENTER); window.setBackgroundDrawable(ld)
            } else window.setBackgroundDrawable(ColorDrawable(bootColor))
        } catch (_: Exception) { window.setBackgroundDrawable(ColorDrawable(bootColor)) }
        val root = FrameLayout(this)
        root.addView(page, FrameLayout.LayoutParams(-1, -1)) // v1.46: a página da nota fica atrás do WebView (transparente com a nota aberta)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        if (pageOk) web.setBackgroundColor(Color.TRANSPARENT) else web.setBackgroundColor(bootColor)
        root.addView(ink, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setSupportZoom(false); builtInZoomControls = false; displayZoomControls = false
            textZoom = 100 // o tamanho de fonte do sistema não deve mudar o layout do app
            setSupportMultipleWindows(false)
            allowFileAccess = false
            userAgentString = "$userAgentString TracoNativo/${BuildConfigLite.version(this@MainActivity)}"
        }
        web.addJavascriptInterface(bridge, "TracoNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.host == HOST && u.path?.startsWith("/Traco") == true) return false
                openExternal(u.toString()); return true // Drive, GitHub, etc.: fora do app
            }
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? = inbox.intercept(req.url) ?: bak.intercept(req.url)
            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) { pgFresh = true } /* v1.53.1: só documento novo (navegação do histórico não passa aqui) */
            override fun onPageFinished(view: WebView, url: String) { if (!loaded) web.postDelayed({ window.setBackgroundDrawable(ColorDrawable(bootColor)) }, 1500); loaded = true; if (pgFresh) { pgFresh = false; pgChannel() }; if (inbox.hasAny()) bridge.event("inbox", null) }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)) {
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(object : ServiceWorkerClientCompat() {
                override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? = inbox.intercept(request.url) ?: bak.intercept(request.url)
            })
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null); fileCb = cb
                return try { pickFiles.launch(p.createIntent()); true } catch (e: Exception) { fileCb = null; false }
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            /* v1.20.1: o voltar pergunta primeiro à página (Nav.nativeBack): sem entradas no histórico (nota reaberta sozinha
               ao voltar para o app) o canGoBack era falso e o app ia para o fundo em vez de fechar a nota */
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(function(){try{return window.__tracoBack?window.__tracoBack():'none'}catch(e){return 'none'}})()") { r ->
                    when (r?.trim('"')) {
                        "ok" -> {}
                        "exit" -> moveTaskToBack(true)
                        else -> if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
                    }
                }
            }
        })

        handleIntent(intent)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        if (web.url == null) web.loadUrl(HOME)
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); handleIntent(intent) }
    override fun onWindowFocusChanged(hasFocus: Boolean) { super.onWindowFocusChanged(hasFocus); if (hasFocus) immersive() }
    /* v1.42.2: a página só fica "fora da tela" quando o app some de verdade (onStop). Antes era no onPause, que também acontece
       com o app visível por baixo de uma sobreposição (Gemini/Assistente, cortina de notificações, diálogo) — e o estudo parava de contar */
    override fun onStart() { super.onStart(); web.onResume() }
    override fun onStop() { web.onPause(); super.onStop() }
    /* v1.45.10: aviso de memória do sistema vai para o relatório de bug (5 moderada, 10 baixa, 15 crítica, 20 app escondido…) */
    override fun onTrimMemory(level: Int) { super.onTrimMemory(level); if (::bridge.isInitialized && loaded) bridge.event("trim", level.toString())
        if (::bridge.isInitialized && bridge.lmUsed && (level == 15 || level >= 40)) bridge.lm.trim() } /* v2.48: solta os ~200 MB do modelo das sugestões */

    /* tela cheia "fixa": as barras do sistema aparecem por cima ao puxar da borda e somem sozinhas (sem empurrar a tela) */
    private fun immersive() {
        val c = WindowCompat.getInsetsController(window, window.decorView)
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        c.hide(WindowInsetsCompat.Type.systemBars())
    }

    /* a caneta passa primeiro pela tinta nativa e depois segue normalmente para a página */
    /* v1.46: canal binário para os pixels dos blocos da nota (ArrayBuffer sem base64) — refeito a cada carga da página */
    private var pgFresh = true
    private fun pgChannel() {
        if (!pageOk) return
        try {
            pgPort?.close(); page.reset()
            val ports = WebViewCompat.createWebMessageChannel(web)
            ports[0].setWebMessageCallback(pgHandler, object : WebMessagePortCompat.WebMessageCallbackCompat() {
                override fun onMessage(port: WebMessagePortCompat, message: WebMessageCompat?) {
                    if (message != null && message.type == WebMessageCompat.TYPE_ARRAY_BUFFER) page.pixels(message.arrayBuffer)
                }
            })
            pgPort = ports[0]
            WebViewCompat.postWebMessage(web, WebMessageCompat("traco-pg", arrayOf(ports[1])), Uri.parse("*"))
        } catch (e: Exception) { pageOk = false }
    }

    /* v1.45.11: diário curto da entrada que o ANDROID entrega ao app (dedo encostou/soltou/cancelado, caneta encostou/soltou, caneta
       chegou perto/saiu de perto) — vai no relatório de bug para saber se um toque do dedo nem chegou ao app (o sistema descartou) */
    val inLog = ArrayDeque<String>()
    private var hovering = false
    fun logIn(k: String, ev: MotionEvent, i: Int = ev.actionIndex) {
        val s = "${System.currentTimeMillis()},$k,${ev.getX(i).toInt()},${ev.getY(i).toInt()}"
        synchronized(inLog) { inLog.addLast(s); while (inLog.size > 240) inLog.removeFirst() }
    }
    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        if (ev.pointerCount > 0 && ev.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS) when (ev.actionMasked) {
            MotionEvent.ACTION_HOVER_ENTER -> { hovering = true; logIn("perto", ev) }
            MotionEvent.ACTION_HOVER_EXIT -> { hovering = false; logIn("longe", ev) }
        }
        return super.dispatchGenericMotionEvent(ev)
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        try {
            val i = ev.actionIndex; val ft = ev.getToolType(i) == MotionEvent.TOOL_TYPE_FINGER
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> logIn(if (ft) "dedo+" else "caneta+", ev)
                MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> logIn(if (ft) "dedo-" else "caneta-", ev)
                MotionEvent.ACTION_CANCEL -> logIn(if (ft) "dedoX" else "canetaX", ev)
            }
        } catch (_: Exception) {}
        if (ev.pointerCount > 0 && ev.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS) {
            if (ev.actionMasked == MotionEvent.ACTION_DOWN) web.requestUnbufferedDispatch(ev) // pontos chegam assim que o sensor lê, sem esperar o quadro
            try { ink.onPen(ev) } catch (_: Throwable) {} /* v2.15.5 */
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun handleIntent(i: Intent?) {
        if (i == null) return
        i.getStringExtra("timerAction")?.let { a -> i.removeExtra("timerAction"); bridge.event("timer", a) }
        if (inbox.take(i) && loaded) bridge.event("inbox", null)
    }

    fun openExternal(url: String) {
        val uri = Uri.parse(url)
        if (uri.host?.endsWith("tecconcursos.com.br") == true && openTec(uri)) return
        try { startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
    }

    fun clip(): ClipboardManager = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager

    /* v2.33: app do Claude com o pedido já escrito numa conversa nova (compartilhar texto direto para ele); se ele não aceitar, abre o app; sem o app, o site */
    fun openClaude(text: String) {
        val pkg = "com.anthropic.claude"
        if (text.isNotEmpty()) try {
            startActivity(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return
        } catch (_: Exception) {}
        val go = packageManager.getLaunchIntentForPackage(pkg)
        if (go != null) try { startActivity(go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return } catch (_: Exception) {}
        openExternal("https://claude.ai/new")
    }

    /* v1.39.2: link do TEC → app do TEC Concursos (se instalado), não o navegador.
       1) um app que não é navegador e abre esse link (mesmo sem "abrir links compatíveis" ligado) → abre a questão nele;
       2) senão, abre o app do TEC na tela inicial e copia o link da questão; 3) senão, navegador (false). */
    @Suppress("DEPRECATION")
    private fun openTec(uri: Uri): Boolean {
        val pm = packageManager
        return try {
            val view = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
            val browsers = pm.queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/a")).addCategory(Intent.CATEGORY_BROWSABLE), PackageManager.MATCH_ALL).map { it.activityInfo.packageName }.toSet()
            val app = pm.queryIntentActivities(view, PackageManager.MATCH_ALL).firstOrNull { it.activityInfo.packageName !in browsers && it.activityInfo.packageName != packageName }
            if (app != null) {
                startActivity(Intent(view).setClassName(app.activityInfo.packageName, app.activityInfo.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true
            }
            val tec = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).firstOrNull { r ->
                val p = r.activityInfo.packageName.lowercase(); val l = r.loadLabel(pm).toString().lowercase().trim()
                p.contains("tecconcursos") || p.contains("tec.concursos") || l == "tec concursos" || l == "tecconcursos"
            } ?: return false
            val launch = pm.getLaunchIntentForPackage(tec.activityInfo.packageName) ?: return false
            (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Questão do TEC", uri.toString()))
            Toast.makeText(this, "Abrindo o app do TEC. O link da questão foi copiado.", Toast.LENGTH_LONG).show()
            startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
        } catch (_: Exception) { false }
    }

    fun js(code: String) { runOnUiThread { web.evaluateJavascript(code, null) } }
    fun quote(s: String?): String = if (s == null) "null" else JSONObject.quote(s)
}

/* versão do app (sem depender do BuildConfig) */
object BuildConfigLite {
    fun version(a: android.content.Context): String = try {
        a.packageManager.getPackageInfo(a.packageName, 0).versionName ?: "?"
    } catch (_: Exception) { "?" }
}
