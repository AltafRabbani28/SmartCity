/* ==========================================================================
   SiMBK-Mobility | Smart Traffic Command Center — Application Logic
   Koridor Bawah Flyover MBK, Kota Bandar Lampung
   ========================================================================== */

(function () {
  'use strict';

  // -----------------------------
  // 1. KONSTANTA & DATA SKENARIO
  // -----------------------------
  const MBK_CENTER = [-5.3818, 105.2596];
  const MBK_ZOOM = 16;

  const SCENARIOS = {
    pagi: {
      id: 'pagi',
      label: 'Jam Sibuk Pagi (07:00 - 09:00)',
      baseVolume: 3140,
      volumeDelta: '+14,2% vs rata-rata harian',
      baseCongestion: 76,
      baseDelay: 7.2,
      segments: {
        teukuUmar: 78,
        pagarAlam: 82,
        sultanAgung: 69
      },
      friction: {
        arus: 34,
        uturn: 28,
        mbk: 14,
        spbu: 24
      },
      timeLabels: ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00'],
      actualVolumes: [2180, 2910, 3140],
      projectedBaseVolumes: [2860, 2490, 2260],
      actualCongestion: [52, 71, 76],
      projectedBaseCongestion: [68, 56, 47]
    },
    siang: {
      id: 'siang',
      label: 'Siang Hari (12:00 - 14:00)',
      baseVolume: 2240,
      volumeDelta: '-6,5% vs rata-rata harian',
      baseCongestion: 42,
      baseDelay: 2.4,
      segments: {
        teukuUmar: 44,
        pagarAlam: 40,
        sultanAgung: 38
      },
      friction: {
        arus: 22,
        uturn: 16,
        mbk: 18,
        spbu: 16
      },
      timeLabels: ['11:00', '12:00', '13:00', '14:00', '15:00', '16:00'],
      actualVolumes: [2050, 2240, 2310],
      projectedBaseVolumes: [2480, 2820, 3190],
      actualCongestion: [36, 42, 44],
      projectedBaseCongestion: [51, 64, 77]
    },
    sore: {
      id: 'sore',
      label: 'Jam Sibuk Sore (16:30 - 18:30)',
      baseVolume: 3420,
      volumeDelta: '+18,4% vs rata-rata harian',
      baseCongestion: 84,
      baseDelay: 8.5,
      segments: {
        teukuUmar: 88,
        pagarAlam: 83,
        sultanAgung: 79
      },
      friction: {
        arus: 38,
        uturn: 32,
        mbk: 26,
        spbu: 29
      },
      timeLabels: ['15:30', '16:30', '17:30', '18:30', '19:30', '20:30'],
      actualVolumes: [2640, 3190, 3420],
      projectedBaseVolumes: [3310, 2940, 2520],
      actualCongestion: [63, 79, 84],
      projectedBaseCongestion: [81, 69, 55]
    },
    akhir_pekan: {
      id: 'akhir_pekan',
      label: 'Akhir Pekan (19:00 - 21:00)',
      baseVolume: 2960,
      volumeDelta: '+11,8% vs rata-rata harian',
      baseCongestion: 68,
      baseDelay: 6.1,
      segments: {
        teukuUmar: 72,
        pagarAlam: 61,
        sultanAgung: 65
      },
      friction: {
        arus: 26,
        uturn: 24,
        mbk: 36,
        spbu: 18
      },
      timeLabels: ['18:00', '19:00', '20:00', '21:00', '22:00', '23:00'],
      actualVolumes: [2510, 2840, 2960],
      projectedBaseVolumes: [2890, 2410, 1890],
      actualCongestion: [54, 65, 68],
      projectedBaseCongestion: [66, 51, 34]
    }
  };

  // Geometri Koridor Jalan Sekitar Flyover MBK, Bandar Lampung
  const CORRIDOR_COORDS = {
    pagarAlam: [
      [-5.3774, 105.2583],
      [-5.3792, 105.2589],
      [-5.3805, 105.2593],
      [-5.3818, 105.2596]
    ],
    teukuUmar: [
      [-5.3818, 105.2596],
      [-5.3831, 105.2594],
      [-5.3845, 105.2592],
      [-5.3863, 105.2589]
    ],
    sultanAgung: [
      [-5.3818, 105.2596],
      [-5.3817, 105.2611],
      [-5.3814, 105.2629],
      [-5.3809, 105.2651]
    ],
    flyoverDeck: [
      [-5.3791, 105.25885],
      [-5.3818, 105.2596],
      [-5.3841, 105.25925]
    ]
  };

  // -----------------------------
  // 2. STATE APLIKASI
  // -----------------------------
  const state = {
    scenarioId: 'sore',
    mode: 'operator', // 'operator' | 'public'
    interventions: {
      uturnSelatan: false,
      uturnUtara: false,
      spbuCone: false,
      mbkGate: false
    },
    lastValidatedAt: null
  };

  // Referensi Instance Peta & Grafik
  let map = null;
  let polylines = {};
  let markers = {};
  let volumeTrendChart = null;
  let sideFrictionChart = null;

  // -----------------------------
  // 3. HELPER STATUS & PERHITUNGAN
  // -----------------------------
  function getTrafficStatus(index) {
    if (index >= 75) {
      return {
        label: 'Macet',
        color: '#EF4444',
        badgeClass: 'bg-red-500/20 text-red-300 border border-red-500/40',
        barClass: 'bg-red-500',
        iconBoxClass: 'bg-red-500/15 border border-red-400/30',
        iconColorClass: 'text-red-400'
      };
    }
    if (index >= 45) {
      return {
        label: 'Padat Merayap',
        color: '#F59E0B',
        badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/40',
        barClass: 'bg-amber-500',
        iconBoxClass: 'bg-amber-500/15 border border-amber-400/30',
        iconColorClass: 'text-amber-400'
      };
    }
    return {
      label: 'Lancar',
      color: '#10B981',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
      barClass: 'bg-emerald-500',
      iconBoxClass: 'bg-emerald-500/15 border border-emerald-400/30',
      iconColorClass: 'text-emerald-400'
    };
  }

  function formatNumberID(num) {
    return Math.round(num).toLocaleString('id-ID');
  }

  function formatDecimalID(num, digits = 1) {
    return Number(num).toFixed(digits).replace('.', ',');
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Menghitung seluruh metrik simulasi berdasarkan skenario waktu & toggle rekayasa aktif.
   */
  function computeSimulation() {
    const sc = SCENARIOS[state.scenarioId];
    const iv = state.interventions;

    let congestionReduction = 0;
    let delayReduction = 0;

    let segTeuku = sc.segments.teukuUmar;
    let segPagar = sc.segments.pagarAlam;
    let segSultan = sc.segments.sultanAgung;

    let frArus = sc.friction.arus;
    let frUturn = sc.friction.uturn;
    let frMbk = sc.friction.mbk;
    let frSpbu = sc.friction.spbu;

    let activeCount = 0;
    let uturnClosedCount = 0;

    if (iv.uturnSelatan) {
      activeCount++;
      uturnClosedCount++;
      congestionReduction += 12;
      delayReduction += 1.8;
      segTeuku -= 16;
      segSultan -= 6;
      frUturn *= 0.52;
      frArus *= 0.88;
    }

    if (iv.uturnUtara) {
      activeCount++;
      uturnClosedCount++;
      congestionReduction += 11;
      delayReduction += 1.6;
      segPagar -= 17;
      segSultan -= 5;
      frUturn *= 0.48;
      frArus *= 0.88;
    }

    if (iv.spbuCone) {
      activeCount++;
      congestionReduction += 9;
      delayReduction += 1.4;
      segTeuku -= 15;
      frSpbu *= 0.32;
    }

    if (iv.mbkGate) {
      activeCount++;
      congestionReduction += 10;
      delayReduction += 1.5;
      segTeuku -= 8;
      segSultan -= 14;
      frMbk *= 0.38;
      frArus *= 0.92;
    }

    const congestionIndex = clamp(Math.round(sc.baseCongestion - congestionReduction), 14, 98);
    const delayMinutes = clamp(Number((sc.baseDelay - delayReduction).toFixed(1)), 0.8, 15.0);

    // Kelancaran meningkatkan kapasitas throughput sedikit (+1.5% per intervensi)
    const throughputGain = 1 + activeCount * 0.015;
    const totalVolume = Math.round(sc.baseVolume * throughputGain);

    const segments = {
      teukuUmar: clamp(Math.round(segTeuku), 15, 98),
      pagarAlam: clamp(Math.round(segPagar), 15, 98),
      sultanAgung: clamp(Math.round(segSultan), 15, 98)
    };

    const friction = {
      arus: Math.round(frArus),
      uturn: Math.round(frUturn),
      mbk: Math.round(frMbk),
      spbu: Math.round(frSpbu)
    };

    // Proyeksi 3 jam ke depan dipengaruhi oleh rekayasa aktif
    const reductionRatio = congestionReduction / 100;
    const projectedCongestion = sc.projectedBaseCongestion.map((val, idx) =>
      clamp(Math.round(val - congestionReduction * (0.95 - idx * 0.12)), 12, 98)
    );
    const projectedVolumes = sc.projectedBaseVolumes.map((val) =>
      Math.round(val * (1 + reductionRatio * 0.18))
    );

    // Status U-Turn untuk KPI 4
    let uturnHeadline = 'Semua U-Turn Dibuka Normal';
    let uturnDetail = 'U-Turn 1 (Selatan) & U-Turn 2 (Utara) beroperasi normal';
    if (uturnClosedCount === 2) {
      uturnHeadline = '2 Titik U-Turn Ditutup Sementara';
      uturnDetail = 'U-Turn Selatan & Utara ditutup untuk kelancaran arus';
    } else if (uturnClosedCount === 1) {
      uturnHeadline = '1 Titik U-Turn Ditutup Sementara';
      uturnDetail = iv.uturnSelatan
        ? 'U-Turn Selatan ditutup; U-Turn Utara dibuka'
        : 'U-Turn Utara ditutup; U-Turn Selatan dibuka';
    }

    // Metrik detail untuk 4 titik konflik (5 pin peta)
    const flowPerMinute = Math.round(totalVolume / 60);
    const avgSpeedKmh = clamp(Math.round(48 - congestionIndex * 0.38), 9, 46);
    const mbkQueueMeters = clamp(Math.round((segments.sultanAgung * 1.4) * (iv.mbkGate ? 0.42 : 1)), 12, 160);
    const spbuQueueMeters = clamp(Math.round((segments.teukuUmar * 1.25) * (iv.spbuCone ? 0.35 : 1)), 10, 140);

    return {
      scenario: sc,
      interventions: { ...iv },
      activeCount,
      uturnClosedCount,
      congestionReduction,
      delayReduction: Number(delayReduction.toFixed(1)),
      totalVolume,
      congestionIndex,
      status: getTrafficStatus(congestionIndex),
      delayMinutes,
      uturnHeadline,
      uturnDetail,
      segments,
      friction,
      projectedCongestion,
      projectedVolumes,
      conflictMetrics: {
        flowPerMinute,
        avgSpeedKmh,
        mbkQueueMeters,
        spbuQueueMeters
      }
    };
  }

  // -----------------------------
  // 4. INISIALISASI PETA LEAFLET
  // -----------------------------
  function initMap() {
    map = L.map('mbk-map', {
      center: MBK_CENTER,
      zoom: MBK_ZOOM,
      zoomControl: true,
      scrollWheelZoom: true
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors | SiMBK-Mobility',
      maxZoom: 19
    }).addTo(map);

    // Jalur Atas Flyover (Referensi struktural)
    polylines.flyoverDeck = L.polyline(CORRIDOR_COORDS.flyoverDeck, {
      color: '#38bdf8',
      weight: 4,
      opacity: 0.72,
      dashArray: '8, 7'
    })
      .addTo(map)
      .bindPopup(
        `<div class="text-xs space-y-1">
          <div class="font-bold text-sky-300">Struktur Atas Flyover MBK</div>
          <div class="text-slate-300">Lajur bebas hambatan arah Jl. Z.A. Pagar Alam ↔ Jl. Teuku Umar (tanpa persimpangan sebidang).</div>
        </div>`
      );

    // Koridor Jalan Bawah Flyover
    polylines.pagarAlam = L.polyline(CORRIDOR_COORDS.pagarAlam, {
      color: '#EF4444',
      weight: 8,
      opacity: 0.9,
      lineCap: 'round'
    }).addTo(map);

    polylines.teukuUmar = L.polyline(CORRIDOR_COORDS.teukuUmar, {
      color: '#EF4444',
      weight: 8,
      opacity: 0.9,
      lineCap: 'round'
    }).addTo(map);

    polylines.sultanAgung = L.polyline(CORRIDOR_COORDS.sultanAgung, {
      color: '#F59E0B',
      weight: 8,
      opacity: 0.9,
      lineCap: 'round'
    }).addTo(map);

    // Helper membuat pin kustom
    function createConflictIcon(code, bgColor, pulse = false) {
      return L.divIcon({
        className: 'custom-pin-wrapper',
        html: `<div class="conflict-pin ${pulse ? 'conflict-pin-pulse' : ''}" style="background-color:${bgColor}; color:#ffffff;">${code}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -16]
      });
    }

    // 4 Titik Konflik Utama (termasuk U-Turn 1 & U-Turn 2)
    markers.pertemuan = L.marker([-5.3818, 105.2596], {
      icon: createConflictIcon('A', '#EF4444', true)
    }).addTo(map);

    markers.mbk = L.marker([-5.3823, 105.2603], {
      icon: createConflictIcon('B', '#F59E0B', false)
    }).addTo(map);

    markers.spbu = L.marker([-5.3845, 105.2592], {
      icon: createConflictIcon('C', '#EF4444', false)
    }).addTo(map);

    markers.uturnSelatan = L.marker([-5.3831, 105.2594], {
      icon: createConflictIcon('U1', '#38BDF8', false)
    }).addTo(map);

    markers.uturnUtara = L.marker([-5.3805, 105.2593], {
      icon: createConflictIcon('U2', '#38BDF8', false)
    }).addTo(map);

    document.getElementById('btn-reset-map').addEventListener('click', () => {
      map.setView(MBK_CENTER, MBK_ZOOM, { animate: true });
    });
  }

  function updateMap(sim) {
    if (!map) return;

    const stPagar = getTrafficStatus(sim.segments.pagarAlam);
    const stTeuku = getTrafficStatus(sim.segments.teukuUmar);
    const stSultan = getTrafficStatus(sim.segments.sultanAgung);

    polylines.pagarAlam.setStyle({ color: stPagar.color });
    polylines.pagarAlam.bindPopup(
      `<div class="text-xs space-y-1">
        <div class="font-bold text-white">Koridor Jl. Z.A. Pagar Alam (Sisi Utara)</div>
        <div>Status: <span class="font-semibold" style="color:${stPagar.color}">${stPagar.label}</span></div>
        <div>Indeks Segmen: <span class="font-mono-num font-bold">${sim.segments.pagarAlam}/100</span></div>
        <div class="text-slate-400">Arah Rajabasa / Unila menuju Bawah Flyover MBK</div>
      </div>`
    );

    polylines.teukuUmar.setStyle({ color: stTeuku.color });
    polylines.teukuUmar.bindPopup(
      `<div class="text-xs space-y-1">
        <div class="font-bold text-white">Koridor Jl. Teuku Umar (Sisi Selatan)</div>
        <div>Status: <span class="font-semibold" style="color:${stTeuku.color}">${stTeuku.label}</span></div>
        <div>Indeks Segmen: <span class="font-mono-num font-bold">${sim.segments.teukuUmar}/100</span></div>
        <div class="text-slate-400">Terdapat area SPBU Teuku Umar &amp; akses menuju Kedaton</div>
      </div>`
    );

    polylines.sultanAgung.setStyle({ color: stSultan.color });
    polylines.sultanAgung.bindPopup(
      `<div class="text-xs space-y-1">
        <div class="font-bold text-white">Koridor Jl. Sultan Agung (Sisi Timur)</div>
        <div>Status: <span class="font-semibold" style="color:${stSultan.color}">${stSultan.label}</span></div>
        <div>Indeks Segmen: <span class="font-mono-num font-bold">${sim.segments.sultanAgung}/100</span></div>
        <div class="text-slate-400">Menuju Way Halim, Jalur Dua PKOR &amp; Akses Samping MBK</div>
      </div>`
    );

    // Helper update icon & popup
    function setPinStyle(marker, code, bgColor, pulse) {
      marker.setIcon(
        L.divIcon({
          className: 'custom-pin-wrapper',
          html: `<div class="conflict-pin ${pulse ? 'conflict-pin-pulse' : ''}" style="background-color:${bgColor}; color:#ffffff;">${code}</div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          popupAnchor: [0, -16]
        })
      );
    }

    // a. Titik Pertemuan Arus Bawah Flyover MBK
    setPinStyle(markers.pertemuan, 'A', sim.status.color, sim.congestionIndex >= 75);
    markers.pertemuan.bindPopup(
      `<div class="text-xs space-y-1.5">
        <div class="font-bold text-white border-b border-slate-700 pb-1">Titik Pertemuan Arus Bawah Flyover MBK</div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Status Kepadatan:</span><span class="font-bold" style="color:${sim.status.color}">${sim.status.label} (${sim.congestionIndex}/100)</span></div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Volume Arus:</span><span class="font-mono-num font-semibold text-white">${sim.conflictMetrics.flowPerMinute} kend/menit</span></div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Kecepatan Rata-rata:</span><span class="font-mono-num text-sky-300">${sim.conflictMetrics.avgSpeedKmh} km/jam</span></div>
      </div>`
    );

    // b. Akses Keluar-Masuk Mall Boemi Kedaton
    const mbkStatus = sim.interventions.mbkGate ? getTrafficStatus(38) : stSultan;
    setPinStyle(markers.mbk, 'B', mbkStatus.color, false);
    markers.mbk.bindPopup(
      `<div class="text-xs space-y-1.5">
        <div class="font-bold text-white border-b border-slate-700 pb-1">Akses Keluar-Masuk Mall Boemi Kedaton</div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Panjang Antrean:</span><span class="font-mono-num font-bold text-white">±${sim.conflictMetrics.mbkQueueMeters} meter</span></div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Pengaturan Gerbang:</span><span class="font-semibold ${sim.interventions.mbkGate ? 'text-emerald-400' : 'text-amber-300'}">${sim.interventions.mbkGate ? 'Buka-Tutup Terjadwal Aktif' : 'Operasi Normal'}</span></div>
        <div class="text-slate-400 pt-0.5">Titik pertemuan arus masuk mal &amp; drop-off transportasi daring.</div>
      </div>`
    );

    // c. Area Antrean SPBU Teuku Umar
    const spbuStatus = sim.interventions.spbuCone ? getTrafficStatus(35) : stTeuku;
    setPinStyle(markers.spbu, 'C', spbuStatus.color, false);
    markers.spbu.bindPopup(
      `<div class="text-xs space-y-1.5">
        <div class="font-bold text-white border-b border-slate-700 pb-1">Area Antrean SPBU Teuku Umar</div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Estimasi Antrean:</span><span class="font-mono-num font-bold text-white">±${sim.conflictMetrics.spbuQueueMeters} meter</span></div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Okupansi Lajur 1:</span><span class="font-semibold ${sim.interventions.spbuCone ? 'text-emerald-400' : 'text-red-400'}">${sim.interventions.spbuCone ? 'Terkendali (Pembatas Cone)' : 'Meluber ke Lajur 1'}</span></div>
        <div class="text-slate-400 pt-0.5">${sim.interventions.spbuCone ? 'Kanalisasi cone menjaga lajur utama tetap mengalir.' : 'Antrean BBM menyempitkan badan Jl. Teuku Umar.'}</div>
      </div>`
    );

    // d1. Titik U-Turn 1 (Selatan)
    const u1Closed = sim.interventions.uturnSelatan;
    setPinStyle(markers.uturnSelatan, 'U1', u1Closed ? '#10B981' : '#F59E0B', false);
    markers.uturnSelatan.bindPopup(
      `<div class="text-xs space-y-1.5">
        <div class="font-bold text-white border-b border-slate-700 pb-1">Titik U-Turn 1 (Selatan) Bawah Flyover</div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Status Operasional:</span><span class="font-bold ${u1Closed ? 'text-emerald-400' : 'text-amber-300'}">${u1Closed ? 'DITUTUP SEMENTARA' : 'DIBUKA NORMAL'}</span></div>
        <div class="text-slate-400 pt-0.5">${u1Closed ? 'Manuver putar balik dialihkan; hambatan sisi selatan berkurang signifikan.' : 'Kendaraan putar balik memotong arus lurus Jl. Teuku Umar.'}</div>
      </div>`
    );

    // d2. Titik U-Turn 2 (Utara)
    const u2Closed = sim.interventions.uturnUtara;
    setPinStyle(markers.uturnUtara, 'U2', u2Closed ? '#10B981' : '#F59E0B', false);
    markers.uturnUtara.bindPopup(
      `<div class="text-xs space-y-1.5">
        <div class="font-bold text-white border-b border-slate-700 pb-1">Titik U-Turn 2 (Utara) Bawah Flyover</div>
        <div class="flex justify-between gap-4"><span class="text-slate-400">Status Operasional:</span><span class="font-bold ${u2Closed ? 'text-emerald-400' : 'text-amber-300'}">${u2Closed ? 'DITUTUP SEMENTARA' : 'DIBUKA NORMAL'}</span></div>
        <div class="text-slate-400 pt-0.5">${u2Closed ? 'Arus turun dari Jl. Z.A. Pagar Alam tidak terhambat manuver U-Turn.' : 'Potensi antrean ekor dari kendaraan yang memutar balik arah Rajabasa.'}</div>
      </div>`
    );
  }

  // -----------------------------
  // 5. INISIALISASI & UPDATE CHART.JS
  // -----------------------------
  function initCharts() {
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";

    const ctxTrend = document.getElementById('chart-volume-trend').getContext('2d');
    volumeTrendChart = new Chart(ctxTrend, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Volume Aktual (kend/jam)',
            data: [],
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.14)',
            borderWidth: 2.5,
            pointRadius: 4,
            pointBackgroundColor: '#38bdf8',
            tension: 0.32,
            fill: false
          },
          {
            label: 'Prediksi Volume 3 Jam ke Depan',
            data: [],
            borderColor: '#34d399',
            borderDash: [6, 5],
            borderWidth: 2.5,
            pointRadius: 4,
            pointBackgroundColor: '#34d399',
            tension: 0.32,
            fill: false
          },
          {
            label: 'Indeks Kepadatan (Aktual & Prediksi)',
            data: [],
            yAxisID: 'y1',
            borderColor: '#f59e0b',
            borderDash: [3, 3],
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: '#f59e0b',
            tension: 0.3,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              padding: 12,
              font: { size: 11 }
            }
          },
          tooltip: {
            backgroundColor: '#0f172a',
            borderColor: 'rgba(56, 189, 248, 0.35)',
            borderWidth: 1,
            padding: 10
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(148, 163, 184, 0.08)' },
            ticks: { font: { size: 11 } }
          },
          y: {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Kendaraan/jam', font: { size: 10 } },
            grid: { color: 'rgba(148, 163, 184, 0.08)' },
            suggestedMin: 1200,
            suggestedMax: 3800
          },
          y1: {
            type: 'linear',
            position: 'right',
            title: { display: true, text: 'Indeks (0-100)', font: { size: 10 } },
            grid: { drawOnChartArea: false },
            min: 0,
            max: 100
          }
        }
      }
    });

    const ctxFriction = document.getElementById('chart-side-friction').getContext('2d');
    sideFrictionChart = new Chart(ctxFriction, {
      type: 'bar',
      data: {
        labels: ['Pertemuan Arus', 'Manuver U-Turn', 'Keluar-Masuk MBK', 'Antrean SPBU'],
        datasets: [
          {
            label: 'Skor Dampak Hambatan Samping',
            data: [0, 0, 0, 0],
            backgroundColor: [
              'rgba(239, 68, 68, 0.78)',
              'rgba(245, 158, 11, 0.78)',
              'rgba(56, 189, 248, 0.78)',
              'rgba(16, 185, 129, 0.78)'
            ],
            borderColor: ['#ef4444', '#f59e0b', '#38bdf8', '#10b981'],
            borderWidth: 1.5,
            borderRadius: 6,
            barPercentage: 0.6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            borderColor: 'rgba(56, 189, 248, 0.35)',
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (ctx) => ` Beban Hambatan: ${ctx.parsed.y} poin`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 } }
          },
          y: {
            beginAtZero: true,
            suggestedMax: 45,
            title: { display: true, text: 'Indeks Kontribusi Hambatan', font: { size: 10 } },
            grid: { color: 'rgba(148, 163, 184, 0.08)' }
          }
        }
      }
    });
  }

  function updateCharts(sim) {
    if (!volumeTrendChart || !sideFrictionChart) return;

    const sc = sim.scenario;
    // Titik terakhir data aktual disambungkan ke titik pertama prediksi agar kurva menyambung mulus
    const actualVolSeries = [...sc.actualVolumes.slice(0, 2), sim.totalVolume, null, null, null];
    const predictedVolSeries = [null, null, sim.totalVolume, ...sim.projectedVolumes];
    const combinedCongestion = [...sc.actualCongestion.slice(0, 2), sim.congestionIndex, ...sim.projectedCongestion];

    volumeTrendChart.data.labels = sc.timeLabels;
    volumeTrendChart.data.datasets[0].data = actualVolSeries;
    volumeTrendChart.data.datasets[1].data = predictedVolSeries;
    volumeTrendChart.data.datasets[2].data = combinedCongestion;
    volumeTrendChart.update('none');

    // Update Bar Chart Hambatan Samping
    const frictionValues = [
      sim.friction.arus,
      sim.friction.uturn,
      sim.friction.mbk,
      sim.friction.spbu
    ];

    sideFrictionChart.data.datasets[0].data = frictionValues;
    sideFrictionChart.data.datasets[0].backgroundColor = frictionValues.map((val) => {
      if (val >= 28) return 'rgba(239, 68, 68, 0.8)';
      if (val >= 18) return 'rgba(245, 158, 11, 0.8)';
      return 'rgba(16, 185, 129, 0.8)';
    });
    sideFrictionChart.data.datasets[0].borderColor = frictionValues.map((val) => {
      if (val >= 28) return '#ef4444';
      if (val >= 18) return '#f59e0b';
      return '#10b981';
    });
    sideFrictionChart.update('none');
  }

  // -----------------------------
  // 6. RENDER UI DASHBOARD & MODE
  // -----------------------------
  function renderUI() {
    const sim = computeSimulation();

    // Update KPI 1: Volume
    document.getElementById('kpi-volume').textContent = formatNumberID(sim.totalVolume);
    const volDeltaEl = document.getElementById('kpi-volume-delta');
    volDeltaEl.textContent = sim.scenario.volumeDelta;
    volDeltaEl.className = sim.scenario.volumeDelta.startsWith('-')
      ? 'inline-flex items-center gap-1 font-semibold text-emerald-400'
      : 'inline-flex items-center gap-1 font-semibold text-amber-400';

    // Update KPI 2: Indeks Kepadatan
    document.getElementById('kpi-congestion').textContent = sim.congestionIndex;
    const badgeEl = document.getElementById('kpi-congestion-badge');
    badgeEl.textContent = sim.status.label;
    badgeEl.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${sim.status.badgeClass}`;

    const barEl = document.getElementById('kpi-congestion-bar');
    barEl.style.width = `${sim.congestionIndex}%`;
    barEl.className = `h-full rounded-full transition-all duration-500 ${sim.status.barClass}`;

    const iconBox = document.getElementById('kpi-congestion-icon-box');
    iconBox.className = `w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${sim.status.iconBoxClass}`;
    const gaugeIcon = iconBox.querySelector('svg, i');
    if (gaugeIcon) {
      gaugeIcon.setAttribute('class', `w-5 h-5 ${sim.status.iconColorClass}`);
    }

    // Update KPI 3: Waktu Tunda
    document.getElementById('kpi-delay').textContent = `+${formatDecimalID(sim.delayMinutes)} menit`;
    const delayImpactEl = document.getElementById('kpi-delay-impact');
    if (sim.delayReduction > 0) {
      delayImpactEl.textContent = `Hemat -${formatDecimalID(sim.delayReduction)} mnt`;
      delayImpactEl.classList.remove('hidden');
    } else {
      delayImpactEl.classList.add('hidden');
    }

    // Update KPI 4: Status Rekayasa U-Turn
    document.getElementById('kpi-uturn-status').textContent = sim.uturnHeadline;
    document.getElementById('kpi-uturn-detail').textContent = sim.uturnDetail;
    document.getElementById('kpi-rekayasa-count').textContent = `${sim.activeCount}/4 aktif`;

    // Update Engineering Impact Banner
    const deltaEl = document.getElementById('engineering-delta-text');
    if (sim.activeCount > 0) {
      deltaEl.textContent = `-${sim.congestionReduction} poin kepadatan • -${formatDecimalID(sim.delayReduction)} menit tunda`;
      deltaEl.className = 'font-semibold text-emerald-400 font-mono-num';
    } else {
      deltaEl.textContent = 'Baseline (0 intervensi aktif)';
      deltaEl.className = 'font-semibold text-slate-400 font-mono-num';
    }

    // Update Public Portal Panel
    renderPublicPanel(sim);

    // Update Map & Charts
    updateMap(sim);
    updateCharts(sim);
  }

  function renderPublicPanel(sim) {
    const pillEl = document.getElementById('public-status-pill');
    const textEl = document.getElementById('public-advisory-text');
    const listEl = document.getElementById('public-active-notices');

    pillEl.textContent = sim.status.label;
    pillEl.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${sim.status.badgeClass}`;

    if (sim.congestionIndex >= 75) {
      textEl.textContent = `Kawasan bawah Flyover MBK terpantau Macet dengan estimasi waktu tunda +${formatDecimalID(sim.delayMinutes)} menit. Pengendara tujuan lurus disarankan menggunakan jalur atas flyover.`;
    } else if (sim.congestionIndex >= 45) {
      textEl.textContent = `Arus bawah Flyover MBK terpantau Padat Merayap (tunda ±${formatDecimalID(sim.delayMinutes)} menit). Harap jaga jarak aman di sekitar akses masuk MBK dan SPBU Teuku Umar.`;
    } else {
      textEl.textContent = `Kondisi lalu lintas bawah Flyover MBK terpantau Lancar dengan waktu tunda minimal (+${formatDecimalID(sim.delayMinutes)} menit). Tetap patuhi rambu dan arahan petugas di lapangan.`;
    }

    const notices = [];
    if (sim.interventions.uturnSelatan) {
      notices.push('U-Turn Selatan Flyover ditutup sementara; ikuti rambu putar balik lanjutan.');
    }
    if (sim.interventions.uturnUtara) {
      notices.push('U-Turn Utara Flyover (arah Jl. Z.A. Pagar Alam) ditutup sementara.');
    }
    if (sim.interventions.spbuCone) {
      notices.push('Pemasangan pembatas cone aktif di lajur kiri depan SPBU Teuku Umar.');
    }
    if (sim.interventions.mbkGate) {
      notices.push('Pengaturan buka-tutup akses masuk Mall Boemi Kedaton diberlakukan petugas.');
    }
    if (notices.length === 0) {
      notices.push('Tidak ada penutupan U-Turn atau pembatasan akses khusus yang sedang berlangsung.');
    }

    listEl.innerHTML = notices
      .map(
        (msg) =>
          `<li class="flex items-start gap-2 p-2 rounded-lg bg-slate-900/60 border border-slate-800">
            <span class="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0"></span>
            <span>${msg}</span>
          </li>`
      )
      .join('');
  }

  function setMode(mode) {
    state.mode = mode;
    const isOperator = mode === 'operator';

    const btnOp = document.getElementById('btn-mode-operator');
    const btnPub = document.getElementById('btn-mode-public');
    const opPanel = document.getElementById('operator-simulation-panel');
    const pubPanel = document.getElementById('public-portal-panel');
    const pubBanner = document.getElementById('public-mode-banner');

    if (isOperator) {
      btnOp.className = 'mode-btn px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 bg-[#1B365D] text-white shadow border border-sky-400/30';
      btnPub.className = 'mode-btn px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 text-slate-300 hover:text-white';
      opPanel.classList.remove('hidden');
      pubPanel.classList.add('hidden');
      pubBanner.classList.add('hidden');
    } else {
      btnPub.className = 'mode-btn px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 bg-emerald-700 text-white shadow border border-emerald-400/30';
      btnOp.className = 'mode-btn px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 text-slate-300 hover:text-white';
      opPanel.classList.add('hidden');
      pubPanel.classList.remove('hidden');
      pubBanner.classList.remove('hidden');
    }

    showToast(
      isOperator ? 'Mode Operator Aktif' : 'Mode Portal Publik Aktif',
      isOperator
        ? 'Menampilkan panel kendali rekayasa Dishub & Satlantas.'
        : 'Menampilkan informasi lalu lintas & rekomendasi rute warga.',
      'info'
    );
  }

  // -----------------------------
  // 7. NOTIFIKASI TOAST & EXPORT CSV
  // -----------------------------
  function showToast(title, message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');

    const themeMap = {
      success: 'bg-slate-900/95 border-emerald-500/50 text-emerald-100',
      info: 'bg-slate-900/95 border-sky-500/50 text-sky-100',
      warning: 'bg-slate-900/95 border-amber-500/50 text-amber-100'
    };

    const dotColor =
      type === 'success' ? 'bg-emerald-400' : type === 'warning' ? 'bg-amber-400' : 'bg-sky-400';

    toast.className = `pointer-events-auto rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md transition-all duration-300 translate-y-0 opacity-100 ${themeMap[type] || themeMap.info}`;
    toast.innerHTML = `
      <div class="flex items-start gap-3">
        <span class="w-2.5 h-2.5 rounded-full ${dotColor} mt-1.5 shrink-0"></span>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-white">${title}</div>
          <div class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">${message}</div>
        </div>
      </div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      setTimeout(() => toast.remove(), 300);
    }, 4400);
  }

  function exportOpenDataCSV() {
    const sim = computeSimulation();
    const sc = sim.scenario;

    const activeMeasures = [];
    if (state.interventions.uturnSelatan) activeMeasures.push('Tutup U-Turn Selatan');
    if (state.interventions.uturnUtara) activeMeasures.push('Tutup U-Turn Utara');
    if (state.interventions.spbuCone) activeMeasures.push('Kanalisasi Cone SPBU');
    if (state.interventions.mbkGate) activeMeasures.push('Buka-Tutup Pintu MBK');
    const rekayasaText = activeMeasures.length > 0 ? activeMeasures.join(' | ') : 'Baseline (Normal)';

    const headers = [
      'Jam',
      'Jenis_Data',
      'Skenario',
      'Volume_Kendaraan_Per_Jam',
      'Indeks_Kepadatan',
      'Status_Lalu_Lintas',
      'Estimasi_Tunda_Menit',
      'Hambatan_Pertemuan_Arus',
      'Hambatan_UTurn',
      'Hambatan_MBK',
      'Hambatan_SPBU',
      'Rekayasa_Aktif'
    ];

    const allVolumes = [...sc.actualVolumes.slice(0, 2), sim.totalVolume, ...sim.projectedVolumes];
    const allCongestion = [...sc.actualCongestion.slice(0, 2), sim.congestionIndex, ...sim.projectedCongestion];

    const rows = sc.timeLabels.map((jam, idx) => {
      const jenis = idx <= 2 ? 'Aktual' : 'Prediksi_3_Jam';
      const vol = allVolumes[idx];
      const idxKepadatan = allCongestion[idx];
      const st = getTrafficStatus(idxKepadatan).label;
      const estDelay = clamp(Number((idxKepadatan * 0.1).toFixed(1)), 0.8, 12.0);

      return [
        jam,
        jenis,
        `"${sc.label}"`,
        vol,
        idxKepadatan,
        st,
        estDelay,
        sim.friction.arus,
        sim.friction.uturn,
        sim.friction.mbk,
        sim.friction.spbu,
        `"${rekayasaText}"`
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `SiMBK-Mobility_OpenData_${state.scenarioId}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(
      'Dataset Open Data Diunduh',
      `File CSV skenario "${sc.label}" (${rows.length} baris jam) berhasil diekspor sesuai standar Satu Data Indonesia.`,
      'success'
    );
  }

  // -----------------------------
  // 8. JAM REAL-TIME & EVENT LISTENERS
  // -----------------------------
  function updateClock() {
    const now = new Date();
    const formatted = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const clockEl = document.getElementById('live-clock');
    if (clockEl) {
      clockEl.textContent = `${formatted.replace(/\./g, ':')} WIB`;
    }
  }

  function bindEvents() {
    document.getElementById('scenario-select').addEventListener('change', (e) => {
      state.scenarioId = e.target.value;
      renderUI();
      showToast(
        'Skenario Waktu Diperbarui',
        `Simulasi menampilkan profil "${SCENARIOS[state.scenarioId].label}".`,
        'info'
      );
    });

    document.getElementById('btn-mode-operator').addEventListener('click', () => setMode('operator'));
    document.getElementById('btn-mode-public').addEventListener('click', () => setMode('public'));

    const toggleBindings = [
      ['toggle-uturn-selatan', 'uturnSelatan'],
      ['toggle-uturn-utara', 'uturnUtara'],
      ['toggle-spbu-cone', 'spbuCone'],
      ['toggle-mbk-gate', 'mbkGate']
    ];

    toggleBindings.forEach(([elId, stateKey]) => {
      document.getElementById(elId).addEventListener('change', (e) => {
        state.interventions[stateKey] = e.target.checked;
        renderUI();
      });
    });

    document.getElementById('btn-validate-dispatch').addEventListener('click', () => {
      const sim = computeSimulation();
      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).replace(/\./g, ':');

      const summaryNote =
        sim.activeCount > 0
          ? `${sim.activeCount} skenario rekayasa aktif (Indeks diproyeksikan ${sim.congestionIndex}/100 - ${sim.status.label})`
          : 'Pengaturan kondisi normal (0 intervensi penutupan)';

      const dispatchEl = document.getElementById('last-dispatch-note');
      const dispatchTextEl = document.getElementById('last-dispatch-text');
      dispatchTextEl.textContent = `Terkirim ke Posko Lapangan Dishub & Satlantas pukul ${nowTime} WIB • ${summaryNote}`;
      dispatchEl.classList.remove('hidden');

      showToast(
        'Rekomendasi Divalidasi & Diterbitkan',
        `Instruksi lapangan (${sim.activeCount} intervensi) telah dikirim ke personel Dishub & Satlantas Polresta Bandar Lampung pukul ${nowTime} WIB.`,
        'success'
      );
    });

    document.getElementById('btn-export-csv').addEventListener('click', exportOpenDataCSV);
  }

  // -----------------------------
  // 9. BOOTSTRAP APLIKASI
  // -----------------------------
  document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
    initMap();
    initCharts();
    bindEvents();
    updateClock();
    setInterval(updateClock, 1000);
    renderUI();
  });
})();
