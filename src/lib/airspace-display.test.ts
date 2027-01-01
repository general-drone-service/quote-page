import { afterEach, describe, it, expect, vi } from "vitest"
import { GET } from "@/app/api/airspace/query/route"
import { describeAirspace, fetchAirspace, AIRSPACE_NONE_FOUND, AIRSPACE_UNKNOWN } from "./airspace-display"
import { queryAirspaceByCoords, TAIWAN_AIRSPACE_ZONES } from "./engines/airspace-zones"
import type { AirspaceResult } from "./types"

const PERMIT_TITLE = "需申請空域許可（須於作業 15 日前提出；含軍方禁止區域為 30 日前）"
const FORBIDDEN = /正常|可直接作業|可飛|✅/

function texts(airspace: AirspaceResult | null) {
  const d = describeAirspace(airspace)
  return `${d.icon} ${d.title} ${d.summary}`
}

describe("fetchAirspace", () => {
  afterEach(() => vi.unstubAllGlobals())

  const viaRoute = (url: string) => GET(new Request(`http://localhost${url}`))

  it("returns the real result for a location in range", async () => {
    vi.stubGlobal("fetch", viaRoute)
    expect((await fetchAirspace(23.47, 120.95))?.status).toBe("NoneFound")
  })

  it.each([
    ["coordinates out of range", viaRoute],
    ["server error", async () => new Response('{"error":"x"}', { status: 500 })],
    ["non-JSON body", async () => new Response("<html>", { status: 200 })],
    ["network failure", async () => { throw new TypeError("offline") }],
  ])("draws no conclusion on %s", async (_name, fetchImpl) => {
    vi.stubGlobal("fetch", fetchImpl)
    const result = await fetchAirspace(0, 0)
    expect(result).toBeNull()
    expect(describeAirspace(result).summary).toBe(`❔ ${AIRSPACE_UNKNOWN}`)
  })
})

describe("describeAirspace", () => {
  it("does not clear a location that only misses the static list", () => {
    // 玉山國家公園、基隆港：清單沒有，不能說可以作業
    for (const [lat, lng] of [[23.47, 120.95], [25.15, 121.75]]) {
      const result = queryAirspaceByCoords(lat, lng)
      expect(texts(result)).not.toMatch(FORBIDDEN)
    }
    const yushan = queryAirspaceByCoords(23.47, 120.95)
    expect(yushan.status).toBe("NoneFound")
    expect(describeAirspace(yushan).title).toBe(AIRSPACE_NONE_FOUND)
  })

  it("draws no conclusion when there is no usable result", () => {
    const broken = [
      null,
      { error: "Coordinates outside Taiwan bounds" },
      { status: "OK", admin_days_added: 0 },
      {},
    ] as unknown as (AirspaceResult | null)[]
    for (const airspace of broken) {
      expect(describeAirspace(airspace).title).toBe(AIRSPACE_UNKNOWN)
      expect(texts(airspace)).not.toMatch(FORBIDDEN)
    }
  })

  it("keeps the no-fly and permit results", () => {
    expect(describeAirspace(queryAirspaceByCoords(25.0782, 121.2327)).summary).toBe("🚫 禁飛區")
    const songshan = describeAirspace(queryAirspaceByCoords(25.0698, 121.5516))
    expect(songshan.summary).toBe("⚠️ 需申請許可")
    expect(songshan.title).toBe(PERMIT_TITLE)
  })

  it("uses the CAA filing deadline and wording for every permit airport", () => {
    const permits = TAIWAN_AIRSPACE_ZONES.filter((z) => z.status === "NeedPermit")
    expect(permits).toHaveLength(10)
    for (const zone of permits) {
      const result = queryAirspaceByCoords(zone.lat, zone.lng)
      expect(describeAirspace(result).title).toBe(PERMIT_TITLE)
      expect(result.reason).toContain("須向民航局提出遙控無人機活動申請，核准後才能作業")
      expect(result.reason).not.toMatch(/LAANC|CAA/)
    }
  })
})
