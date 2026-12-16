
<script>
(() => {
  if (customElements.get('demo-player')) return;

  let activePlayer = null;

  class DemoPlayer extends HTMLElement {
    static get observedAttributes() {
      return ['src', 'poster', 'title', 'aspect-ratio'];
    }

    constructor() {
      super();

      this.attachShadow({ mode: 'open' });

      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            margin: 1.5em 0;
            font-family: system-ui, sans-serif;
            color-scheme: dark;
          }

          * {
            box-sizing: border-box;
          }

          .shell {
            position: relative;
            overflow: hidden;
            width: 100%;
            border: 1px solid #343945;
            border-radius: 12px;
            background: #10131a;
            color: white;
          }

          .viewport {
            position: relative;
            width: 100%;
            aspect-ratio: 16 / 9;
            min-height: 180px;
            overflow: hidden;
            background:
              radial-gradient(
                circle at 50% 45%,
                #283348,
                #141a28 45%,
                #090c12
              );
          }

          .poster,
          iframe {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            border: 0;
          }

          .poster {
            z-index: 0;
            object-fit: cover;
          }

          .placeholder {
            position: absolute;
            inset: 0;
            display: grid;
            place-content: center;
            color: #8490a5;
            font-size: 12px;
            letter-spacing: .15em;
          }

          .overlay {
            position: absolute;
            z-index: 2;
            inset: 0;
            display: grid;
            place-content: center;
            justify-items: center;
            gap: 14px;
            background: linear-gradient(
              to top,
              #0009,
              #0001
            );
          }

          .overlay button {
            padding: 12px 25px;
            border: 1px solid #ffffff55;
            border-radius: 8px;
            background: #191e2add;
            color: white;
            font-size: 14px;
            cursor: pointer;
            backdrop-filter: blur(12px);
            transition: .2s;
          }

          .overlay button:hover:not(:disabled) {
            background: white;
            color: #111;
            transform: translateY(-2px);
          }

          .overlay button:disabled {
            opacity: .7;
            cursor: wait;
          }

          .demo-title {
            font-size: 15px;
            font-weight: 600;
            text-shadow: 0 2px 8px black;
          }

          .controls {
            display: none;
            position: absolute;
            z-index: 3;
            top: 12px;
            right: 12px;
            gap: 8px;
          }

          .shell[data-active="true"] .controls {
            display: flex;
          }

          .control-button {
            padding: 7px 12px;
            border: 1px solid #ffffff35;
            border-radius: 7px;
            background: #111a;
            color: white;
            font-size: 12px;
            cursor: pointer;
            backdrop-filter: blur(10px);
          }

          .control-button:hover {
            background: white;
            color: #111;
          }

          .shell[data-active="true"][data-loading="false"]
            .overlay {
            display: none;
          }

          iframe {
            z-index: 1;
            background: #080b12;
          }

          .status {
            padding: 9px 13px;
            border-top: 1px solid #ffffff12;
            color: #8994a8;
            font-size: 11px;
          }

          [hidden] {
            display: none !important;
          }

          /* ===== Host 全屏模式 ===== */

          :host(:fullscreen) {
            width: 100vw;
            height: 100vh;
            margin: 0;
            background: #080b12;
          }

          :host(:fullscreen) .shell {
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            border: 0;
            border-radius: 0;
          }

          :host(:fullscreen) .viewport {
            flex: 1;
            width: 100%;
            height: 100%;
            min-height: 0;
            aspect-ratio: auto;
          }

          :host(:fullscreen) iframe {
            width: 100%;
            height: 100%;
          }

          :host(:fullscreen) .status {
            flex: none;
          }
        </style>

        <div class="shell">
          <div class="viewport">

            <img class="poster" alt="" hidden>

            <div class="placeholder">
              INTERACTIVE DEMO
            </div>

            <div class="overlay">
              <div class="demo-title"></div>

              <button class="play-button" type="button">
                ▶ 点击运行演示
              </button>
            </div>

            <div class="controls">
              <button class="control-button fullscreen"
                      type="button">
                全屏
              </button>

              <button class="control-button close"
                      type="button">
                关闭
              </button>
            </div>

          </div>

          <div class="status" aria-live="polite">
            尚未加载 · 点击上方按钮开始
          </div>
        </div>
      `;

      const $ = selector =>
        this.shadowRoot.querySelector(selector);

      this.$shell = $('.shell');
      this.$viewport = $('.viewport');
      this.$poster = $('.poster');
      this.$placeholder = $('.placeholder');
      this.$title = $('.demo-title');
      this.$play = $('.play-button');
      this.$status = $('.status');
      this.$fullscreen = $('.fullscreen');

      this.$play.addEventListener('click', () => {
        this.load();
      });

      $('.close').addEventListener('click', () => {
        this.unload();
      });

      this.$fullscreen.addEventListener('click', () => {
        this.toggleFullscreen();
      });

      this.$poster.addEventListener('error', () => {
        this.$poster.hidden = true;
        this.$placeholder.hidden = false;
      });

      // 监听全屏变化，包括 Esc 退出
      this._onFullscreenChange = () => {
        this.updateFullscreenButton();
      };
    }

    connectedCallback() {
      this.syncAttributes();

      document.addEventListener(
        'fullscreenchange',
        this._onFullscreenChange
      );

      this.updateFullscreenButton();
    }

    disconnectedCallback() {
      document.removeEventListener(
        'fullscreenchange',
        this._onFullscreenChange
      );

      this.unload();
    }

    attributeChangedCallback(name, oldValue, newValue) {
      if (!this.$shell) return;

      this.syncAttributes();

      if (
        name === 'src' &&
        oldValue !== newValue &&
        this.$iframe
      ) {
        this.unload();
      }
    }

    getSrc() {
      return this.getAttribute('src') || '';
    }

    syncAttributes() {
      const title =
        this.getAttribute('title') || '交互式演示';

      const poster = this.getAttribute('poster');

      const ratio =
        this.getAttribute('aspect-ratio') || '16 / 9';

      this.$title.textContent = title;
      this.$poster.alt = title;

      this.$poster.hidden = !poster;
      this.$placeholder.hidden = !!poster;

      if (poster) {
        this.$poster.src = poster;
      } else {
        this.$poster.removeAttribute('src');
      }

      this.$viewport.style.aspectRatio = ratio;
    }

    // 现在全屏目标是自定义元素本身
    isFullscreen() {
      return document.fullscreenElement === this;
    }

    // 同步按钮状态
    updateFullscreenButton() {
      if (!this.$fullscreen) return;

      this.$fullscreen.textContent =
        this.isFullscreen() ? '退出全屏' : '全屏';
    }

    // 加载演示
    load() {
      const src = this.getSrc();

      if (!src) {
        this.$status.textContent =
          '错误：未指定演示地址';
        return;
      }

      let url;

      try {
        url = new URL(src, document.baseURI);

        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new Error('Unsupported protocol');
        }
      } catch {
        this.$status.textContent =
          '错误：无效的演示地址';
        return;
      }

      // 全局互斥
      if (activePlayer && activePlayer !== this) {
        activePlayer.unload();
      }

      activePlayer = this;

      this.$shell.dataset.active = 'true';
      this.$shell.dataset.loading = 'true';

      this.$play.disabled = true;
      this.$play.textContent = '正在加载…';

      this.$status.textContent = '正在加载演示…';

      const iframe = document.createElement('iframe');

      iframe.title =
        this.getAttribute('title') || 'Interactive Demo';

      iframe.allowFullscreen = true;

      iframe.allow =
        'fullscreen; autoplay; xr-spatial-tracking';

      iframe.referrerPolicy =
        'strict-origin-when-cross-origin';

      iframe.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-pointer-lock'
      );

      this.$iframe = iframe;

      iframe.addEventListener('load', () => {
        if (this.$iframe !== iframe) return;

        this.$shell.dataset.loading = 'false';
        this.$status.textContent = '演示运行中';
      });

      iframe.src = url.href;

      this.$viewport.appendChild(iframe);
    }

    // 卸载演示
    unload() {
      if (this.$iframe) {
        this.$iframe.remove();
        this.$iframe = null;
      }

      this.$shell.dataset.active = 'false';
      this.$shell.dataset.loading = 'false';

      this.$play.disabled = false;
      this.$play.textContent = '▶ 点击运行演示';

      this.$status.textContent =
        '尚未加载 · 点击上方按钮开始';

      if (activePlayer === this) {
        activePlayer = null;
      }

      if (this.isFullscreen()) {
        document.exitFullscreen().catch(() => {});
      }
    }

    // 全屏切换
    async toggleFullscreen() {
      try {
        if (this.isFullscreen()) {
          await document.exitFullscreen();
        } else {
          // 关键修改：让 host 本身进入全屏
          await this.requestFullscreen();
        }

        // 主动同步一次，不单纯依赖事件
        this.updateFullscreenButton();

      } catch (error) {
        this.$status.textContent =
          '无法切换全屏模式：' + error.message;
      }
    }
  }

  customElements.define('demo-player', DemoPlayer);
})();
</script>
