// ===== CONSTANTES CIENTÍFICAS =====
const FFT_SIZE = 8192;
const MIN_FREQ = 20;
const MAX_FREQ = 20000;
const MIN_DB = -100;
const MAX_DB = 0;
const TEMPO_CALIBRACAO_MS = 2000;
const JANELA_DESLIZANTE = 30;
const STORAGE_HIST_KEY = 'robson_araujo_acustica_hist_v1';

const BANDAS = [
  { id: 'low',  nome: 'Grave / Zumbido',  faixa: '50–200 Hz',   min: 50,    max: 200,   classe: 'pill-low',  corZona: 'rgba(239, 68, 68, 0.13)' },
  { id: 'mid',  nome: 'Fadiga Auditiva',  faixa: '2–5 kHz',     min: 2000,  max: 5000,  classe: 'pill-mid',  corZona: 'rgba(245, 158, 11, 0.12)' },
  { id: 'high', nome: 'Agudo Extremo',    faixa: '15–20 kHz',   min: 15000, max: 20000, classe: 'pill-high', corZona: 'rgba(168, 85, 247, 0.14)' }
];

// ===== ELEMENTOS DO DOM =====
const canvas = document.getElementById('visualizador');
const ctx = canvas.getContext('2d');
const cursorReadout = document.getElementById('cursorReadout');

const btnIniciar = document.getElementById('btnIniciar');
const btnParar = document.getElementById('btnParar');
const tempoSlider = document.getElementById('tempoSlider');
const tempoValor = document.getElementById('tempoValor');
const sensSlider = document.getElementById('sensSlider');
const sensValor = document.getElementById('sensValor');

const statusBox = document.getElementById('statusBox');
const statusOrb = document.getElementById('statusOrb');
const statusTitle = document.getElementById('statusTitle');
const mensagemFinal = document.getElementById('mensagemFinal');
const progresso = document.getElementById('progresso');
const progressoBar = document.getElementById('progressoBar');

const teleSampleRate = document.getElementById('teleSampleRate');
const teleRes = document.getElementById('teleRes');
const teleRms = document.getElementById('teleRms');
const telePico = document.getElementById('telePico');
const teleCentroid = document.getElementById('teleCentroid');
const teleFrames = document.getElementById('teleFrames');

const dbLowEl = document.getElementById('dbLow');
const dbMidEl = document.getElementById('dbMid');
const dbHighEl = document.getElementById('dbHigh');
const barLowEl = document.getElementById('barLow');
const barMidEl = document.getElementById('barMid');
const barHighEl = document.getElementById('barHigh');

const statP95 = document.getElementById('statP95');
const statPico = document.getElementById('statPico');
const statProm = document.getElementById('statProm');
const statAlertas = document.getElementById('statAlertas');

const relatorioContainer = document.getElementById('relatorioContainer');
const historicoContainer = document.getElementById('historicoContainer');
const btnExportCsv = document.getElementById('btnExportCsv');
const btnExportJson = document.getElementById('btnExportJson');
const btnLimparHistorico = document.getElementById('btnLimparHistorico');
const tituloVisualizador = document.getElementById('tituloVisualizador');

const fileBox = document.getElementById('fileBox');
const audioFileInput = document.getElementById('audioFileInput');
const fileMeta = document.getElementById('fileMeta');
const chkMonitorarAudio = document.getElementById('chkMonitorarAudio');
const badgeFonte = document.getElementById('badgeFonte');
const modoDesc = document.getElementById('modoDesc');

// ===== ESTADO DA APLICAÇÃO =====
let fonteAtual = 'mic';      // 'mic' | 'tab' | 'file'
let modoDeteccao = 'tonal';  // 'tonal' | 'banda'
let arquivoSelecionado = null;

let audioContext = null;
let analyser = null;
let stream = null;
let bufferSource = null;
let gainNode = null;
let animFrameId = null;

let freqData = null;
let timeData = null;
let ruidoBaseDb = null;
let peakHoldDb = null;
let binAlertas = null;
let binPicoDb = null;
let binSomaDb = null;
let binMaxProm = null;

let sampleRate = 48000;
let binHz = sampleRate / FFT_SIZE;
let analisando = false;
let calibrando = false;
let sessaoAtiva = 0;

let inicioCalibracao = 0;
let inicioAnalise = 0;
let duracaoAlvoMs = 10000;
let totalFrames = 0;
let alertasDetectados = 0;
let janelaAlertas = [];
let historicoMaxBandDb = [];
let maxProminenciaSessao = 0;

let ultimoRelatorio = null;
let ultimoEspectroRender = null;
let mousePos = null;
let historicoMedicoes = carregarHistorico();

// ===== AJUDA FLUTUANTE =====
const painelAjuda = document.getElementById('painelAjuda');
const btnAjudaFlutuante = document.getElementById('btnAjudaFlutuante');

btnAjudaFlutuante.addEventListener('click', (e) => {
  e.stopPropagation();
  painelAjuda.classList.toggle('visivel');
  btnAjudaFlutuante.classList.toggle('ativo');
  btnAjudaFlutuante.textContent = painelAjuda.classList.contains('visivel') ? '×' : '?';
});

document.addEventListener('click', (e) => {
  if (!painelAjuda.contains(e.target) && e.target !== btnAjudaFlutuante) {
    painelAjuda.classList.remove('visivel');
    btnAjudaFlutuante.classList.remove('ativo');
    btnAjudaFlutuante.textContent = '?';
  }
});

// ===== CONTROLES DE UI =====
tempoSlider.addEventListener('input', () => { tempoValor.textContent = tempoSlider.value; });
sensSlider.addEventListener('input', () => { sensValor.textContent = sensSlider.value; });

document.querySelectorAll('.source-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    if (analisando || calibrando) return;
    document.querySelectorAll('.source-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    fonteAtual = tab.dataset.source;
    fileBox.classList.toggle('visivel', fonteAtual === 'file');
    badgeFonte.textContent = fonteAtual === 'mic' ? 'MICROFONE' : (fonteAtual === 'tab' ? 'ÁUDIO DA ABA' : 'ARQUIVO LOCAL');
  });
});

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (analisando || calibrando) return;
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    modoDeteccao = btn.dataset.mode;
    modoDesc.textContent = modoDeteccao === 'tonal' ? 'Picos Tonais (Música)' : 'Energia por Banda';
  });
});

audioFileInput.addEventListener('change', (e) => {
  const f = e.target.files[0];
  arquivoSelecionado = f || null;
  if (f) {
    fileMeta.textContent = `${f.name} (${(f.size / (1024 * 1024)).toFixed(2)} MB)`;
  } else {
    fileMeta.textContent = 'Selecione um arquivo MP3, WAV, OGG ou M4A';
  }
});

chkMonitorarAudio.addEventListener('change', () => {
  if (gainNode && audioContext) {
    gainNode.gain.setValueAtTime(chkMonitorarAudio.checked ? 1 : 0, audioContext.currentTime);
  }
});

btnIniciar.addEventListener('click', iniciar);
btnParar.addEventListener('click', parar);
btnExportCsv.addEventListener('click', exportarCSV);
btnExportJson.addEventListener('click', exportarJSON);
btnLimparHistorico.addEventListener('click', () => {
  historicoMedicoes = [];
  salvarHistorico();
  renderizarHistorico();
});

// ===== CANVAS HIDPI E ESCALA LOGARÍTMICA =====
const PAD = { left: 48, right: 18, top: 22, bottom: 30 };

function getCanvasMetrics() {
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 640;
  const cssH = Math.max(260, Math.min(390, Math.round(cssW * 0.44)));
  return { dpr, cssW, cssH, plotW: cssW - PAD.left - PAD.right, plotH: cssH - PAD.top - PAD.bottom };
}

function resizeCanvas() {
  const { dpr, cssW, cssH } = getCanvasMetrics();
  canvas.style.height = cssH + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  desenharCanvasAtual();
}

function freqToX(freq, plotW) {
  const clamped = Math.max(MIN_FREQ, Math.min(MAX_FREQ, freq));
  return PAD.left + (Math.log10(clamped / MIN_FREQ) / Math.log10(MAX_FREQ / MIN_FREQ)) * plotW;
}

function xToFreq(x, plotW) {
  const ratio = Math.max(0, Math.min(1, (x - PAD.left) / plotW));
  return MIN_FREQ * Math.pow(MAX_FREQ / MIN_FREQ, ratio);
}

function dbToY(db, plotH) {
  const clamped = Math.max(MIN_DB, Math.min(MAX_DB, db));
  return PAD.top + ((MAX_DB - clamped) / (MAX_DB - MIN_DB)) * plotH;
}

function yToDb(y, plotH) {
  const ratio = Math.max(0, Math.min(1, (y - PAD.top) / plotH));
  return MAX_DB - ratio * (MAX_DB - MIN_DB);
}

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mousePos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  const { plotW, plotH } = getCanvasMetrics();
  if (mousePos.x >= PAD.left && mousePos.x <= PAD.left + plotW && mousePos.y >= PAD.top && mousePos.y <= PAD.top + plotH) {
    const f = xToFreq(mousePos.x, plotW);
    const db = yToDb(mousePos.y, plotH);
    const fStr = f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(1)} Hz`;
    cursorReadout.textContent = `Cursor: ${fStr}  |  ${db.toFixed(1)} dBFS`;
  } else {
    cursorReadout.textContent = 'Passe o mouse no gráfico para inspecionar';
  }
  if (!analisando) desenharCanvasAtual();
});

canvas.addEventListener('mouseleave', () => {
  mousePos = null;
  cursorReadout.textContent = 'Passe o mouse no gráfico para inspecionar';
  if (!analisando) desenharCanvasAtual();
});

window.addEventListener('resize', resizeCanvas);

function desenharCanvasAtual() {
  if (ultimoEspectroRender) {
    desenharEspectroLog(
      ultimoEspectroRender.atual,
      ultimoEspectroRender.pico,
      ultimoEspectroRender.ruido,
      ultimoEspectroRender.ruins
    );
  } else {
    desenharEspectroLog(null, null, null, null);
  }
}

function desenharEspectroLog(atualDb, picoDb, baseDb, picosRuins) {
  const { cssW, cssH, plotW, plotH } = getCanvasMetrics();

  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = '#04070e';
  ctx.fillRect(0, 0, cssW, cssH);

  // Zonas das bandas monitoradas
  BANDAS.forEach((b) => {
    const x1 = freqToX(b.min, plotW);
    const x2 = freqToX(b.max, plotW);
    ctx.fillStyle = b.corZona;
    ctx.fillRect(x1, PAD.top, x2 - x1, plotH);
  });

  // Grade horizontal (dBFS)
  ctx.lineWidth = 1;
  ctx.font = '10px "JetBrains Mono", monospace';
  for (let db = 0; db >= -100; db -= 20) {
    const y = dbToY(db, plotH);
    ctx.strokeStyle = db === 0 ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.12)';
    ctx.beginPath();
    ctx.moveTo(PAD.left, y);
    ctx.lineTo(PAD.left + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText(`${db}`, PAD.left - 6, y + 3);
  }

  // Grade vertical (Frequências logarítmicas)
  const ticksHz = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  ticksHz.forEach((f) => {
    const x = freqToX(f, plotW);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x, PAD.top);
    ctx.lineTo(x, PAD.top + plotH);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
    ctx.fillText(label, x, PAD.top + plotH + 16);
  });

  // Eixo Y título
  ctx.save();
  ctx.fillStyle = '#64748b';
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('dBFS', 4, PAD.top - 7);
  ctx.textAlign = 'right';
  ctx.fillText('Hz (escala log)', PAD.left + plotW, PAD.top - 7);
  ctx.restore();

  // Função auxiliar para traçar curva sobre bins em escala log
  function tracarCurva(arr, strokeStyle, lineWidth, fillGrad, dash) {
    if (!arr || arr.length === 0) return;
    ctx.save();
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    const maxFreqVisivel = Math.min(MAX_FREQ, sampleRate / 2);
    const binInicio = Math.max(1, Math.floor(MIN_FREQ / binHz));
    const binFim = Math.min(arr.length - 1, Math.floor(maxFreqVisivel / binHz));

    // Agrupa por pixel X para manter performance e nitidez em altas frequências
    let lastPx = -1;
    let maxDbInPx = MIN_DB;

    for (let i = binInicio; i <= binFim; i++) {
      const f = i * binHz;
      const px = Math.round(freqToX(f, plotW));
      const val = Number.isFinite(arr[i]) ? arr[i] : MIN_DB;

      if (px === lastPx) {
        if (val > maxDbInPx) maxDbInPx = val;
      } else {
        if (lastPx !== -1) {
          const y = dbToY(maxDbInPx, plotH);
          if (!started) { ctx.moveTo(lastPx, y); started = true; }
          else ctx.lineTo(lastPx, y);
        }
        lastPx = px;
        maxDbInPx = val;
      }
    }
    if (lastPx !== -1) {
      const y = dbToY(maxDbInPx, plotH);
      if (!started) ctx.moveTo(lastPx, y);
      else ctx.lineTo(lastPx, y);
    }

    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    if (fillGrad && started) {
      ctx.lineTo(lastPx, PAD.top + plotH);
      ctx.lineTo(freqToX(binInicio * binHz, plotW), PAD.top + plotH);
      ctx.closePath();
      ctx.fillStyle = fillGrad;
      ctx.fill();
    }
    ctx.restore();
  }

  // Piso de ruído
  if (baseDb) {
    tracarCurva(baseDb, 'rgba(148, 163, 184, 0.55)', 1.2, null, [4, 4]);
  }

  // Envoltória de pico
  if (picoDb) {
    tracarCurva(picoDb, 'rgba(245, 158, 11, 0.75)', 1.4, null, null);
  }

  // Espectro atual / médio
  if (atualDb) {
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + plotH);
    grad.addColorStop(0, 'rgba(0, 245, 255, 0.35)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
    tracarCurva(atualDb, '#00f5ff', 1.8, grad, null);
  }

  // Marcações de frequências ruins detectadas
  if (picosRuins && picosRuins.length > 0) {
    picosRuins.slice(0, 8).forEach((p, idx) => {
      const x = freqToX(p.freqHz, plotW);
      const y = dbToY(p.picoDb, plotH);
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const label = p.freqHz >= 1000 ? `${(p.freqHz / 1000).toFixed(2)}k` : `${Math.round(p.freqHz)}Hz`;
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = x > PAD.left + plotW - 60 ? 'right' : 'left';
      const offsetY = (idx % 2 === 0) ? -9 : -20;
      ctx.fillText(label, x + (x > PAD.left + plotW - 60 ? -6 : 6), Math.max(PAD.top + 12, y + offsetY));
    });
  }

  // Mira do mouse (crosshair)
  if (mousePos && mousePos.x >= PAD.left && mousePos.x <= PAD.left + plotW && mousePos.y >= PAD.top && mousePos.y <= PAD.top + plotH) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mousePos.x, PAD.top);
    ctx.lineTo(mousePos.x, PAD.top + plotH);
    ctx.moveTo(PAD.left, mousePos.y);
    ctx.lineTo(PAD.left + plotW, mousePos.y);
    ctx.stroke();
    ctx.restore();
  }
}

// ===== GESTÃO DE ÁUDIO E CAPTURA =====
function definirStatus(classe, orb, titulo, msg) {
  statusBox.className = 'status-box ' + classe;
  statusOrb.textContent = orb;
  statusTitle.textContent = titulo;
  mensagemFinal.textContent = msg;
}

function bloquearControles(ativo) {
  btnIniciar.disabled = ativo;
  btnParar.disabled = !ativo;
  tempoSlider.disabled = ativo;
  sensSlider.disabled = ativo;
  document.querySelectorAll('.source-tab, .mode-btn').forEach(el => { el.disabled = ativo; });
  audioFileInput.disabled = ativo;
}

function liberarAudio() {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (bufferSource) {
    try { bufferSource.stop(); } catch (_) {}
    bufferSource.disconnect();
    bufferSource = null;
  }
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  if (audioContext) {
    if (audioContext.state !== 'closed') {
      audioContext.close().catch(() => {});
    }
    audioContext = null;
  }
  analyser = null;
  gainNode = null;
}

async function iniciar() {
  const minhaSessao = ++sessaoAtiva;

  if (fonteAtual === 'file' && !arquivoSelecionado) {
    definirStatus('erro', '!', 'ARQUIVO NECESSÁRIO', 'Selecione um arquivo de áudio (MP3, WAV, OGG) antes de iniciar.');
    return;
  }

  bloquearControles(true);
  progresso.style.display = 'block';
  progressoBar.style.width = '0%';
  btnExportCsv.disabled = true;
  btnExportJson.disabled = true;
  ultimoEspectroRender = null;
  tituloVisualizador.textContent = '02. Espectro Logarítmico em Tempo Real (20 Hz – 20 kHz • dBFS)';

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioCtx();
    if (audioContext.state === 'suspended') await audioContext.resume();

    analyser = audioContext.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.minDecibels = MIN_DB;
    analyser.maxDecibels = MAX_DB;
    analyser.smoothingTimeConstant = 0.72;

    sampleRate = audioContext.sampleRate;
    binHz = sampleRate / FFT_SIZE;
    const binCount = analyser.frequencyBinCount;

    teleSampleRate.textContent = `${sampleRate} Hz`;
    teleRes.textContent = `${binHz.toFixed(2)} Hz/bin`;

    freqData = new Float32Array(binCount);
    timeData = new Float32Array(FFT_SIZE);
    ruidoBaseDb = new Float32Array(binCount).fill(-90);
    duracaoAlvoMs = parseInt(tempoSlider.value, 10) * 1000;

    if (fonteAtual === 'mic') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Navegador não suporta acesso ao microfone (use HTTPS ou localhost).');
      }
      definirStatus('calibrando', '◎', 'SOLICITANDO MICROFONE', 'Autorize o uso do microfone no navegador...');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (minhaSessao !== sessaoAtiva) { liberarAudio(); return; }

      const src = audioContext.createMediaStreamSource(stream);
      src.connect(analyser);

      // Calibração de 2 segundos do piso de ruído ambiente
      calibrando = true;
      inicioCalibracao = Date.now();
      definirStatus('calibrando', '⚙', 'CALIBRANDO RUÍDO...', 'Mantenha o ambiente em silêncio por 2 segundos para mapear o piso de ruído.');
      const ok = await calibrarRuidoAmbiente(minhaSessao);
      if (!ok || minhaSessao !== sessaoAtiva) return;

    } else if (fonteAtual === 'tab') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('Captura de áudio da aba não é suportada neste navegador.');
      }
      definirStatus('calibrando', '◎', 'SELECIONE A ABA/TELA', 'Escolha a guia com música e marque "Compartilhar áudio".');
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (minhaSessao !== sessaoAtiva) { liberarAudio(); return; }

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new Error('Nenhuma trilha de áudio foi compartilhada. Marque a opção "Compartilhar áudio da guia".');
      }
      const audioOnlyStream = new MediaStream(audioTracks);
      const src = audioContext.createMediaStreamSource(audioOnlyStream);
      src.connect(analyser);

    } else if (fonteAtual === 'file') {
      definirStatus('calibrando', '⚙', 'DECODIFICANDO ÁUDIO...', `Carregando ${arquivoSelecionado.name}...`);
      const arrayBuf = await arquivoSelecionado.arrayBuffer();
      if (minhaSessao !== sessaoAtiva) { liberarAudio(); return; }

      const audioBuffer = await audioContext.decodeAudioData(arrayBuf);
      if (minhaSessao !== sessaoAtiva) { liberarAudio(); return; }

      bufferSource = audioContext.createBufferSource();
      bufferSource.buffer = audioBuffer;
      gainNode = audioContext.createGain();
      gainNode.gain.value = chkMonitorarAudio.checked ? 1 : 0;

      bufferSource.connect(analyser);
      analyser.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Ajusta duração caso o arquivo seja menor que o slider
      duracaoAlvoMs = Math.min(duracaoAlvoMs, Math.ceil(audioBuffer.duration * 1000));
      bufferSource.onended = () => {
        if (analisando && minhaSessao === sessaoAtiva) {
          finalizarAnalise();
        }
      };
      bufferSource.start(0);
    }

    // Inicializa acumuladores da sessão
    peakHoldDb = new Float32Array(binCount).fill(MIN_DB);
    binAlertas = new Uint32Array(binCount);
    binPicoDb = new Float32Array(binCount).fill(MIN_DB);
    binSomaDb = new Float32Array(binCount).fill(0);
    binMaxProm = new Float32Array(binCount).fill(0);
    totalFrames = 0;
    alertasDetectados = 0;
    janelaAlertas = [];
    historicoMaxBandDb = [];
    maxProminenciaSessao = 0;

    calibrando = false;
    analisando = true;
    inicioAnalise = Date.now();
    definirStatus('analisando', '◉', 'ANALISANDO ESPECTRO...', `Capturando ${Math.round(duracaoAlvoMs / 1000)}s • Modo: ${modoDeteccao === 'tonal' ? 'Proeminência Tonal' : 'Energia por Banda'}`);
    loopAnalise();

  } catch (err) {
    console.error(err);
    liberarAudio();
    calibrando = false;
    analisando = false;
    bloquearControles(false);
    progresso.style.display = 'none';
    definirStatus('erro', '!', 'ERRO NA CAPTURA', err.message || 'Falha ao iniciar captura de áudio.');
  }
}

function calibrarRuidoAmbiente(minhaSessao) {
  return new Promise((resolve) => {
    const binCount = analyser.frequencyBinCount;
    const soma = new Float32Array(binCount);
    let frames = 0;

    function medir() {
      if (!calibrando || minhaSessao !== sessaoAtiva || !analyser) {
        resolve(false);
        return;
      }
      analyser.getFloatFrequencyData(freqData);
      for (let i = 0; i < binCount; i++) {
        const val = Number.isFinite(freqData[i]) ? Math.max(MIN_DB, freqData[i]) : MIN_DB;
        soma[i] += val;
      }
      frames++;

      const elapsed = Date.now() - inicioCalibracao;
      const pct = Math.min(100, (elapsed / TEMPO_CALIBRACAO_MS) * 100);
      progressoBar.style.width = pct + '%';
      statusTitle.textContent = `CALIBRANDO ${Math.floor(pct)}%`;

      if (elapsed >= TEMPO_CALIBRACAO_MS) {
        for (let i = 0; i < binCount; i++) {
          ruidoBaseDb[i] = frames > 0 ? soma[i] / frames : -90;
        }
        calibrando = false;
        resolve(true);
        return;
      }
      animFrameId = requestAnimationFrame(medir);
    }
    medir();
  });
}

function parar() {
  sessaoAtiva++;
  analisando = false;
  calibrando = false;
  liberarAudio();
  bloquearControles(false);
  progresso.style.display = 'none';
  definirStatus('', '■', 'INTERROMPIDO', 'Captura interrompida pelo usuário.');
}

// ===== MOTOR DE ANÁLISE DSP EM TEMPO REAL =====
function calcularProeminencia(arrDb, idx, binMin, binMax) {
  let soma = 0;
  let count = 0;
  const start = Math.max(binMin, idx - 10);
  const end = Math.min(binMax, idx + 10);
  for (let j = start; j <= end; j++) {
    if (Math.abs(j - idx) <= 2) continue; // ignora lóbulo principal do pico
    const v = Number.isFinite(arrDb[j]) ? Math.max(MIN_DB, arrDb[j]) : MIN_DB;
    soma += v;
    count++;
  }
  const vizinhanca = count > 0 ? soma / count : MIN_DB;
  return arrDb[idx] - vizinhanca;
}

function dbParaPercentual(db) {
  return Math.max(0, Math.min(100, ((db - MIN_DB) / (MAX_DB - MIN_DB)) * 100));
}

function loopAnalise() {
  if (!analisando || !analyser) return;

  analyser.getFloatFrequencyData(freqData);
  analyser.getFloatTimeDomainData(timeData);
  totalFrames++;

  // RMS Global em dBFS
  let somaQuad = 0;
  for (let i = 0; i < timeData.length; i++) somaQuad += timeData[i] * timeData[i];
  const rms = Math.sqrt(somaQuad / timeData.length);
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : MIN_DB;

  const binCount = freqData.length;
  const sensDb = parseInt(sensSlider.value, 10);
  const promMinima = Math.max(6, Math.round(sensDb * 0.65));

  // Centroide espectral e pico global (20Hz - 20kHz)
  let somaMagFreq = 0;
  let somaMag = 0;
  let globalMaxDb = MIN_DB;
  let globalMaxHz = 0;

  const bin20 = Math.max(1, Math.floor(MIN_FREQ / binHz));
  const bin20k = Math.min(binCount - 1, Math.floor(Math.min(MAX_FREQ, sampleRate / 2) / binHz));

  for (let i = bin20; i <= bin20k; i++) {
    const db = Number.isFinite(freqData[i]) ? Math.max(MIN_DB, freqData[i]) : MIN_DB;
    if (db > peakHoldDb[i]) peakHoldDb[i] = db;
    binSomaDb[i] += db;
    if (db > binPicoDb[i]) binPicoDb[i] = db;

    const mag = Math.pow(10, db / 20);
    somaMag += mag;
    somaMagFreq += mag * (i * binHz);

    if (db > globalMaxDb) {
      globalMaxDb = db;
      globalMaxHz = i * binHz;
    }
  }
  const centroidHz = somaMag > 0 ? somaMagFreq / somaMag : 0;

  // Avaliação das 3 bandas monitoradas
  const picosBanda = { low: MIN_DB, mid: MIN_DB, high: MIN_DB };
  let frameEmAlerta = false;
  let maxBandFrameDb = MIN_DB;

  BANDAS.forEach((b) => {
    const bMin = Math.max(1, Math.floor(b.min / binHz));
    const bMax = Math.min(binCount - 1, Math.ceil(b.max / binHz));
    if (bMin >= binCount) return;

    for (let i = bMin; i <= bMax; i++) {
      const db = Number.isFinite(freqData[i]) ? Math.max(MIN_DB, freqData[i]) : MIN_DB;
      if (db > picosBanda[b.id]) picosBanda[b.id] = db;

      const acimaPiso = db - ruidoBaseDb[i];
      const prom = calcularProeminencia(freqData, i, Math.max(1, bMin - 8), Math.min(binCount - 1, bMax + 8));
      if (prom > binMaxProm[i]) binMaxProm[i] = prom;
      if (prom > maxProminenciaSessao && db > -65) maxProminenciaSessao = prom;

      const violou = (modoDeteccao === 'tonal')
        ? (db > -62 && acimaPiso >= sensDb && prom >= promMinima)
        : (db > -58 && acimaPiso >= sensDb);

      if (violou) {
        binAlertas[i]++;
        frameEmAlerta = true;
      }
    }

    if (picosBanda[b.id] > maxBandFrameDb) maxBandFrameDb = picosBanda[b.id];
  });

  historicoMaxBandDb.push(maxBandFrameDb);
  if (frameEmAlerta) alertasDetectados++;

  // Janela deslizante para alerta ao vivo
  janelaAlertas.push(frameEmAlerta ? 1 : 0);
  if (janelaAlertas.length > JANELA_DESLIZANTE) janelaAlertas.shift();
  const recentes = janelaAlertas.reduce((a, b) => a + b, 0);

  if (recentes >= 6) {
    definirStatus('ruim', '⚠', 'ANOMALIA DETECTADA', 'Frequência fora do padrão detectada em tempo real.');
  } else if (recentes <= 2) {
    definirStatus('analisando', '◉', 'ANALISANDO ESPECTRO...', `Modo: ${modoDeteccao === 'tonal' ? 'Proeminência Tonal' : 'Energia por Banda'} • Limiar: +${sensDb} dB`);
  }

  // Atualiza telemetria e medidores
  teleRms.textContent = `${rmsDb.toFixed(1)} dBFS`;
  telePico.textContent = globalMaxHz >= 1000 ? `${(globalMaxHz / 1000).toFixed(2)} kHz` : `${globalMaxHz.toFixed(1)} Hz`;
  teleCentroid.textContent = centroidHz >= 1000 ? `${(centroidHz / 1000).toFixed(2)} kHz` : `${Math.round(centroidHz)} Hz`;
  teleFrames.textContent = totalFrames;

  dbLowEl.textContent = `${picosBanda.low.toFixed(1)} dBFS`;
  dbMidEl.textContent = `${picosBanda.mid.toFixed(1)} dBFS`;
  dbHighEl.textContent = (sampleRate / 2 >= 15500) ? `${picosBanda.high.toFixed(1)} dBFS` : 'N/D (<31kHz)';

  barLowEl.style.width = `${dbParaPercentual(picosBanda.low)}%`;
  barMidEl.style.width = `${dbParaPercentual(picosBanda.mid)}%`;
  barHighEl.style.width = (sampleRate / 2 >= 15500) ? `${dbParaPercentual(picosBanda.high)}%` : '0%';

  // Progresso
  const elapsed = Date.now() - inicioAnalise;
  const pct = Math.min(100, (elapsed / duracaoAlvoMs) * 100);
  progressoBar.style.width = pct + '%';

  // Renderiza gráfico
  ultimoEspectroRender = { atual: freqData, pico: peakHoldDb, ruido: fonteAtual === 'mic' ? ruidoBaseDb : null, ruins: null };
  desenharCanvasAtual();

  if (elapsed >= duracaoAlvoMs) {
    finalizarAnalise();
    return;
  }

  animFrameId = requestAnimationFrame(loopAnalise);
}

// ===== PÓS-PROCESSAMENTO E RELATÓRIO =====
function calcularPercentil(arr, p) {
  if (!arr.length) return MIN_DB;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.floor(sorted.length * p);
  return sorted[Math.min(idx, sorted.length - 1)];
}

function extrairPicosRuins() {
  const resultados = [];
  const binCount = binAlertas.length;
  const minFrames = Math.max(3, Math.floor(totalFrames * 0.05));

  BANDAS.forEach((b) => {
    const bMin = Math.max(1, Math.floor(b.min / binHz));
    const bMax = Math.min(binCount - 1, Math.ceil(b.max / binHz));
    let i = bMin;

    while (i <= bMax) {
      if (binAlertas[i] >= minFrames) {
        const inicio = i;
        let peakBin = i;
        let melhorScore = binPicoDb[i];

        while (i <= bMax && binAlertas[i] >= minFrames) {
          if (binPicoDb[i] > melhorScore) {
            melhorScore = binPicoDb[i];
            peakBin = i;
          }
          i++;
        }
        const fim = i - 1;
        const persistencia = (binAlertas[peakBin] / Math.max(1, totalFrames)) * 100;
        const mediaDb = binSomaDb[peakBin] / Math.max(1, totalFrames);

        resultados.push({
          freqHz: Number((peakBin * binHz).toFixed(1)),
          bandaSpan: `${(inicio * binHz).toFixed(0)}–${(fim * binHz).toFixed(0)} Hz`,
          bandaNome: b.nome,
          bandaFaixa: b.faixa,
          bandaClasse: b.classe,
          picoDb: Number(binPicoDb[peakBin].toFixed(1)),
          mediaDb: Number(mediaDb.toFixed(1)),
          prominenciaDb: Number(binMaxProm[peakBin].toFixed(1)),
          persistenciaPct: Number(persistencia.toFixed(1))
        });
      } else {
        i++;
      }
    }
  });

  return resultados.sort((a, b) => (b.persistenciaPct - a.persistenciaPct) || (b.picoDb - a.picoDb));
}

function finalizarAnalise() {
  analisando = false;
  liberarAudio();
  bloquearControles(false);
  progressoBar.style.width = '100%';

  const ruins = extrairPicosRuins();
  const p95Db = calcularPercentil(historicoMaxBandDb, 0.95);
  let picoAbsDb = MIN_DB;
  for (let i = 0; i < historicoMaxBandDb.length; i++) {
    if (historicoMaxBandDb[i] > picoAbsDb) picoAbsDb = historicoMaxBandDb[i];
  }

  statP95.textContent = `${p95Db.toFixed(1)} dBFS`;
  statPico.textContent = `${picoAbsDb.toFixed(1)} dBFS`;
  statProm.textContent = `+${maxProminenciaSessao.toFixed(1)} dB`;
  statAlertas.textContent = `${alertasDetectados} / ${totalFrames}`;

  const temProblema = ruins.length > 0;
  if (temProblema) {
    definirStatus(
      'ruim',
      '⚠',
      'FREQUÊNCIAS RUINS DETECTADAS',
      `${ruins.length} anomalia(s) espectral(is) persistente(s) identificada(s). Veja a tabela detalhada ao lado.`
    );
  } else {
    definirStatus(
      'ok',
      '✓',
      'ESPECTRO LIMPO',
      `Análise concluída (${totalFrames} quadros). Nenhuma frequência problemática persistente foi detectada.`
    );
  }

  // Espectro médio + pico congelado no gráfico com marcações
  const mediaDbArr = new Float32Array(binSomaDb.length);
  for (let i = 0; i < binSomaDb.length; i++) {
    mediaDbArr[i] = totalFrames > 0 ? binSomaDb[i] / totalFrames : MIN_DB;
  }

  tituloVisualizador.textContent = '02. Espectro Consolidado da Captura (Média + Pico + Anomalias)';
  ultimoEspectroRender = {
    atual: mediaDbArr,
    pico: new Float32Array(peakHoldDb),
    ruido: fonteAtual === 'mic' ? new Float32Array(ruidoBaseDb) : null,
    ruins
  };
  desenharCanvasAtual();

  // Monta objeto de relatório para exportação e histórico
  ultimoRelatorio = {
    timestamp: new Date().toISOString(),
    dataLegivel: new Date().toLocaleString('pt-BR'),
    autorFerramenta: 'Desenvolvido por Robson Araujo',
    fonte: fonteAtual === 'file' && arquivoSelecionado ? `Arquivo: ${arquivoSelecionado.name}` : (fonteAtual === 'tab' ? 'Áudio da Aba' : 'Microfone'),
    modo: modoDeteccao,
    sensibilidadeDb: parseInt(sensSlider.value, 10),
    duracaoSegundos: Number((duracaoAlvoMs / 1000).toFixed(1)),
    sampleRate,
    fftSize: FFT_SIZE,
    resolucaoHz: Number(binHz.toFixed(2)),
    framesAnalisados: totalFrames,
    framesEmAlerta: alertasDetectados,
    p95dBFS: Number(p95Db.toFixed(1)),
    picoAbsolutodBFS: Number(picoAbsDb.toFixed(1)),
    prominenciaMaxDb: Number(maxProminenciaSessao.toFixed(1)),
    veredito: temProblema ? 'RUIM' : 'OK',
    frequenciasRuins: ruins
  };

  btnExportCsv.disabled = false;
  btnExportJson.disabled = false;

  renderizarRelatorio(ruins);
  adicionarAoHistorico(ultimoRelatorio);
}

function renderizarRelatorio(ruins) {
  if (!ruins || ruins.length === 0) {
    relatorioContainer.innerHTML = `
      <div class="empty-state" style="color: #6ee7b7;">
        ✓ Nenhuma frequência persistente ultrapassou os critérios científicos (Δ +${sensSlider.value} dB).
      </div>`;
    return;
  }

  const rows = ruins.slice(0, 20).map((r) => {
    const freqFmt = r.freqHz >= 1000 ? `${(r.freqHz / 1000).toFixed(2)} kHz` : `${r.freqHz.toFixed(1)} Hz`;
    return `
      <tr>
        <td style="color:#fef08a; font-weight:700;">${freqFmt}</td>
        <td><span class="pill ${r.bandaClasse}">${r.bandaNome} (${r.bandaFaixa})</span></td>
        <td>${r.picoDb.toFixed(1)} dBFS</td>
        <td>${r.mediaDb.toFixed(1)} dBFS</td>
        <td>+${r.prominenciaDb.toFixed(1)} dB</td>
        <td>${r.persistenciaPct.toFixed(1)}%</td>
      </tr>
    `;
  }).join('');

  relatorioContainer.innerHTML = `
    <div class="freq-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Frequência</th>
            <th>Classificação</th>
            <th>Pico</th>
            <th>Média</th>
            <th>Proeminência</th>
            <th>Persistência</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

// ===== HISTÓRICO COMPARATIVO =====
function carregarHistorico() {
  try {
    const raw = localStorage.getItem(STORAGE_HIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

function salvarHistorico() {
  try {
    localStorage.setItem(STORAGE_HIST_KEY, JSON.stringify(historicoMedicoes.slice(0, 15)));
  } catch (_) {}
}

function adicionarAoHistorico(rel) {
  historicoMedicoes.unshift({
    data: rel.dataLegivel,
    fonte: rel.fonte,
    modo: rel.modo === 'tonal' ? 'Tonal' : 'Banda',
    veredito: rel.veredito,
    qtdRuins: rel.frequenciasRuins.length,
    principal: rel.frequenciasRuins.length > 0
      ? (rel.frequenciasRuins[0].freqHz >= 1000
          ? `${(rel.frequenciasRuins[0].freqHz / 1000).toFixed(2)} kHz`
          : `${rel.frequenciasRuins[0].freqHz.toFixed(1)} Hz`)
      : '—',
    p95: `${rel.p95dBFS} dB`
  });
  if (historicoMedicoes.length > 15) historicoMedicoes.pop();
  salvarHistorico();
  renderizarHistorico();
}

function renderizarHistorico() {
  btnLimparHistorico.disabled = historicoMedicoes.length === 0;
  if (historicoMedicoes.length === 0) {
    historicoContainer.innerHTML = '<div class="empty-state">Nenhuma medição registrada nesta sessão.</div>';
    return;
  }

  const rows = historicoMedicoes.map((h) => `
    <tr>
      <td>${h.data}</td>
      <td style="font-family: Inter, sans-serif;">${h.fonte}</td>
      <td>${h.modo}</td>
      <td><span class="pill ${h.veredito === 'OK' ? 'pill-ok' : 'pill-bad'}">${h.veredito}</span></td>
      <td>${h.qtdRuins}</td>
      <td>${h.principal}</td>
      <td>${h.p95}</td>
    </tr>
  `).join('');

  historicoContainer.innerHTML = `
    <div class="freq-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Data/Hora</th>
            <th>Fonte</th>
            <th>Modo</th>
            <th>Status</th>
            <th>Anomalias</th>
            <th>Freq. Principal</th>
            <th>P95</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

// ===== EXPORTAÇÃO CSV E JSON =====
function baixarArquivo(conteudo, nome, mime) {
  const blob = new Blob([conteudo], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportarJSON() {
  if (!ultimoRelatorio) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  baixarArquivo(JSON.stringify(ultimoRelatorio, null, 2), `relatorio_acustico_${stamp}.json`, 'application/json;charset=utf-8');
}

function exportarCSV() {
  if (!ultimoRelatorio) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const linhas = [
    'Frequencia_Hz;Classificacao;Faixa;Pico_dBFS;Media_dBFS;Proeminencia_dB;Persistencia_Pct'
  ];
  if (ultimoRelatorio.frequenciasRuins.length === 0) {
    linhas.push('Nenhuma;Espectro Limpo;-;-;-;-;0');
  } else {
    ultimoRelatorio.frequenciasRuins.forEach((r) => {
      linhas.push(`${r.freqHz};"${r.bandaNome}";"${r.bandaFaixa}";${r.picoDb};${r.mediaDb};${r.prominenciaDb};${r.persistenciaPct}`);
    });
  }
  const bom = '\uFEFF';
  baixarArquivo(bom + linhas.join('\n'), `relatorio_acustico_${stamp}.csv`, 'text/csv;charset=utf-8');
}

// Inicialização
resizeCanvas();
renderizarHistorico();
