/**
 * ============================================================
 * AI Customer Sentiment & CS Response Generator
 * app.js — Main application logic (Vanilla JS, modular)
 * ============================================================
 *
 * Architecture:
 *   SAMPLES          — preset review texts
 *   Layer 1          — runLayer1()    Sentiment Analyst
 *   Layer 2A         — runLayer2A()   Strategic Action Items
 *   Layer 2B         — runLayer2B()   CS Auto-Reply Draft
 *   Render helpers   — renderMetrics(), renderActionTable(),
 *                      updateChart(), updateKPIs()
 *   Orchestrator     — runAnalysis()
 * ============================================================
 */

'use strict';

/* ════════════════════════════════════════════════════════════
   PRESET SAMPLE DATA
   Three realistic e-commerce review scenarios.
════════════════════════════════════════════════════════════ */
const SAMPLES = {
  /**
   * Bad review: battery drain, slow delivery, broken packaging,
   * unresponsive CS.
   */
  bad: `Produk ini sangat mengecewakan! Baru dipakai 2 minggu baterai sudah drop 40%, padahal di deskripsi katanya tahan 2 tahun. Selain itu pengiriman sangat lambat, barang saya pesan tanggal 1 baru sampai tanggal 10 dan tanpa ada notifikasi apapun. Packagingnya pun compang-camping, kardus jebol di sudut. Saya sudah coba hubungi CS tapi tidak ada respon selama 3 hari. Sangat tidak merekomendasikan toko ini. Harga mahal tapi kualitas sangat di bawah standar. Ini pengalaman belanja online terburuk saya!`,

  /**
   * Good review: original product, thick bubble wrap, fast delivery,
   * responsive CS, competitive price.
   */
  good: `Saya sangat puas dengan pembelian ini! Barang original 100% sesuai dengan deskripsi, packaging bubble wrap tebal berlapis-lapis sehingga barang tiba dalam kondisi sempurna tanpa cacat. Pengiriman super cepat, pesan hari ini besok sudah sampai via same-day delivery. Harga juga sangat kompetitif dibanding toko lain. CS-nya responsif banget, pertanyaan saya dijawab dalam 5 menit. Produknya berkualitas premium, performa melebihi ekspektasi. Sudah rekomendasikan ke semua teman-teman. Pasti beli lagi!`,

  /**
   * Neutral review: standard product, normal shipping,
   * no significant praise or complaint.
   */
  neutral: `Produk yang diterima sesuai deskripsi, tidak ada kekurangan yang berarti. Kualitas standar untuk harga yang ditawarkan. Pengiriman normal, sekitar 4-5 hari kerja, masih dalam batas wajar. Packaging cukup, tidak berlebihan tapi barang aman sampai. Belum sempat mencoba performa penuh produk ini jadi belum bisa komentar banyak. CS belum pernah saya hubungi jadi tidak bisa menilai. Secara keseluruhan transaksi berjalan normal tanpa masalah. Mungkin akan beli lagi jika ada kebutuhan.`,
};

/* ════════════════════════════════════════════════════════════
   SESSION STATE
   Accumulated across multiple analyses in the same session.
════════════════════════════════════════════════════════════ */
let state = {
  totalProcessed: 0,
  positiveCount:  0,
  negativeCount:  0,
};

/** Reference to the active Chart.js instance (for destroy/re-create). */
let sentimentChartInstance = null;

/* ════════════════════════════════════════════════════════════
   UTILITY
════════════════════════════════════════════════════════════ */

/** Promise-based sleep used to simulate async AI processing stages. */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ════════════════════════════════════════════════════════════
   SAMPLE LOADER
   Fills the textarea and highlights the clicked Quick Test button.
════════════════════════════════════════════════════════════ */
function loadSample(type) {
  const textarea = document.getElementById('reviewInput');
  if (!textarea) return;

  textarea.value = SAMPLES[type] || '';
  textarea.focus();

  // Toggle active class on sample buttons
  ['bad', 'good', 'neutral'].forEach((key) => {
    const btn = document.getElementById(`btn-${key}`);
    if (btn) btn.classList.toggle('active', key === type);
  });
}

/* ════════════════════════════════════════════════════════════
   LAYER 1 — SENTIMENT ANALYST
   ─────────────────────────────────────────────────────────
   Evaluates four quality dimensions:
     • Kualitas Produk (Product Quality)
     • Performa        (Performance)
     • Harga           (Price)
     • Layanan / CS    (Service)

   Each dimension is scored 0–100 via keyword-bank matching.
   A score ≥ 65 = positive, 40–64 = neutral, < 40 = negative.
   Returns:
     { dimensions, avg, sentiment, label, narrative }
════════════════════════════════════════════════════════════ */
function runLayer1(text) {
  const lower = text.toLowerCase();

  // ── Keyword banks (positive / negative per dimension) ──
  const KW = {
    qualityPos: ['original','ori','asli','kualitas bagus','premium','berkualitas','sempurna','memuaskan','sesuai deskripsi','tanpa cacat'],
    qualityNeg: ['palsu','kw','rusak','cacat','jelek','mengecewakan','tidak sesuai','compang-camping','jebol','di bawah standar'],
    perfPos:    ['cepat','responsif','performa','melebihi ekspektasi','tahan lama','kencang','awet','lancar','berkualitas premium'],
    perfNeg:    ['lambat','drop','lemah','tidak responsif','lemot','baterai','macet','nge-lag','pengiriman lambat'],
    pricePos:   ['murah','kompetitif','worth','harga terjangkau','sesuai harga','value','harga bagus'],
    priceNeg:   ['mahal','tidak sebanding','kemahalan','tidak worth','overpriced','harga mahal'],
    servicePos: ['responsif','dijawab','ramah','5 menit','dilayani','notifikasi','direspon','cepat direspon','cs'],
    serviceNeg: ['tidak ada respon','tidak merespon','cs tidak','tanpa notifikasi','3 hari','tidak dibalas','no respon'],
  };

  /**
   * Score a dimension based on keyword matches.
   * Starts at 50 (neutral), +15 per positive match, -15 per negative match.
   * Clamped to [5, 95].
   */
  function scoreAxis(posKW, negKW) {
    let s = 50;
    posKW.forEach((kw) => { if (lower.includes(kw)) s += 15; });
    negKW.forEach((kw) => { if (lower.includes(kw)) s -= 15; });
    return Math.max(5, Math.min(95, s));
  }

  const dimensions = {
    'Kualitas Produk': scoreAxis(KW.qualityPos, KW.qualityNeg),
    'Performa':        scoreAxis(KW.perfPos,    KW.perfNeg),
    'Harga':           scoreAxis(KW.pricePos,   KW.priceNeg),
    'Layanan (CS)':    scoreAxis(KW.servicePos, KW.serviceNeg),
  };

  // Overall average
  const scores = Object.values(dimensions);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;

  // Overall sentiment classification
  let sentiment, label;
  if (avg >= 65)      { sentiment = 'positive'; label = 'Positif 😊'; }
  else if (avg >= 40) { sentiment = 'neutral';  label = 'Netral 😐';  }
  else                { sentiment = 'negative'; label = 'Negatif 😠'; }

  // ── Formal narrative summaries (1–2 paragraphs, Bahasa Indonesia) ──
  const NARRATIVES = {
    positive: `Berdasarkan analisis mendalam terhadap ulasan pelanggan, keseluruhan pengalaman berbelanja dinilai <strong>sangat positif</strong>. Pelanggan mengekspresikan kepuasan tinggi terhadap kualitas produk yang diterima, kecepatan pengiriman, serta responsivitas layanan pelanggan. Indikator kepercayaan konsumen berada pada level tinggi, yang tercermin dari niat pelanggan untuk melakukan pembelian ulang dan merekomendasikan kepada pihak lain.<br><br>Dari perspektif strategis, ulasan ini merupakan aset reputasi yang bernilai. Tim operasional dan layanan pelanggan berhasil memenuhi bahkan melampaui ekspektasi konsumen. Konsistensi standar layanan ini perlu dipertahankan dan dijadikan <em>benchmark</em> kualitas jangka panjang.`,

    neutral: `Analisis terhadap ulasan pelanggan menunjukkan pengalaman berbelanja yang bersifat <strong>moderat dan proporsional</strong>. Tidak terdapat keluhan signifikan maupun pujian yang menonjol. Produk dinilai memenuhi standar minimum yang dijanjikan, pengiriman berjalan dalam batas waktu normal, dan tidak ada masalah kritis yang dilaporkan.<br><br>Meskipun tidak terdapat indikator kepuasan yang kuat, ulasan netral semacam ini mengandung peluang peningkatan yang belum dioptimalkan. Diperlukan upaya proaktif dari tim produk dan layanan untuk mengkonversi pengalaman "biasa" menjadi pengalaman yang berkesan, guna meningkatkan loyalitas dan kemungkinan pembelian ulang.`,

    negative: `Hasil analisis mengidentifikasi pengalaman pelanggan yang <strong>sangat negatif</strong> dan memerlukan penanganan segera. Terdapat keluhan signifikan mencakup aspek kualitas produk, performa, keterlambatan pengiriman, dan kegagalan respons layanan pelanggan. Pola keluhan ini mengindikasikan potensi risiko reputasi yang dapat berdampak pada penurunan kepercayaan konsumen secara lebih luas.<br><br>Diperlukan eskalasi lintas departemen secara <em>immediate</em>—melibatkan tim Quality Control, Logistik, dan Customer Service—untuk menginvestigasi akar masalah, memberikan resolusi konkret kepada pelanggan yang bersangkutan, serta membangun mekanisme pencegahan agar insiden serupa tidak terulang.`,
  };

  return {
    dimensions,
    avg,
    sentiment,
    label,
    narrative: NARRATIVES[sentiment],
  };
}

/* ════════════════════════════════════════════════════════════
   LAYER 2A — STRATEGIC ACTION ITEMS ENGINE
   ─────────────────────────────────────────────────────────
   Returns an array of action objects:
   { priority, team, action, target }
   Grouped by sentiment type (negative / neutral / positive).
════════════════════════════════════════════════════════════ */
function runLayer2A(sentiment) {
  const ACTION_PLANS = {
    negative: [
      { priority: 'High',   team: 'Quality Control', action: 'Lakukan audit menyeluruh batch produk terkait; periksa spesifikasi baterai dan material packaging.',                                      target: '3 hari kerja' },
      { priority: 'High',   team: 'Logistics',        action: 'Investigasi rantai pengiriman: identifikasi titik keterlambatan dan koordinasi SLA ulang dengan mitra ekspedisi.',                       target: '2 hari kerja' },
      { priority: 'High',   team: 'Customer Service', action: 'Hubungi pelanggan dalam 1×24 jam; tawarkan penggantian produk, refund penuh, atau kredit toko sesuai kebijakan.',                       target: '1×24 jam'    },
      { priority: 'Medium', team: 'Product',          action: 'Review seluruh klaim teknis di halaman produk—pastikan data daya tahan baterai akurat dan dapat diverifikasi secara independen.',        target: '1 minggu'    },
      { priority: 'Medium', team: 'Customer Service', action: 'Evaluasi SLA respons CS; implementasi auto-acknowledgement dan escalation matrix untuk tiket yang tidak terselesaikan dalam > 24 jam.', target: '2 minggu'    },
      { priority: 'Low',    team: 'Marketing',        action: 'Audit konten iklan dan halaman produk untuk mengeliminasi overpromise yang memicu ekspektasi tidak realistis dari konsumen.',            target: '2 minggu'    },
    ],
    neutral: [
      { priority: 'Medium', team: 'Product',          action: 'Identifikasi fitur unggulan yang dapat dikembangkan untuk membedakan produk secara kompetitif.',                                         target: '2 minggu'    },
      { priority: 'Medium', team: 'Customer Service', action: 'Implementasi program follow-up proaktif pasca-pengiriman untuk meningkatkan engagement dan meminta feedback mendalam.',                  target: '1 minggu'    },
      { priority: 'Medium', team: 'Logistics',        action: 'Evaluasi opsi upgrade kecepatan pengiriman default atau tambahkan fitur notifikasi real-time tracking untuk semua pesanan.',             target: '3 minggu'    },
      { priority: 'Low',    team: 'Marketing',        action: 'Kembangkan program loyalty atau first-repeat-purchase incentive untuk mendorong konversi ulang.',                                        target: '1 bulan'     },
      { priority: 'Low',    team: 'Product',          action: 'Tambahkan panduan penggunaan produk yang komprehensif (video / infografis) untuk meningkatkan perceived value pelanggan.',               target: '3 minggu'    },
    ],
    positive: [
      { priority: 'Medium', team: 'Marketing',        action: 'Manfaatkan ulasan ini sebagai social proof di halaman produk, iklan digital, dan email campaign segmen loyal.',                         target: '3 hari kerja' },
      { priority: 'Medium', team: 'Customer Service', action: 'Kirim ucapan terima kasih personal disertai voucher loyalitas eksklusif sebagai apresiasi atas ulasan positif.',                        target: '2 hari kerja' },
      { priority: 'Low',    team: 'Product',          action: 'Dokumentasikan standar produk saat ini sebagai quality baseline untuk batch produksi dan pengadaan berikutnya.',                         target: '2 minggu'    },
      { priority: 'Low',    team: 'Logistics',        action: 'Pertahankan SLA pengiriman saat ini; jadikan sebagai best-practice untuk direplikasi di region atau kategori produk lain.',             target: '1 bulan'     },
    ],
  };

  return ACTION_PLANS[sentiment] || ACTION_PLANS.neutral;
}

/* ════════════════════════════════════════════════════════════
   LAYER 2B — CS AUTO-REPLY DRAFT ENGINE
   ─────────────────────────────────────────────────────────
   Returns a ready-to-send CS message string tailored to the
   detected overall sentiment.
════════════════════════════════════════════════════════════ */
function runLayer2B(sentiment) {
  const REPLIES = {
    negative:
`Yth. Bapak/Ibu Pelanggan yang Terhormat,

Pertama-tama, kami ingin menyampaikan permohonan maaf yang sebesar-besarnya atas pengalaman berbelanja yang tidak menyenangkan ini. Kami sangat memahami betapa mengecewakan dan frustrasinya situasi yang Bapak/Ibu alami, dan hal ini sama sekali tidak mencerminkan standar layanan yang kami perjuangkan setiap harinya.

Kami telah menerima dan mencatat seluruh keluhan Bapak/Ibu dengan sangat serius. Tim kami akan segera melakukan investigasi menyeluruh terkait:
  • Kualitas produk yang tidak sesuai dengan spesifikasi yang kami janjikan
  • Keterlambatan pengiriman dan kondisi packaging yang tidak memadai
  • Ketidakresponsifan tim CS kami dalam menanggapi pertanyaan Bapak/Ibu

Sebagai bentuk tanggung jawab kami, kami menawarkan pilihan solusi berikut:
  ✅ Penggantian produk baru (tanpa biaya pengiriman tambahan)
  ✅ Pengembalian dana penuh (refund 100% ke metode pembayaran asal)
  ✅ Kredit toko senilai 150% dari harga pembelian untuk transaksi selanjutnya

Mohon balas pesan ini atau hubungi kami melalui Live Chat dengan menyertakan nomor pesanan Bapak/Ibu, agar proses resolusi dapat kami tangani dalam 1×24 jam.

Sekali lagi, kami memohon maaf atas ketidaknyamanan ini dan berkomitmen penuh untuk memberikan pengalaman yang jauh lebih baik ke depannya.

Hormat kami,
Tim Customer Service`,

    neutral:
`Yth. Bapak/Ibu Pelanggan yang Terhormat,

Terima kasih telah meluangkan waktu untuk memberikan ulasan dan berbagi pengalaman berbelanja bersama kami. Setiap masukan dari pelanggan adalah bahan bakar semangat kami untuk terus berkembang dan meningkatkan layanan.

Kami senang mengetahui bahwa transaksi berjalan lancar dan produk yang diterima sesuai dengan deskripsi. Kami memahami bahwa pengalaman kali ini mungkin belum memberikan kesan luar biasa, dan hal tersebut menjadi catatan penting bagi seluruh tim kami.

Untuk meningkatkan pengalaman Bapak/Ibu ke depannya, kami ingin menginformasikan beberapa layanan unggulan yang dapat Bapak/Ibu manfaatkan:
  🚀 Opsi same-day & next-day delivery yang lebih cepat
  💬 Live chat CS siap membantu 24/7 tanpa biaya tambahan
  🎁 Program membership untuk akses benefit eksklusif dan harga spesial

Jika ada pertanyaan atau hal yang ingin disampaikan lebih lanjut mengenai produk yang telah diterima, jangan ragu untuk menghubungi kami kapan saja.

Kami berharap dapat memberikan pengalaman yang lebih berkesan di pembelian Bapak/Ibu berikutnya!

Hormat kami,
Tim Customer Service`,

    positive:
`Yth. Bapak/Ibu Pelanggan yang Terhormat,

Terima kasih banyak atas ulasan yang luar biasa dan kata-kata baik yang telah Bapak/Ibu sampaikan! Membaca pengalaman positif seperti ini adalah motivasi terbesar bagi seluruh tim kami untuk terus memberikan yang terbaik setiap harinya.

Kami sangat senang mendengar bahwa produk yang Bapak/Ibu terima memenuhi ekspektasi—mulai dari keaslian produk, kondisi packaging, kecepatan pengiriman, hingga responsivitas tim CS kami. Setiap aspek yang Bapak/Ibu sebutkan mencerminkan standar kualitas yang kami jaga dengan sepenuh hati.

Sebagai ungkapan terima kasih atas kepercayaan dan apresiasi Bapak/Ibu, kami dengan senang hati memberikan:
  🎁 Voucher diskon 15% untuk pembelian berikutnya (kode: THANKYOU15 — berlaku 30 hari)
  ⭐ Poin loyalitas bonus yang sudah kami kreditkan langsung ke akun Anda

Kami berharap dapat terus melayani Bapak/Ibu dan keluarga di pembelian-pembelian selanjutnya. Rekomendasikan kami kepada orang-orang terkasih Anda—bersama-sama kita bangun pengalaman belanja online yang menyenangkan dan terpercaya!

Terima kasih telah menjadi pelanggan setia kami.

Salam hangat,
Tim Customer Service`,
  };

  return REPLIES[sentiment] || REPLIES.neutral;
}

/* ════════════════════════════════════════════════════════════
   RENDER HELPERS
════════════════════════════════════════════════════════════ */

/**
 * renderMetrics
 * Renders color-coded metric score cards for each dimension.
 * @param {Object} dimensions — { [label]: score (0–100) }
 */
function renderMetrics(dimensions) {
  const container = document.getElementById('metricScores');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(dimensions).forEach(([label, score]) => {
    const color     = score >= 65 ? '#22c55e' : score >= 40 ? '#eab308' : '#ef4444';
    const textColor = score >= 65 ? '#15803d' : score >= 40 ? '#92400e' : '#dc2626';
    const fill      = `<div class="metric-fill" style="width:${score}%;background:${color};"></div>`;

    container.insertAdjacentHTML('beforeend', `
      <div class="metric-card">
        <div class="metric-card-header">
          <span class="metric-card-label">${label}</span>
          <span class="metric-card-value" style="color:${textColor};">${score}</span>
        </div>
        <div class="metric-bar">${fill}</div>
      </div>`);
  });
}

/**
 * updateChart
 * Destroys any existing Chart.js instance and creates a fresh doughnut chart.
 * @param {Object} dimensions — { [label]: score (0–100) }
 */
function updateChart(dimensions) {
  const canvas = document.getElementById('sentimentChart');
  if (!canvas) return;

  if (sentimentChartInstance) {
    sentimentChartInstance.destroy();
    sentimentChartInstance = null;
  }

  const labels = Object.keys(dimensions);
  const data   = Object.values(dimensions);
  const colors = data.map((v) => v >= 65 ? '#22c55e' : v >= 40 ? '#eab308' : '#ef4444');

  sentimentChartInstance = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverOffset: 7,
      }],
    },
    options: {
      responsive: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { size: 11 }, padding: 9, color: '#57606a' },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${ctx.parsed}`,
          },
        },
      },
    },
  });
}

/**
 * renderActionTable
 * Populates the action-items <tbody> and priority summary chips.
 * @param {Array} actions — array of action objects
 */
function renderActionTable(actions) {
  const tbody = document.getElementById('actionTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  actions.forEach(({ priority, team, action, target }) => {
    const pillClass =
      priority === 'High'   ? 'priority-high' :
      priority === 'Medium' ? 'priority-medium' :
                              'priority-low';

    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td><span class="${pillClass}">${priority}</span></td>
        <td style="font-weight:600;">${team}</td>
        <td>${action}</td>
        <td style="color:#57606a;white-space:nowrap;">${target}</td>
      </tr>`);
  });

  // Priority summary chips above the table
  const chips = document.getElementById('prioritySummaryChips');
  if (chips) {
    const high   = actions.filter((a) => a.priority === 'High').length;
    const medium = actions.filter((a) => a.priority === 'Medium').length;
    const low    = actions.filter((a) => a.priority === 'Low').length;
    chips.innerHTML = `
      <span class="priority-high">${high} High</span>
      <span class="priority-medium">${medium} Medium</span>
      <span class="priority-low">${low} Low</span>`;
  }
}

/**
 * updateKPIs
 * Increments session state and refreshes all four KPI cards.
 * @param {string} sentiment — 'positive' | 'neutral' | 'negative'
 * @param {Array}  actions   — action items array (to count High priority)
 */
function updateKPIs(sentiment, actions) {
  state.totalProcessed++;
  if (sentiment === 'positive') state.positiveCount++;
  if (sentiment === 'negative') state.negativeCount++;

  const posPct    = Math.round((state.positiveCount / state.totalProcessed) * 100);
  const negPct    = Math.round((state.negativeCount / state.totalProcessed) * 100);
  const highItems = actions.filter((a) => a.priority === 'High').length;

  // Update DOM
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const setW = (id, w)  => { const el = document.getElementById(id); if (el) el.style.width = w + '%'; };

  set('kpiTotal',    state.totalProcessed);
  set('kpiPositive', posPct + '%');
  set('kpiNegative', negPct + '%');
  set('kpiHigh',     highItems);
  setW('kpiPositiveFill', posPct);
  setW('kpiNegativeFill', negPct);
}

/* ════════════════════════════════════════════════════════════
   COPY CS REPLY TO CLIPBOARD
════════════════════════════════════════════════════════════ */
function copyCSReply() {
  const draft = document.getElementById('csReplyDraft');
  if (!draft) return;

  navigator.clipboard.writeText(draft.innerText).then(() => {
    const btn = document.getElementById('copyBtn');
    if (!btn) return;
    btn.textContent = '✅ Tersalin!';
    setTimeout(() => { btn.textContent = '📋 Salin Teks'; }, 2200);
  }).catch(() => {
    alert('Tidak dapat menyalin teks. Silakan salin secara manual.');
  });
}

/* ════════════════════════════════════════════════════════════
   MAIN ANALYSIS ORCHESTRATOR
   ─────────────────────────────────────────────────────────
   Coordinates all three AI layers with simulated async delays
   to provide realistic loading feedback to the user.
════════════════════════════════════════════════════════════ */
async function runAnalysis() {
  const input = document.getElementById('reviewInput');
  const text  = input ? input.value.trim() : '';

  if (!text) {
    alert('⚠️ Silakan masukkan teks ulasan terlebih dahulu.');
    return;
  }

  // ── UI: show loading, hide previous results ──
  document.getElementById('resultContainer').style.display = 'none';
  document.getElementById('loadingState').style.display    = 'block';

  // ── Layer 1 ──
  setLoadingLabel(' — Layer 1: Sentiment Analysis');
  await sleep(700);
  const l1 = runLayer1(text);

  // ── Layer 2A ──
  setLoadingLabel(' — Layer 2A: Action Items');
  await sleep(500);
  const actions = runLayer2A(l1.sentiment);

  // ── Layer 2B ──
  setLoadingLabel(' — Layer 2B: CS Auto-Reply');
  await sleep(400);
  const csReply = runLayer2B(l1.sentiment);

  // ── Render Layer 1 ──
  const badgeEl = document.getElementById('overallSentimentBadge');
  if (badgeEl) {
    badgeEl.innerHTML =
      `<span class="sentiment-badge sentiment-${l1.sentiment}">${l1.label}</span>`;
  }

  renderMetrics(l1.dimensions);
  updateChart(l1.dimensions);

  const narrativeEl = document.getElementById('narrativeSummary');
  if (narrativeEl) narrativeEl.innerHTML = l1.narrative;

  // ── Render Layer 2A ──
  renderActionTable(actions);

  // ── Render Layer 2B ──
  const replyEl = document.getElementById('csReplyDraft');
  if (replyEl) replyEl.textContent = csReply;

  // ── Update KPIs ──
  updateKPIs(l1.sentiment, actions);

  // ── UI: hide loading, reveal results, scroll into view ──
  document.getElementById('loadingState').style.display    = 'none';
  document.getElementById('resultContainer').style.display = 'block';

  document.getElementById('resultContainer').scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

/** Helper: updates the loading layer label text. */
function setLoadingLabel(text) {
  const el = document.getElementById('loadingLayer');
  if (el) el.textContent = text;
}

/* ════════════════════════════════════════════════════════════
   RESPONSIVE CHART GRID
   Switches the chart/narrative layout to single-column on
   narrow viewports without relying on Tailwind breakpoints.
════════════════════════════════════════════════════════════ */
function adjustChartGrid() {
  const grid = document.getElementById('chartNarrativeGrid');
  if (!grid) return;
  grid.style.gridTemplateColumns = window.innerWidth < 580 ? '1fr' : '220px 1fr';
}

window.addEventListener('resize', adjustChartGrid);
adjustChartGrid();
