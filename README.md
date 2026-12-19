# 🎛️ Analisador Espectral Acústico — Detector de Frequências Ruins

![HTML5](https://img.shields.io/badge/HTML5-Single%20File-E34F26?style=flat-square&logo=html5&logoColor=white)
![Web Audio API](https://img.shields.io/badge/Web%20Audio%20API-FFT%208192-0284c7?style=flat-square)
![Scale](https://img.shields.io/badge/Escala-Logar%C3%ADtmica%2020Hz--20kHz%20%7C%20dBFS-7c3aed?style=flat-square)
![License](https://img.shields.io/badge/Software%20Livre-MIT-10b981?style=flat-square)

> **Software livre e de código aberto** para captura, visualização espectral em tempo real e diagnóstico científico de frequências indesejadas em ambientes, equipamentos e músicas.  
> **Desenvolvido por Robson Araujo**

![Interface do Analisador Espectral Acústico](img/Analisador%20Espectral.png)

---

## 📋 Visão Geral

O **Analisador Espectral Acústico** é uma aplicação web científica executada inteiramente no navegador (sem servidor e sem dependências externas), construída sobre a **Web Audio API**. Seu objetivo é capturar sinais sonoros — via **microfone**, **áudio de aba do navegador** ou **arquivos locais (MP3, WAV, OGG, M4A)** — e identificar, quantificar e relatar **frequências problemáticas** após a análise.

Diferente de medidores simples de volume, o sistema realiza análise espectral de alta resolução (**FFT de 8192 pontos**) em escala real de **decibéis relativos à escala plena (`dBFS`)**, permitindo distinguir energia musical normal de **picos tonais persistentes** como zumbidos de rede elétrica (60/120 Hz), ressonâncias de sala, microfonia, estriência auditiva e apitos agudos.

---

## 🔬 Recursos Científicos e Técnicos

- **Espectro Logarítmico Completo (`20 Hz – 20 kHz`)**: visualização de alta densidade (`devicePixelRatio`) com eixos calibrados em `Hz` (escala logarítmica) e `dBFS` (`-100` a `0 dBFS`), exibindo simultaneamente o espectro instantâneo, envoltória de pico (*peak hold*), piso de ruído calibrado e marcação automática das anomalias.
- **Inspeção Interativa (Crosshair)**: passe o cursor sobre qualquer ponto do gráfico para ler a frequência exata (`Hz`/`kHz`) e a amplitude (`dBFS`).
- **Telemetria DSP em Tempo Real**:
  - Taxa de amostragem (`Sample Rate` em Hz)
  - Resolução espectral ($\Delta f = f_s / N$ em Hz/bin)
  - Nível RMS global (`dBFS`)
  - Pico dominante (`Hz`)
  - Centroide espectral (`Hz`)
  - Total de quadros processados
- **Três Faixas Acústicas Monitoradas**:
  | Faixa | Intervalo | O que detecta |
  | :--- | :--- | :--- |
  | **Grave / Zumbido** | `50 – 200 Hz` | Zumbido de rede (60/120 Hz), ressonâncias modais de ambiente, subgraves excessivos |
  | **Fadiga Auditiva** | `2 – 5 kHz` | Região de máxima sensibilidade do ouvido humano; estriência, sibilância e microfonia |
  | **Agudo Extremo** | `15 – 20 kHz` | Apitos eletrônicos (*coil whine*), artefatos de compressão e ruídos ultrassônicos próximos |
- **Dois Modos de Detecção**:
  - **🎯 Tonal / Ressonância (recomendado para música)**: utiliza *proeminência espectral* para destacar picos estreitos e persistentes sem gerar falsos positivos com o bumbo ou contrabaixo musical.
  - **📶 Energia por Banda**: avalia o nível absoluto acima do piso de ruído dentro de cada faixa monitorada.
- **Relatório Pós-Captura e Exportação**:
  - Tabela detalhada com todas as frequências ruins detectadas (Hz/kHz), classificação, pico (`dBFS`), média (`dBFS`), proeminência tonal (`+dB`) e persistência (`% do tempo`).
  - Exportação em **CSV** (UTF-8 com BOM, pronto para Excel) e **JSON** estruturado.
  - **Histórico Comparativo** persistido localmente no navegador (`localStorage`).

---

## 📐 Fundamentos Matemáticos e Acústicos

1. **Resolução Espectral**:
   $$\Delta f = \frac{f_s}{N_{\text{FFT}}}$$
   Com $N_{\text{FFT}} = 8192$ e $f_s = 48\,000\text{ Hz}$, obtém-se $\Delta f \approx 5{,}86\text{ Hz/bin}$ (4096 bins úteis até a frequência de Nyquist $f_s / 2$).

2. **Amplitude em Decibéis (`dBFS`)**:
   Extraída diretamente via `AnalyserNode.getFloatFrequencyData()`, evitando a compressão linear de 8 bits (`0–255`).

3. **Proeminência Espectral (Modo Tonal)**:
   Para cada bin $i$, calcula-se a diferença em dB entre sua magnitude e a média dos bins vizinhos (excluindo o lóbulo principal imediato):
   $$P(i) = X_{\text{dB}}(i) - \frac{1}{|V|}\sum_{j \in V} X_{\text{dB}}(j)$$
   Picos estreitos e persistentes apresentam alta proeminência $P(i)$, enquanto sinais musicais de banda larga distribuem energia entre os vizinhos.

4. **Estatística Robusta (`P95` e Persistência)**:
   O **Percentil 95 (P95)** e o critério mínimo de persistência (`≥ 5%` dos quadros analisados) filtram ruídos transitórios isolados (como batidas ou cliques momentâneos).

---

## 🚀 Como Executar

O projeto é composto por um único arquivo HTML autônomo (`sons_ruins_correto.html`), sem necessidade de instalação ou compilação.

### Opção 1: Executar localmente (recomendado para uso do Microfone)
Por segurança, navegadores modernos exigem contexto seguro (`HTTPS` ou `localhost`) para liberar o microfone (`getUserMedia`) e a captura de aba (`getDisplayMedia`).

Você pode servir a pasta localmente com qualquer uma das opções abaixo:

```bash
# Com Python 3
python -m http.server 8000

# Ou com Node.js (npx)
npx serve .
```

Depois, abra no navegador: `http://localhost:8000/sons_ruins_correto.html`

### Opção 2: GitHub Pages
Publique o repositório no **GitHub Pages** (que fornece `HTTPS` automaticamente) e acesse diretamente pelo navegador do computador ou celular.

---

## 📖 Guia de Uso

### 1. Captura via 🎙 Microfone (Som Ambiente)
1. Selecione a aba **🎙 Microfone**.
2. Escolha o critério (**🎯 Tonal / Ressonância** para músicas ou **📶 Energia por Banda** para ruído geral).
3. Ajuste a **Duração** (`3s` a `60s`) e a **Sensibilidade** (`+6` a `+24 dB`).
4. Clique em **▶ Iniciar Análise** e autorize o acesso ao microfone.
5. **Calibração (2 segundos)**: mantenha o ambiente em silêncio nos 2 primeiros segundos para o sistema mapear o piso de ruído de fundo.
6. Assim que iniciar a fase **ANALISANDO ESPECTRO...**, reproduza a música ou exponha o microfone ao som ambiente.

### 2. Captura via 🖥️ Áudio da Aba (YouTube, Spotify Web, etc.)
1. Deixe o áudio tocando em outra aba do Chrome ou Edge.
2. Selecione **🖥️ Áudio Aba** e clique em **▶ Iniciar Análise**.
3. Na janela do navegador, escolha a aba desejada e **marque a opção "Compartilhar áudio da guia"**.
4. A análise inicia imediatamente com o sinal digital puro, sem interferência da sala.

### 3. Análise via 🎵 Arquivo de Áudio Local
1. Selecione **🎵 Arquivo** e carregue um arquivo (`MP3`, `WAV`, `OGG`, `M4A`, etc.).
2. Opcionalmente, marque ou desmarque **"Ouvir áudio durante a análise"**.
3. Clique em **▶ Iniciar Análise** para decodificar e analisar o arquivo diretamente no navegador.

### 4. Interpretação e Exportação
- Ao finalizar, confira o **Veredito** (`ESPECTRO LIMPO` ou `FREQUÊNCIAS RUINS DETECTADAS`), o **gráfico consolidado** com os picos marcados e a **tabela de frequências detectadas**.
- Use **⬇ Exportar CSV** ou **⬇ Exportar JSON** para salvar os resultados para estudos, relatórios ou planilhas.

---

## ⚠️ Limitações Físicas de Hardware (Modo Microfone)

- Microfones comuns de notebooks, smartphones e headsets possuem atenuação física acentuada abaixo de `50 Hz` (não captam infrassom real) e acima de `15 kHz`.
- Fones Bluetooth em modo chamada (*HFP/HSP*) podem operar com taxa de amostragem reduzida (`16 kHz`), limitando a frequência máxima analisável a `8 kHz`.
- Para diagnósticos musicais de alta fidelidade, prefira os modos **🎵 Arquivo** ou **🖥️ Áudio Aba**.

---

## 🤝 Software Livre — Use, Estude e Modifique!

Este software é **totalmente livre e aberto** para qualquer pessoa que queira **pegar, estudar, modificar, aprimorar e compartilhar**.

Sinta-se à vontade para:
- Clonar o repositório e adaptar para pesquisas acadêmicas, projetos pessoais ou testes acústicos;
- Estudar o funcionamento da Web Audio API, FFT e análise espectral em `dBFS`;
- Criar melhorias, novos filtros ou visualizações e compartilhar com a comunidade.

Distribuído sob a licença **MIT** (mantenha apenas o aviso de autoria original ao redistribuir).

---

## 👨‍💻 Autor

**Desenvolvido por Robson Araujo**
