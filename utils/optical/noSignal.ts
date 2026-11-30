/**
 * Optical transfer — when to show, and re-show, the receiver's "nothing is decoding" hint.
 *
 * Ported verbatim from decimen-optical-transfer (MIT), `shared/no-signal.ts`.
 *
 * Pure timing policy with no UI in it: the rules are the part that can be wrong.
 *
 * The rules:
 * - The countdown starts when the camera does, on the short first delay.
 * - Dismissing the hint restarts the countdown on the longer delay: tapping a button does not
 *   make frames start arriving, so it does come back — but the user has already read the advice
 *   once, so it stops leaning on them.
 * - A camera restart is a fresh attempt, so it goes back to the short delay.
 * - The first frame that parses ends it for good, dismissed or not. That is the only event that
 *   actually means the link is working.
 *
 * The hint's *content* is the inversion worth preserving: every piece of advice is something the
 * user does on the OTHER phone (lower the density, raise its brightness) or to the physical
 * setup (move closer, prop both phones up). The receiver is where the problem is visible and the
 * sender is where it is fixable.
 */

export const NO_SIGNAL_FIRST_MS = 8000;
export const NO_SIGNAL_DISMISSED_MS = 15000;

export class NoSignalHintTimer {
  private armed = false;
  private armedAt = 0;
  private delayMs: number;
  private visible = false;
  private sawFrame = false;

  constructor(
    private readonly firstDelayMs: number = NO_SIGNAL_FIRST_MS,
    private readonly dismissedDelayMs: number = NO_SIGNAL_DISMISSED_MS
  ) {
    this.delayMs = firstDelayMs;
  }

  get isVisible(): boolean {
    return this.visible;
  }

  cameraStarted(now: number): void {
    if (this.sawFrame) {
      return;
    }

    this.armed = true;
    this.armedAt = now;
    this.delayMs = this.firstDelayMs;
    this.visible = false;
  }

  tick(now: number): boolean {
    if (!this.armed || this.visible || this.sawFrame) {
      return false;
    }

    if (now - this.armedAt <= this.delayMs) {
      return false;
    }

    this.visible = true;
    return true;
  }

  dismiss(now: number): void {
    this.visible = false;
    this.armedAt = now;
    this.delayMs = this.dismissedDelayMs;
  }

  frameDecoded(): boolean {
    const wasVisible = this.visible;
    this.sawFrame = true;
    this.armed = false;
    this.visible = false;
    return wasVisible;
  }
}
