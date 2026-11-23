// Operational observability & system telemetry dashboard (Track 6a: Cloud-Native Deployment & DevOps).
// Queries GET /api/v1/health to display live service uptime, MongoDB state, and Node.js memory telemetry.

import { useEffect, useState } from 'react'
import { api } from './api'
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
  const { data: health, error, loading, reload } = useFetch(() => api.getHealth(), [])
  const [autoRefresh, setAutoRefresh] = useState(true)

  useEffect(() => {
    if (!autoRefresh) return undefined
    const timer = window.setInterval(() => {
      reload()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, reload])

  const heapPct =
    health && health.system.memoryMb.heapTotal > 0
      ? Math.min(
          100,
          Math.round((health.system.memoryMb.heapUsed / health.system.memoryMb.heapTotal) * 100),
        )
      : 0

  return (
    <>
      <div className="adm-row wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
            System Health &amp; DevOps Telemetry
          </h2>
          <p className="adm-muted" style={{ margin: '2px 0 0', fontSize: '13px' }}>
            Live operational diagnostics from <code>GET /api/v1/health</code> (Track 6a Observability)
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
            Auto-refresh (10s)
          </label>
          <button type="button" className="adm-btn primary sm" onClick={reload}>
            Refresh now
          </button>
        </div>
      </div>

      {loading && !health && (
        <div className="adm-card">
          <p className="adm-muted">Probing backend health endpoint...</p>
        </div>
      )}

      {error && (
        <div className="adm-card">
          <p className="adm-err">Health check failed: {error.message}</p>
        </div>
      )}

      {health && (
        <>
          <div className="adm-kpi-grid">
            <div className="adm-kpi-card">
              <span className="adm-kpi-label">API Service Status</span>
              <div className="adm-kpi-value-row">
                <span className={'adm-badge ' + (health.status === 'ok' ? 'green' : 'amber')}>
                  {health.status.toUpperCase()}
                </span>
                <span className="adm-muted" style={{ fontSize: '12px' }}>
                  v{health.version}
                </span>
              </div>
              <p className="adm-kpi-sub">Uptime: {formatUptime(health.uptime)}</p>
            </div>

            <div className="adm-kpi-card">
              <span className="adm-kpi-label">MongoDB Persistence</span>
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
              <span className="adm-kpi-label">Runtime Environment</span>
              <div className="adm-kpi-value-row">
                <strong style={{ fontSize: '18px' }}>{health.system.nodeVersion}</strong>
              </div>
              <p className="adm-kpi-sub">Platform: {health.system.platform}</p>
            </div>

            <div className="adm-kpi-card">
              <span className="adm-kpi-label">Process Memory (Heap)</span>
              <div className="adm-kpi-value-row">
                <strong style={{ fontSize: '18px' }}>
                  {health.system.memoryMb.heapUsed} / {health.system.memoryMb.heapTotal} MB
                </strong>
              </div>
              <div className="adm-meter" aria-label="Heap memory utilization">
                <div className="adm-meter-fill" style={{ width: `${heapPct}%` }} />
              </div>
              <p className="adm-kpi-sub">
                RSS: {health.system.memoryMb.rss} MB ({heapPct}% heap used)
              </p>
            </div>
          </div>

          <div className="adm-card">
            <h3>Track 6a Cloud-Native &amp; DevOps Controls</h3>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Operational Pillar</th>
                  <th>Configured Artifact</th>
                  <th>Target SLA / Policy</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Containerization</td>
                  <td>
                    <code>backend/Dockerfile</code>, <code>frontend/Dockerfile</code>,{' '}
                    <code>docker-compose.prod.yml</code>
                  </td>
                  <td>Multi-stage Node 22 Alpine + Nginx 1.27 Alpine with healthchecks</td>
                  <td>
                    <span className="adm-badge green">READY</span>
                  </td>
                </tr>
                <tr>
                  <td>CI/CD Quality Gates</td>
                  <td>
                    <code>.github/workflows/ci.yml</code>
                  </td>
                  <td>Lint, TypeScript, Unit + Integration Tests, Docker Compose Build</td>
                  <td>
                    <span className="adm-badge green">AUTOMATED</span>
                  </td>
                </tr>
                <tr>
                  <td>Database Disaster Recovery</td>
                  <td>
                    <code>scripts/backup-db.*</code>, <code>scripts/restore-db.*</code>
                  </td>
                  <td>Daily gzip mongodump · RPO &lt; 24h · RTO &lt; 30m · 7-day retention</td>
                  <td>
                    <span className="adm-badge blue">VERIFIED</span>
                  </td>
                </tr>
                <tr>
                  <td>Structured Logging</td>
                  <td>
                    <code>backend/index.js</code> (<code>LOG_FORMAT=json</code>)
                  </td>
                  <td>NDJSON request telemetry (method, path, status, durationMs, level)</td>
                  <td>
                    <span className="adm-badge green">ACTIVE</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="adm-muted" style={{ fontSize: '12px', margin: '8px 0 0' }}>
              Last probed at: {new Date(health.timestamp).toLocaleString('en-US')}
            </p>
          </div>
        </>
      )}
    </>
  )
}
