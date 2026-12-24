const NOTCH = 100
const LEAST = 60
const LINE = 40
const PAUSE_MS = 250

export class Wheel {
  private sum = 0
  private at = 0

  notches(e: WheelEvent): number {
    const px = (e.deltaX + e.deltaY) * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 1)
    if (e.timeStamp - this.at > PAUSE_MS || px * this.sum < 0) this.sum = 0
    this.at = e.timeStamp
    this.sum += px
    if (Math.abs(this.sum) < LEAST) return 0
    const n = Math.sign(this.sum) * Math.max(1, Math.round(Math.abs(this.sum) / NOTCH))
    this.sum = 0
    return n
  }
}
