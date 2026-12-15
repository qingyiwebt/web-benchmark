(() => {
  if (customElements.get('demo-player')) return;

  // 全局只允许一个 Demo 处于运行状态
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
            color-scheme: dark;
            font-family: system-ui, sans-serif;
          }

          * {
            box-sizing: border-box;
          }

          .shell {
            position: relative;
            overflow: hidden;
            width: 100%;
            border-radius: 12px;
            border: 1px solid #343945;
            background: #10131a;
            color: #fff;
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
                #283348 0%,
                #141a28 45%,
                #090c12 100%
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
            object-fit: cover;
          }

          .placeholder {
            position: absolute;
            inset: 0;
            display: grid;
            place-content: center;
            text-align: center;
            color: #8490a5;
            letter-spacing: .15em;
            font-size: 12px;
          }

          .overlay {
            position: absolute;
            inset: 0;
            display: grid;
            place-content: center;
            justify-items: center;
            gap: 14px;
            background: linear-gradient(
              to top,
              rgba(0, 0, 0, .55),
              rgba(0, 0, 0, .08)
            );
            transition: background .2s;
          }

          .overlay button {
            padding: 12px 25px;
            border: 1px solid rgba(255,255,255,.35);
            border-radius: 8px;
            background: rgba(25, 30, 42, .85);
            color: white;
            font-size: 14px;
            cursor: pointer;
            backdrop-filter: blur(12px);
            transition: .2s;
          }

          .overlay button:hover:not(:disabled) {
            background: #fff;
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
            text-shadow: 0 2px 8px #000;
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
            background: #fff;
            color: #111;
          }

          .shell[data-active="true"][data-loading="false"]
            .overlay {
            display: none;
          }

          .shell[data-active="true"][data-loading="true"]
            .overlay {
            background: #080b12aa;
          }

          iframe {
            z-index: 1;
            background: #080b12;
          }

          .shell:fullscreen {
            width: 100vw;
            height: 100vh;
            border: 0;
            border-radius: 0;
          }

          .shell:fullscreen .viewport {
            width: 100%;
            height: 100%;
            min-height: 0;
            aspect-ratio: auto;
          }

          .shell:fullscreen iframe {
            width: 100%;
            height: 100%;
          }

          .status {
            padding: 9px 13px;
            font-size: 11px;
            color: #8994a8;
            border-top: 1px solid #ffffff12;
          }

          [hidden] {
            display: none !important;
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

      this.$play.addEventListener('click', () => this.load());
      $('.close').addEventListener('click', () => this.unload());

      this.$fullscreen.addEventListener(
        'click',
        () => this.toggleFullscreen()
      );

      this._onFullscreenChange = () => {
        this.$fullscreen.textContent =
          document.fullscreenElement === this.$shell
            ? '退出全屏'
            : '全屏';
      };
    }

    connectedCallback() {
      this.syncAttributes();

      document.addEventListener(
        'fullscreenchange',
        this._onFullscreenChange
      );
    }

    disconnectedCallback() {
      document.removeEventListener(
        'fullscreenchange',
        this._onFullscreenChange
      );

      this.unload();
    }

    attributeChangedCallback() {
      if (!this.$shell) return;

      this.syncAttributes();

      // src 变化时，销毁旧的演示
      if (this.$iframe && this.$iframe.src !== this.getSrc()) {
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
      this.$poster.hidden = !poster;
      this.$placeholder.hidden = !!poster;

      if (poster) {
        this.$poster.src = poster;
      }

      this.$viewport.style.aspectRatio = ratio;
    }

    load() {
      const src = this.getSrc();

      if (!src) {
        this.$status.textContent = '错误：未指定演示地址';
        return;
      }

      let url;

      try {
        url = new URL(src, document.baseURI);

        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new Error('Unsupported protocol');
        }
      } catch {
        this.$status.textContent = '错误：无效的演示地址';
        return;
      }

      // 卸载之前正在运行的 Demo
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

      iframe.referrerPolicy = 'strict-origin-when-cross-origin';

      // 限制 iframe 的能力
      iframe.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-pointer-lock'
      );

      iframe.addEventListener('load', () => {
        if (this.$iframe !== iframe) return;

        this.$shell.dataset.loading = 'false';
        this.$status.textContent = '演示运行中';
      }, { once: true });

      this.$iframe = iframe;

      this.$viewport.appendChild(iframe);

      // 只有用户点击后才真正发起请求
      iframe.src = url.href;
    }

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

      // 如果关闭时处于全屏，退出全屏
      if (document.fullscreenElement === this.$shell) {
        document.exitFullscreen().catch(() => {});
      }
    }

    async toggleFullscreen() {
      try {
        if (document.fullscreenElement === this.$shell) {
          await document.exitFullscreen();
        } else if (this.$shell.requestFullscreen) {
          await this.$shell.requestFullscreen();
        } else {
          this.$status.textContent = '当前浏览器不支持全屏';
        }
      } catch {
        this.$status.textContent = '无法进入全屏模式';
      }
    }
  }

  customElements.define('demo-player', DemoPlayer);
})();