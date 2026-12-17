package io.github.vinift.traco.nativo.ink

import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognition
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModel
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModelIdentifier
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizer
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizerOptions
import com.google.mlkit.vision.digitalink.recognition.Ink
import com.google.mlkit.vision.digitalink.recognition.RecognitionContext
import com.google.mlkit.vision.digitalink.recognition.WritingArea
import org.json.JSONArray
import org.json.JSONObject

/**
 * v2.21 — Leitura da escrita NO APARELHO (ML Kit Digital Ink Recognition, modelo de português ~20 MB baixado uma vez).
 * Substitui a leitura pela internet (Google Input Tools) no corretor/completar quando o modelo está no tablet: sem rede, mais rápida,
 * e com nota de confiança por leitura. A página manda a linha (ou a palavra) já na ordem em que foi escrita, a área de escrita e o
 * texto anterior (pre-context, até 20 letras) — as três coisas que o guia do ML Kit indica para melhorar a leitura.
 */
class InkRec {
    private val mgr = RemoteModelManager.getInstance()
    private var model: DigitalInkRecognitionModel? = null
    private var rec: DigitalInkRecognizer? = null
    private var tag = ""

    private fun modelFor(): DigitalInkRecognitionModel? {
        model?.let { return it }
        for (t in listOf("pt-BR", "pt-PT", "pt")) {
            val id = try { DigitalInkRecognitionModelIdentifier.fromLanguageTag(t) } catch (_: Throwable) { null } ?: continue
            tag = t; model = DigitalInkRecognitionModel.builder(id).build(); return model
        }
        return null
    }

    /** estado do modelo; download=true baixa (só com Wi-Fi se wifiOnly) */
    fun model(download: Boolean, wifiOnly: Boolean, cb: (JSONObject) -> Unit) {
        val m = modelFor() ?: run { cb(JSONObject().put("ok", 0).put("erro", "sem modelo de português")); return }
        mgr.isModelDownloaded(m).addOnSuccessListener { has ->
            if (has || !download) { cb(JSONObject().put("ok", if (has) 1 else 0).put("tag", tag)); return@addOnSuccessListener }
            val cond = DownloadConditions.Builder().apply { if (wifiOnly) requireWifi() }.build()
            mgr.download(m, cond).addOnSuccessListener { cb(JSONObject().put("ok", 1).put("tag", tag).put("baixou", 1)) }
                .addOnFailureListener { e -> cb(JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) }
        }.addOnFailureListener { e -> cb(JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) }
    }

    /** j = {s: [[x…],[y…],[t…]]…, w, h, pre} → {ok, c: [[texto, nota|null]…]} */
    fun recognize(json: String, cb: (JSONObject) -> Unit) {
        try {
            val m = modelFor() ?: run { cb(JSONObject().put("ok", 0)); return }
            val r = rec ?: DigitalInkRecognition.getClient(DigitalInkRecognizerOptions.builder(m).build()).also { rec = it }
            val o = JSONObject(json); val S = o.getJSONArray("s"); val ib = Ink.builder()
            for (k in 0 until S.length()) {
                val st = S.getJSONArray(k); val xs = st.getJSONArray(0); val ys = st.getJSONArray(1); val ts = st.getJSONArray(2)
                val sb = Ink.Stroke.builder(); for (i in 0 until xs.length()) sb.addPoint(Ink.Point.create(xs.getDouble(i).toFloat(), ys.getDouble(i).toFloat(), ts.getLong(i)))
                ib.addStroke(sb.build())
            }
            val cx = RecognitionContext.builder().setPreContext(o.optString("pre", "").takeLast(20))
            val w = o.optDouble("w", 0.0).toFloat(); val h = o.optDouble("h", 0.0).toFloat()
            if (w > 0f && h > 0f) cx.setWritingArea(WritingArea(w, h))
            r.recognize(ib.build(), cx.build()).addOnSuccessListener { res ->
                val c = JSONArray(); for (cand in res.candidates) c.put(JSONArray().put(cand.text).put(cand.score?.toDouble() ?: JSONObject.NULL))
                cb(JSONObject().put("ok", 1).put("c", c))
            }.addOnFailureListener { e -> cb(JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) }
        } catch (e: Throwable) { cb(JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) }
    }
}
