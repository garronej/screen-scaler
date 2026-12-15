import { enableScreenScaler } from "screen-scaler";

// jsdom doesn't implement these browser APIs.
window.ResizeObserver = class {
    observe() {}
    disconnect() {}
};
Object.defineProperty(window, "visualViewport", { configurable: true, get: () => ({}) });

const baseRatio = 2;
Object.defineProperty(window, "innerWidth", {
    configurable: true,
    get: () => Math.round((window.outerWidth * baseRatio) / window.devicePixelRatio)
});

let disableScreenScaler;

function enable() {
    const scaler = enableScreenScaler({
        rootDivId: "root",
        getTargetWindowInnerWidth: ({ zoomFactor }) => 1500 * zoomFactor
    });
    disableScreenScaler = scaler.disableScreenScaler;
}

function reload() {
    disableScreenScaler();
    enable();
}

function zoomTo(zoom) {
    window.devicePixelRatio = baseRatio * zoom;
    window.dispatchEvent(new Event("resize"));
}

beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>';
    window.devicePixelRatio = baseRatio;
    localStorage.clear();
});

afterEach(() => {
    disableScreenScaler();
    jest.restoreAllMocks();
});

test.each([
    [1.1, 1.25, 1.5],
    [0.9, 0.8, 0.75]
])("reset after zooming through %s, %s and %s survives reload", (...steps) => {
    enable();
    for (const zoom of steps) {
        zoomTo(zoom);
        expect(window.innerWidth).toBeCloseTo(1500 / zoom);
    }

    zoomTo(1);
    expect(window.innerWidth).toBe(1500);

    reload();
    expect(window.innerWidth).toBe(1500);
});

test("a direct zoom jump survives reload and can still be reset", () => {
    enable();
    zoomTo(1.375);
    expect(window.innerWidth).toBeCloseTo(1500 / 1.375);

    reload();
    expect(window.innerWidth).toBeCloseTo(1500 / 1.375);
    zoomTo(1);
    expect(window.innerWidth).toBe(1500);
});

test("ignores an incorrect zoom level saved by older versions", () => {
    localStorage.setItem(
        "screen-scaler-zoom-level",
        JSON.stringify({ devicePixelRatio: 2, zoomLevel: 2 })
    );
    enable();
    expect(window.innerWidth).toBe(1500);
});

test.each([1.5, 0.75])("reset corrects a first visit at %sx zoom", zoom => {
    window.devicePixelRatio = baseRatio * zoom;
    enable();

    zoomTo(1);
    expect(window.innerWidth).toBe(1500);

    reload();
    expect(window.innerWidth).toBe(1500);
});

test("zoom and reset still work when storage is blocked", () => {
    jest.spyOn(window, "localStorage", "get").mockImplementation(() => {
        throw new DOMException("Storage blocked", "SecurityError");
    });
    enable();
    zoomTo(1.5);
    expect(window.innerWidth).toBe(1000);
    zoomTo(1);
    expect(window.innerWidth).toBe(1500);
});
