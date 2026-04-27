import '@testing-library/jest-dom/vitest';

// jsdom 29 ships without `AnimationEvent`, so React 19 skips registering its
// animation-event delegator and `onAnimationEnd` JSX props never fire under test.
// Provide a minimal subclass so the constructor honors `animationName`/`bubbles`
// from the eventInitDict — production browsers already implement the real one.
if (typeof globalThis.AnimationEvent === 'undefined') {
  class PolyfilledAnimationEvent extends Event {
    readonly animationName: string;
    readonly elapsedTime: number;
    readonly pseudoElement: string;
    constructor(type: string, init: AnimationEventInit = {}) {
      super(type, init);
      this.animationName = init.animationName ?? '';
      this.elapsedTime = init.elapsedTime ?? 0;
      this.pseudoElement = init.pseudoElement ?? '';
    }
  }
  globalThis.AnimationEvent =
    PolyfilledAnimationEvent as unknown as typeof globalThis.AnimationEvent;
}
