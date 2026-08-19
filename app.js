/**
 * Ultra-Optimized & Bulletproof Mobile Scroll Canvas Engine
 * - Smooth 60-120fps hardware-accelerated canvas rendering
 * - Instant Frame 1 display and multi-tier progressive streaming
 * - Dual WebP / JPG support with seamless fallback
 * - Decoupled passive scroll loop for butter-smooth touch interaction
 */
(() => {
  const FRAME_COUNT = 300;
  const canvas = document.getElementById('animation-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d', {
    alpha: false,
    desynchronized: true
  });

  // State
  const framesCache = new Array(FRAME_COUNT + 1);
  const loadedIndices = new Set();
  const loadingPromises = {};

  let isMobile = window.innerWidth <= 768;
  let targetFraction = 0;
  let currentFrame = 1;
  let targetFrame = 1;
  let lastDrawnFrame = -1;
  let isRendering = false;
  let lastPrefetchCenter = -1;

  // Optimized responsive canvas resize
  function resizeCanvas() {
    isMobile = window.innerWidth <= 768;
    const maxDpr = isMobile ? 1.25 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = window.innerWidth || document.documentElement.clientWidth || 360;
    const height = window.innerHeight || document.documentElement.clientHeight || 640;

    const newWidth = Math.round(width * dpr);
    const newHeight = Math.round(height * dpr);

    if (canvas.width !== newWidth || canvas.height !== newHeight) {
      canvas.width = newWidth;
      canvas.height = newHeight;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = isMobile ? 'low' : 'medium';
    }

    renderFrame(Math.round(currentFrame), true);
  }

  // Cover image drawing with aspect ratio scaling
  function drawImageCover(img) {
    if (!img) return;

    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch) return;

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;

    const hRatio = cw / iw;
    const vRatio = ch / ih;
    const ratio = Math.max(hRatio, vRatio);

    const nw = iw * ratio;
    const nh = ih * ratio;
    const cx = (cw - nw) * 0.5;
    const cy = (ch - nh) * 0.5;

    ctx.drawImage(img, 0, 0, iw, ih, cx, cy, nw, nh);
  }

  // Fast nearest-neighbor frame lookup
  function getNearestLoadedFrame(index) {
    if (framesCache[index]) return framesCache[index];
    if (loadedIndices.size === 0) return null;

    // Search outward for the closest loaded frame
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      const left = index - offset;
      if (left >= 1 && framesCache[left]) return framesCache[left];
      const right = index + offset;
      if (right <= FRAME_COUNT && framesCache[right]) return framesCache[right];
    }
    return framesCache[1] || null;
  }

  function renderFrame(index, force = false) {
    const clamped = Math.min(FRAME_COUNT, Math.max(1, index));
    if (!force && clamped === lastDrawnFrame) return;

    const img = getNearestLoadedFrame(clamped);
    if (img) {
      drawImageCover(img);
      lastDrawnFrame = clamped;
    }
  }

  // Robust image loader supporting browser cache and instant resolution
  function loadHtmlImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();

      img.onload = () => {
        resolve(img);
      };

      img.onerror = () => {
        reject(new Error(`Failed to load ${src}`));
      };

      img.src = src;

      // Handle synchronously cached images
      if (img.complete && img.naturalWidth > 0) {
        resolve(img);
      }
    });
  }

  // Multi-format single frame loader
  async function loadSingleFrame(index) {
    if (framesCache[index]) return framesCache[index];
    if (loadingPromises[index]) return loadingPromises[index];

    const promise = (async () => {
      const padded = String(index).padStart(3, '0');
      const webpUrl = `frames_webp/ezgif-frame-${padded}.webp`;
      const jpgUrl = `frames/ezgif-frame-${padded}.jpg`;

      let img = null;
      try {
        img = await loadHtmlImage(webpUrl);
      } catch (e) {
        try {
          img = await loadHtmlImage(jpgUrl);
        } catch (err) {
          img = null;
        }
      }

      if (img) {
        framesCache[index] = img;
        loadedIndices.add(index);

        // Immediate first frame or active position redraw
        if (lastDrawnFrame === -1 || Math.abs(index - Math.round(currentFrame)) <= 1) {
          renderFrame(Math.round(currentFrame), true);
        }
      }
      return img;
    })().finally(() => {
      delete loadingPromises[index];
    });

    loadingPromises[index] = promise;
    return promise;
  }

  // Prefetch sliding window around current scroll region
  function prefetchWindow(center) {
    if (Math.abs(center - lastPrefetchCenter) < 2) return;
    lastPrefetchCenter = center;

    const radius = isMobile ? 8 : 14;
    const start = Math.max(1, center - radius);
    const end = Math.min(FRAME_COUNT, center + radius);

    for (let i = start; i <= end; i++) {
      if (!framesCache[i] && !loadingPromises[i]) {
        loadSingleFrame(i);
      }
    }
  }

  // Phased initial loading
  async function initStreaming() {
    // 1. Instantly load Frame 1
    const firstFrame = await loadSingleFrame(1);
    if (firstFrame) {
      renderFrame(1, true);
    }

    // 2. Load keyframe skeleton (every 5th frame = 60 frames)
    const keyframes = [];
    for (let i = 1; i <= FRAME_COUNT; i += 5) {
      keyframes.push(i);
    }

    const batchSize = isMobile ? 4 : 8;
    for (let i = 0; i < keyframes.length; i += batchSize) {
      const chunk = keyframes.slice(i, i + batchSize);
      await Promise.all(chunk.map(idx => loadSingleFrame(idx)));
      if (lastDrawnFrame === -1 || lastDrawnFrame === 1) {
        renderFrame(Math.round(currentFrame), true);
      }
    }

    // 3. Background stream remaining frames during browser idle periods
    let nextIdx = 1;
    function streamIdle(deadline) {
      while ((deadline.timeRemaining() > 3 || deadline.didTimeout) && nextIdx <= FRAME_COUNT) {
        if (!framesCache[nextIdx] && !loadingPromises[nextIdx]) {
          loadSingleFrame(nextIdx);
        }
        nextIdx++;
      }
      if (nextIdx <= FRAME_COUNT) {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(streamIdle, { timeout: 1000 });
        } else {
          setTimeout(() => streamIdle({ timeRemaining: () => 10, didTimeout: true }), 40);
        }
      }
    }

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(streamIdle, { timeout: 1000 });
    } else {
      setTimeout(() => streamIdle({ timeRemaining: () => 10, didTimeout: true }), 50);
    }
  }

  // Lightweight scroll position tracking
  function onScroll() {
    const scrollContainer = document.documentElement;
    const maxScroll = scrollContainer.scrollHeight - window.innerHeight;
    const scrollTop = window.scrollY || window.pageYOffset || 0;
    targetFraction = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
    targetFrame = 1 + targetFraction * (FRAME_COUNT - 1);

    if (!isRendering) {
      isRendering = true;
      requestAnimationFrame(tick);
    }
  }

  // Smooth 60-120fps render tick with mobile-tuned LERP
  function tick() {
    const diff = targetFrame - currentFrame;
    const roundedTarget = Math.round(targetFrame);

    // Prefetch around active position
    prefetchWindow(roundedTarget);

    if (Math.abs(diff) < 0.008) {
      currentFrame = targetFrame;
      renderFrame(Math.round(currentFrame));
      isRendering = false;
      return;
    }

    // Snappy responsiveness (0.24 on mobile for instant finger tracking, 0.18 on desktop)
    const lerpFactor = isMobile ? 0.24 : 0.18;
    currentFrame += diff * lerpFactor;

    renderFrame(Math.round(currentFrame));
    requestAnimationFrame(tick);
  }

  // Debounced resize handler
  let resizeTimeout;
  function handleResize() {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(resizeCanvas, 100);
  }

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('orientationchange', handleResize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });

  // Initialize
  function init() {
    resizeCanvas();
    onScroll();
    initStreaming();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
