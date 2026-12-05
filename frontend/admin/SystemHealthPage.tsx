import { locale, useTranslation } from '../src/lib/preferences';
// Operational observability & system telemetry dashboard (Track 6a: Cloud-Native Deployment & DevOps).
// Queries GET /api/v1/health to display live service uptime, MongoDB state, and Node.js memory telemetry.

import { useEffect, useState } from 'react'
import { api, isMockMode, sendRequest } from './api'
import { useFetch } from './useFetch'

function formatUptime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(sec / 3600)
  const minutes = Math.floor((sec % 3600) / 60)
  const seconds = sec % 60
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

export default function SystemHealthPage() {
  const t = useTranslation();
  const { data: health, error, loading, reload } = useFetch(() => api.getHealth(), [])
  const backup = useFetch(() => isMockMode ? Promise.resolve({ latest: null }) :
    sendRequest<{latest: {createdAt:string; bytes:number} | null}>('GET', '/admin/backup-status'), [])
  const [autoRefresh, setAutoRefresh] = useState(true)

  useEffect(() => {
    if (!autoRefresh) return undefined
    const timer = window.setInterval(() => {
      reload()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, reload])

  const heapPct =
    health && (health.system.memoryMb.heapLimit ?? health.system.memoryMb.heapTotal) > 0
      ? Math.min(
          100,
          Math.round((health.system.memoryMb.heapUsed / (health.system.memoryMb.heapLimit ?? health.system.memoryMb.heapTotal)) * 100),
        )
      : 0

  return (
    <>
      <div className="adm-row wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
            {t("System Health & DevOps Telemetry")}
          </h2>
          <p className="adm-muted" style={{ margin: '2px 0 0', fontSize: '13px' }}>
            {t("Live operational diagnostics from")} <code>GET /api/v1/health</code> {t("(Track 6a Observability)")}
          </p>
        </div>

        <div className="adm-row" style={{ marginTop: 0 }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(event) => setAutoRefresh(event.target.checked)}
            />
            {t("Auto-refresh (10s)")}
          </label>
          <button type="button" className="adm-btn primary sm" onClick={reload}>
            {t("Refresh now")}
          </button>
        </div>
      </div>

      {loading && !health && (
        <div className="adm-card">
          <p className="adm-muted">{t("Probing backend health endpoint...")}</p>
        </div>
      )}

      {error && (
        <div className="adm-card">
          <p className="adm-err">{t("Health check failed:")} {t(error.message)}</p>
        </div>
      )}

      {health && (
        <>
          <div className="adm-kpi-grid">
            <div className="adm-kpi-card">
              <span className="adm-kpi-label">{t("API Service Status")}</span>
              <div className="adm-kpi-value-row">
                <span className={'adm-badge ' + (health.status === 'ok' ? 'green' : 'amber')}>
                  {health.status.toUpperCase()}
                </span>
                <span className="adm-muted" style={{ fontSize: '12px' }}>
                  v{health.version}
                </span>
              </div>
              <p className="adm-kpi-sub">{t("Uptime:")} {formatUptime(health.uptime)}</p>
            </div>

            <div className="adm-kpi-card">
              <span className="adm-kpi-label">{t("MongoDB Persistence")}</span>
              <div className="adm-kpi-value-row">
                <span
                  className={
                    'adm-badge ' + (health.database.status === 'connected' ? 'green' : 'red')
                  }
                >
                  {health.database.status.toUpperCase()}
                </span>
              </div>
              <p className="adm-kpi-sub">
                {health.database.host} / <strong>{health.database.name}</strong>
              </p>
            </div>

            <div className="adm-kpi-card">
              <span className="adm-kpi-label">{t("Runtime Environment")}</span>
              <div className="adm-kpi-value-row">
                <strong style={{ fontSize: '18px' }}>{health.system.nodeVersion}</strong>
              </div>
              <p className="adm-kpi-sub">{t("Platform:")} {health.system.platform}</p>
            </div>

            <div className="adm-kpi-card">
              <span className="adm-kpi-label">{t("Process Memory (Heap)")}</span>
              <div className="adm-kpi-value-row">
                <strong style={{ fontSize: '18px' }}>
                  {health.system.memoryMb.heapUsed} / {(health.system.memoryMb.heapLimit ?? health.system.memoryMb.heapTotal)} MB
                </strong>
              </div>
              <div className="adm-meter" aria-label={t("Heap memory utilization")}>
                <div className="adm-meter-fill" style={{ width: `${heapPct}%` }} />
              </div>
              <p className="adm-kpi-sub">
                RSS: {health.system.memoryMb.rss} MB ({heapPct}{t("% heap used)")}
              </p>
            </div>
          </div>

          <div className="adm-card">
            <h3>{t("Running service")}</h3>
            <p>{t('Latest local backup')} · {backup.error ? t('Unable to read backup status') : backup.loading ? t('Loading…') :
              backup.data?.latest ? new Date(backup.data.latest.createdAt).toLocaleString(locale()) : t('No completed backup found for this database')}</p>
            <p>{t("Build version")} · {health.buildVersion || health.version}</p>
            <p className="adm-muted" style={{ fontSize: '12px', margin: '8px 0 0' }}>
              {t("Last probed at:")} {new Date(health.timestamp).toLocaleString(locale())}
            </p>
          </div>
        </>
      )}
    </>
  )
}
