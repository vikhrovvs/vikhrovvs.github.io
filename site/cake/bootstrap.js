const createImage = (url) => {
                const img = new Image();
                img.src = url;
                return img;
            };

            const url = new URL(location.href);

            // Embedder-supplied defaults. URL params take precedence over the asset urls below,
            // so an embed can still be overridden per-instance (e.g. `?skybox=` to preview a
            // different sky). Inline `settings` is the exception: it wins over `?settings=`, so a
            // published experience cannot be repointed at someone else's settings file.
            const bootstrap = JSON.parse(document.getElementById('sse-bootstrap').textContent) ?? {};

            const posterUrl = url.searchParams.get('poster') ?? bootstrap.posterUrl ?? null;
            const skyboxUrl = url.searchParams.get('skybox') ?? bootstrap.skyboxUrl ?? null;
            const collisionUrl =
                url.searchParams.get('collision') ?? url.searchParams.get('voxel') ?? bootstrap.collisionUrl ?? null;
            const settingsUrl = url.searchParams.get('settings') ?? bootstrap.settingsUrl ?? './settings.json';
            const contentUrl = url.searchParams.get('content') ?? bootstrap.contentUrl ?? './scene.compressed.ply';
            // the bootstrap's alone: a url param would let a link run any wasm in this origin
            const gsafDecoderUrl = bootstrap.gsafDecoderUrl ?? null;
            const zstdDecoderUrl = bootstrap.zstdDecoderUrl ?? null;

            // Names the bootstrap's contentUrl when the url itself has no usable name (a data:
            // uri, say) — the splat format is chosen by the name's extension. Ignored when a
            // ?content= override replaces the url it describes.
            const contentFilename = url.searchParams.has('content') ? null : (bootstrap.contentFilename ?? null);

            // Flags: a url param wins, then the bootstrap's flags (the embedder's defaults for this
            // document), then createViewer's own default. A switch param such as `?noanim` can only
            // turn its flag on; `hpr` and `aa` take a value, so they can turn it either way
            const flags = bootstrap.flags ?? {};
            const param = (name) => url.searchParams.get(name);
            const has = (name) => url.searchParams.has(name);
            const enabled = (name) => ['', '1', 'true', 'enable'].includes(param(name));
            const flag = (name) => (has(name) ? true : flags[name]);

            const renderer = has('webgl') ? 'webgl' : (flags.renderer ?? 'webgpu');

            const budget = has('budget') ? Number(param('budget')) : flags.budget;

            // The engine's octree and lcc2 parsers fetch lod-meta.json and .lcc2 files themselves
            // and ignore a prefetched response, so starting one here would download the metadata
            // twice, and the spz parser cannot read a prefetched response. Every other splat
            // parser consumes it, so they keep the head start. `isPrefetchable` in src/index.ts
            // applies the same rule for embedders that do not pass `contents`.
            const contentName = (
                contentFilename ??
                new URL(contentUrl, location.href).pathname.split('/').pop() ??
                ''
            ).toLowerCase();
            const prefetchContent =
                contentName !== 'lod-meta.json' && !contentName.endsWith('.lcc2') && !contentName.endsWith('.spz');

            // createViewer's options, minus the container and the settings. The poster image and
            // the content fetch start here, before the module bundle has arrived.
            const sseOptions = {
                contentUrl,
                contentFilename,
                posterUrl,
                skyboxUrl,
                collisionUrl,
                gsafDecoderUrl,
                zstdDecoderUrl,
                poster: posterUrl && createImage(posterUrl),
                contents: prefetchContent ? fetch(contentUrl) : undefined,
                ui: false,
                reticle: flag('reticle'),
                noanim: flag('noanim'),
                nofx: flag('nofx'),
                hpr: has('hpr') ? enabled('hpr') : flags.hpr,
                ministats: flag('ministats'),
                colorize: flag('colorize'),
                renderer,
                aa: has('aa') ? enabled('aa') : flags.aa,
                stochastic: has('stochastic')
                    ? param('stochastic') === 'mobile'
                        ? 'mobile'
                        : param('stochastic') === 'off'
                          ? 'off'
                          : true
                    : flags.stochastic,
                splatSource: param('splatSource') ?? flags.splatSource,
                variant: param('variant') ?? flags.variant,
                budget,
                framesInFlight: has('fif') ? Number(param('fif')) : flags.framesInFlight,
                heatmap: flag('heatmap'),
                fullload: flag('fullload'),
                vr: flag('vr'),
                debug: flag('debug'),
                lang: param('lang') ?? flags.lang,
                // the standalone document is the one place the window.* hooks belong
                exposeGlobals: true
            };

const scene = document.getElementById('scene');
const reset = document.getElementById('reset-view');
const status = document.getElementById('scene-status');
const hint = document.getElementById('gesture-hint');
const info = document.getElementById('model-info');
const fullscreen = document.getElementById('fullscreen');
const root = document.documentElement;
const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;

info.addEventListener('keydown', event => {
    if (event.key === 'Escape' && info.open) {
        info.open = false;
        info.querySelector('summary').focus();
    }
});
document.addEventListener('pointerdown', event => {
    if (info.open && !info.contains(event.target)) info.open = false;
});

if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
    fullscreen.hidden = false;
    const updateFullscreen = () => {
        fullscreen.textContent = fullscreenElement() ? 'Выйти из полного экрана' : 'На весь экран';
    };
    document.addEventListener('fullscreenchange', updateFullscreen);
    document.addEventListener('webkitfullscreenchange', updateFullscreen);
    fullscreen.addEventListener('click', async () => {
        try {
            if (fullscreenElement()) {
                await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
            } else {
                await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
            }
        } catch {
            updateFullscreen();
        }
    });
}

async function openCake() {
    const { createViewer } = await import('./viewer.js?v=2');
    const settings = bootstrap.settings ?? await fetch(settingsUrl).then(r => r.json());
    const viewer = await createViewer({ container: scene, settings, ...sseOptions });
    // Let the page own the keyboard. SuperSplat still handles mouse, pen and touch.
    viewer.state.inputEnabled = false;
    function ready() {
        viewer.state.cameraMode = 'orbit';
        reset.disabled = false;
        status.hidden = true;
        hint.hidden = false;
    }
    if (viewer.state.loaded) ready();
    else viewer.events.once('loaded:changed', ready);
    reset.addEventListener('click', () => viewer.resetCamera());
    const hideHint = () => { hint.hidden = true; };
    scene.addEventListener('pointerdown', hideHint);
    scene.addEventListener('wheel', hideHint, { passive: true });
}

function showError(error) {
    status.hidden = false;
    status.textContent = 'Не удалось открыть 3D. Вверху доступно фото торта.';
    console.error(error);
}
sseOptions.contents?.then(response => {
    if (!response.ok) showError(new Error('Ошибка загрузки модели: ' + response.status));
}, showError);
openCake().catch(showError);
