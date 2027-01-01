import { afterEach, describe, expect, it, vi } from "vitest"
import { getWeatherRisk } from "./quote-defaults"

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

describe("getWeatherRisk", () => {
  afterEach(() => vi.useRealTimers())

  it.each(MONTHS)("month %i does not promise a schedule", (month) => {
    vi.useFakeTimers({ now: new Date(2027, month - 1, 15, 12) })
    const today = getWeatherRisk()
    expect(today.month).toBe(month)
    expect(today.advice).not.toMatch(/正常|最佳|條件佳|條件尚可|保證|一定|旺季/)
    expect(getWeatherRisk(`2027-${String(month).padStart(2, "0")}-15`)).toEqual(today)
  })

  it("keeps the buffer days that feed the estimated duration", () => {
    const days = MONTHS.map((m) => getWeatherRisk(`2027-${String(m).padStart(2, "0")}-15`).bufferDays)
    expect(days).toEqual([0, 1, 2, 2, 3, 5, 7, 7, 5, 2, 2, 0])
  })
})
