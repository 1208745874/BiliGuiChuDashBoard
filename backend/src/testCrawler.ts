// 一次性更新 db.json：在 backend 目录执行 npx tsx src/testCrawler.ts
// 直接复用 bilibili.ts / classifier.ts / storage.ts 里已有的函数
import 'dotenv/config'

import { fetchRankingVideos, fetchVideoDetail } from './bilibili'
import { classifyVideos } from './classifier'
import { saveToDB } from './storage'
import type { Video } from './types'

async function main(): Promise<void> {
  console.log('开始更新数据...')
  const rankingVideos = await fetchRankingVideos()
  console.log(`排行榜获取成功：${rankingVideos.length} 条，开始获取详情...`)

  const videosWithDetails: Video[] = []
  for (let i = 0; i < rankingVideos.length; i += 4) {
    const batch = rankingVideos.slice(i, i + 4)
    const details = await Promise.all(
      batch.map((video) =>
        fetchVideoDetail(video.id).catch((err: unknown) => {
          console.warn(`详情获取失败：${video.id}`, err instanceof Error ? err.message : err)
          return {}
        }),
      ),
    )
    batch.forEach((video, index) => {
      videosWithDetails.push({ ...video, ...(details[index] ?? {}) })
    })
    if (i + 4 < rankingVideos.length) {
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    console.log(`详情进度：${Math.min(i + 4, rankingVideos.length)}/${rankingVideos.length}`)
  }

  console.log('开始分类...')
  const classified = await classifyVideos(videosWithDetails)
  const lastUpdateTime = await saveToDB(classified)
  console.log(`完成：已写入 db.json，共 ${classified.length} 条`)
  console.log(`lastUpdateTime: ${lastUpdateTime}`)
}

main().catch((err: unknown) => {
  console.error(`执行失败：${err instanceof Error ? err.message : err}`)
  process.exitCode = 1
})
