import type { AirspaceResult } from "@/lib/types"

export const AIRSPACE_NONE_FOUND = "未發現已知機場管制，仍須以民航局圖資確認"
export const AIRSPACE_UNKNOWN = "無法判定空域狀態，須以民航局圖資確認"

export interface AirspaceDisplay {
  icon: string
  /** Step 1 狀態框 */
  title: string
  /** Step 3 報價單「空域」欄 */
  summary: string
  boxClass: string
}

const NEUTRAL_BOX = "bg-zinc-50 border-zinc-200"

// 等太久就當查不到，免得「下一步」一直不能按
const AIRSPACE_TIMEOUT_MS = 10_000

/** 查詢失敗回傳 null，畫面顯示無法判定，不沿用前一個位置的結果 */
export async function fetchAirspace(lat: number, lng: number): Promise<AirspaceResult | null> {
  try {
    const res = await fetch(`/api/airspace/query?lat=${lat}&lng=${lng}`, {
      signal: AbortSignal.timeout(AIRSPACE_TIMEOUT_MS),
    })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

// 靜態清單沒有國家公園、商港等範圍，所以沒碰到不等於可以作業；認不得的結果一律當成無法判定。
export function describeAirspace(airspace: AirspaceResult | null | undefined): AirspaceDisplay {
  switch (airspace?.status) {
    case "NoFly":
      return { icon: "🚫", title: "禁飛區 — 無法作業", summary: "🚫 禁飛區", boxClass: "bg-red-50 border-red-200" }
    // 期限依民航局常見問題第 17 題與遙控無人機管理規則第 31 條
    case "NeedPermit":
      return {
        icon: "⚠️",
        title: "需申請空域許可（須於作業 15 日前提出；含軍方禁止區域為 30 日前）",
        summary: "⚠️ 需申請許可",
        boxClass: "bg-yellow-50 border-yellow-200",
      }
    case "NoneFound":
      return { icon: "ℹ️", title: AIRSPACE_NONE_FOUND, summary: `ℹ️ ${AIRSPACE_NONE_FOUND}`, boxClass: NEUTRAL_BOX }
    default:
      return { icon: "❔", title: AIRSPACE_UNKNOWN, summary: `❔ ${AIRSPACE_UNKNOWN}`, boxClass: NEUTRAL_BOX }
  }
}
