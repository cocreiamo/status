import type { Env } from './worker/src'
import { MaintenanceConfig, MonitorTarget, PageConfig, WorkerConfig } from './types/config'

// The address of the Google Chat space holds its key, so it is a secret of the Worker
// and not part of this file: that is why the callbacks send the alerts, not `notification`.
const SECONDS_DOWN_BEFORE_ALERT = 120

const alertOnGoogleChat = async (env: Env, text: string) => {
  if (!env.GOOGLE_CHAT_WEBHOOK) return console.log('GOOGLE_CHAT_WEBHOOK is not set: no alert sent')
  const answer = await fetch(env.GOOGLE_CHAT_WEBHOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ text }),
  })
  console.log(`Google Chat answered ${answer.status}`)
}

const site = (id: string, name: string, url: string) => ({
  id,
  name,
  method: 'GET',
  target: url,
  statusPageLink: url,
  expectedCodes: [200],
  // A page cut short by an error also answers 200.
  responseKeyword: '</html>',
  timeout: 10000,
  headers: { 'User-Agent': 'UptimeFlare' },
})

const pageConfig: PageConfig = {
  title: 'Cocreiamo status',
  links: [{ link: 'https://cocreiamo.com', label: 'cocreiamo.com' }],
}

const workerConfig: WorkerConfig = {
  monitors: [
    site('cocreiamo-www', 'cocreiamo.com', 'https://cocreiamo.com/'),
    site('iambilotta-www', 'iambilotta.com', 'https://iambilotta.com/'),
    site('saramiodini-wp', 'saramiodini.it', 'https://saramiodini.it/'),
    site('giuliatirrito-wp', 'giuliatirrito.it', 'https://giuliatirrito.it/'),
  ],
  callbacks: {
    // Runs at every check, once a minute, while the site is down: one alert, in the minute the limit is passed.
    onIncident: async (env, monitor: MonitorTarget, start, now, reason) => {
      const down = now - start
      if (down < SECONDS_DOWN_BEFORE_ALERT - 30 || down >= SECONDS_DOWN_BEFORE_ALERT + 30) return
      await alertOnGoogleChat(
        env,
        `🔴 ${monitor.name} is down: ${reason}\nhttps://status.cocreiamo.com`
      )
    },
    onStatusChange: async (env, monitor: MonitorTarget, isUp, start, now) => {
      if (!isUp || now - start < SECONDS_DOWN_BEFORE_ALERT - 30) return
      await alertOnGoogleChat(
        env,
        `🟢 ${monitor.name} is up again after ${Math.round((now - start) / 60)} minutes`
      )
    },
  },
}

const maintenances: MaintenanceConfig[] = []

export { maintenances, pageConfig, workerConfig }
