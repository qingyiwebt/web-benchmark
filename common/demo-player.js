
<script>
(() => {
  if (customElements.get('demo-player')) return;

  // 全局只允许一个 Demo 同时运行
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
            border: 1px solid #343945;
            border-radius: 12px;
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
            z-index: 0;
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
            z-index: 2;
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

          iframe {
            z-index: 1;
            background: #080b12;
          }

          /* 全屏状态 */
          .shell:fullscreen,
          :host(:fullscreen) .shell {
            width: 100vw;
            height: 100vh;
            border: 0;
            border-radius: 0;
          }

          .shell:fullscreen .viewport,
          :host(:fullscreen) .shell .viewport {
            width: 100%;
            height: 100%;
            min-height: 0;
            aspect-ratio: auto;
          }

          .shell:fullscreen iframe,
          :host(:fullscreen) .shell iframe {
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

      // 按钮事件
      this.$play.addEventListener('click', () => {
        this.load();
      });

      $('.close').addEventListener('click', () => {
        this.unload();
      });

      this.$fullscreen.addEventListener('click', () => {
        this.toggleFullscreen();
      });

      // 预览图加载失败时显示默认背景
      this.$poster.addEventListener('error', () => {
        this.$poster.hidden = true;
        this.$placeholder.hidden = false;
      });

      // 监听全屏变化，包括键盘 Esc 退出
      this._onFullscreenChange = () => {
        this.$fullscreen.textContent =
          this.isFullscreen() ? '退出全屏' : '全屏';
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

    attributeChangedCallback(name, oldValue, newValue) {
      if (!this.$shell) return;

      this.syncAttributes();

      // src 发生变化时，销毁旧演示
      if (
        name === 'src' &&
        oldValue !== newValue &&
        this.$iframe
      ) {
        this.unload();
      }
    }

    // 获取演示地址
    getSrc() {
      return this.getAttribute('src') || '';
    }

    // 同步 HTML 属性
    syncAttributes() {
      const title =
        this.getAttribute('title') || '交互式演示';

      const poster = this.getAttribute('poster');

      const ratio =
        this.getAttribute('aspect-ratio') || '16 / 9';

      this.$title.textContent = title;

      this.$poster.alt = title;

      this.$placeholder.hidden = !!poster;
      this.$poster.hidden = !poster;

      if (poster) {
        this.$poster.src = poster;
      } else {
        this.$poster.removeAttribute('src');
      }

      this.$viewport.style.aspectRatio = ratio;
    }

    // 判断当前组件是否处于全屏状态
    isFullscreen() {
      return (
        this.shadowRoot.fullscreenElement === this.$shell ||
        document.fullscreenElement === this ||
        document.fullscreenElement === this.$shell
      );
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

      // 卸载其他正在运行的 Demo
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

      // 限制 iframe 权限
      iframe.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-pointer-lock'
      );

      // 记录当前 iframe
      this.$iframe = iframe;

      // 监听加载完成
      iframe.addEventListener('load', () => {
        if (this.$iframe !== iframe) return;

        this.$shell.dataset.loading = 'false';

        this.$status.textContent = '演示已加载';
      });

      // 先设置地址，再插入 DOM
      // 避免初始 about:blank 触发加载事件
      iframe.src = url.href;

      this.$viewport.appendChild(iframe);
    }

    // 卸载演示
    unload() {
      // 移除 iframe，释放浏览上下文及 GPU 资源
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

      // 如果当前组件处于全屏，退出全屏
      if (this.isFullscreen()) {
        document.exitFullscreen().catch(() => {});
      }
    }

    // 全屏切换
    async toggleFullscreen() {
      try {
        if (this.isFullscreen()) {
          // 退出全屏
          await document.exitFullscreen();
        } else {
          // 进入全屏
          if (!this.$shell.requestFullscreen) {
            this.$status.textContent =
              '当前浏览器不支持全屏';
            return;
          }

          await this.$shell.requestFullscreen();
        }
      } catch (error) {
        this.$status.textContent =
          '无法切换全屏模式';
      }
    }
  }

  customElements.define('demo-player', DemoPlayer);
})();
</script>
