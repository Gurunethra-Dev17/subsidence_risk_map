import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'

const horizonYears = 10
const playbackDurationMs = 12_000

function formatDisplacement(value: number) {
  const rounded = Math.abs(value) < 0.05 ? 0 : value
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} mm`
}

export default function GroundMotionScenario({ rate }: { rate: number | null | undefined }) {
  const [years, setYears] = useState(0)
  const [playing, setPlaying] = useState(false)
  const startYear = useRef(0)
  const displacement = rate == null ? null : rate * years
  const groundY = displacement == null ? 92 : Math.min(138, Math.max(46, 92 - displacement * 0.36))

  useEffect(() => {
    if (!playing || rate == null) return
    let frame = 0
    let elapsed = startYear.current / horizonYears * playbackDurationMs
    let previous = performance.now()
    const advance = (now: number) => {
      elapsed += now - previous
      previous = now
      const next = Math.min(horizonYears, elapsed * horizonYears / playbackDurationMs)
      setYears(next)
      if (next >= horizonYears) { setPlaying(false); return }
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [playing, rate])

  const reset = () => { setPlaying(false); startYear.current = 0; setYears(0) }
  const status = displacement == null
    ? 'Vertical movement unavailable for this ward.'
    : displacement < 0 ? 'Downward movement under the constant-rate scenario.'
      : displacement > 0 ? 'Upward movement under the constant-rate scenario.'
        : 'No vertical change at the selected time.'

  return (
    <section className="scenario-card" aria-labelledby="scenario-title">
      <div className="scenario-header">
        <div>
          <span className="eyebrow">Constant-rate illustration</span>
          <h3 id="scenario-title">Vertical movement scenario</h3>
        </div>
        <span className="scenario-horizon">0–10 years</span>
      </div>
      {displacement == null ? (
        <div className="scenario-unavailable" role="status">
          <span>Unavailable</span>
          <p>No usable ward-median vertical rate is published. Priority score is not used to estimate movement.</p>
        </div>
      ) : (
        <>
          <div className="scenario-visual" role="img" aria-label={`${status} ${formatDisplacement(displacement)} at year ${years.toFixed(1)}`}>
            <svg viewBox="0 0 520 168" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <defs>
                <pattern id="scenario-grid" width="26" height="26" patternUnits="userSpaceOnUse">
                  <path d="M 26 0 L 0 0 0 26" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="520" height="168" fill="url(#scenario-grid)" />
              <path d="M36 94 H484" className="scenario-reference" />
              <g transform={`translate(0 ${groundY - 94})`} className="scenario-buildings" aria-hidden="true">
                <path d="M246 94V63H294V94ZM304 94V43H362V94ZM372 94V57H418V94Z" />
                <path d="M255 72H264V81H255ZM275 72H284V81H275ZM315 54H325V64H315ZM341 54H351V64H341ZM315 72H325V82H315ZM341 72H351V82H341ZM380 67H389V76H380ZM401 67H410V76H401Z" className="scenario-building-windows" />
              </g>
              <path d={`M36 ${groundY} C150 ${groundY + 3} 330 ${groundY - 2} 484 ${groundY}`} className="scenario-ground" />
              <path d={`M106 94 V${groundY}`} className="scenario-measure" />
              <circle cx="106" cy="94" r="4" className="scenario-reference-dot" />
              <circle cx="106" cy={groundY} r="5" className="scenario-ground-dot" />
              <text x="38" y="25" className="scenario-axis-label">Reference position</text>
              <text x="38" y="154" className="scenario-axis-label">Illustrative ground and building position</text>
              <text x="418" y="25" className="scenario-axis-label">{years.toFixed(1)} years</text>
            </svg>
          </div>
          <div className="scenario-readout">
            <div><span>Source rate</span><strong>{rate == null ? 'Unavailable' : rate.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' mm/yr'}</strong></div>
            <div><span>Scenario movement</span><strong data-direction={displacement < 0 ? 'down' : displacement > 0 ? 'up' : 'steady'}>{formatDisplacement(displacement)}</strong></div>
            <span className="scenario-direction">{status}</span>
          </div>
          <label className="scenario-timeline">
            <span>Year <strong>{years.toFixed(1)}</strong></span>
            <input aria-label="Scenario timeline in years" type="range" min="0" max={horizonYears} step="0.1" value={years}
              onChange={(event) => { setPlaying(false); setYears(Number(event.target.value)) }} />
            <span>10</span>
          </label>
          <div className="scenario-actions">
            <button type="button" className="secondary-button" onClick={() => {
              if (playing) setPlaying(false)
              else { startYear.current = years >= horizonYears ? 0 : years; if (years >= horizonYears) setYears(0); setPlaying(true) }
            }}>
              {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Pause' : years >= horizonYears ? 'Replay' : 'Play'}
            </button>
            <button type="button" className="text-button scenario-reset" onClick={reset}><RotateCcw size={14} /> Reset</button>
            <span>Vertical exaggeration: 10× · schematic</span>
          </div>
          <p className="scenario-caveat">Uses the ward’s signed median vertical-motion rate × elapsed years. The generic building silhouettes move with the schematic ground line; they are not measured buildings. Negative is downward; positive is upward. Constant-rate illustration only—not a forecast, collapse prediction, or building-specific movement estimate.</p>
        </>
      )}
    </section>
  )
}
