import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Download, Printer } from 'lucide-react'
import { getDataService, isSyntheticDataset } from '../api/service'
import type { Ward } from '../api/service'
import type { components } from '../../types/openapi'
import { config } from '../config'
import { flagLabels, rankRange, scoreBand } from '../wardMetrics'
import WardMiniMap from './WardMiniMap'

type Api = components['schemas']
type Pdf = { status: 'loading' | 'fallback' } | { status: 'ready'; url: string }
const metric = (value: number | null | undefined, unit = '') =>
  value == null ? 'Unavailable' : value.toLocaleString('en-IN', { maximumSignificantDigits: 6 }) + unit

export default function InspectionBrief({ ward, meta }: {
  ward: Ward
  meta?: Api['MetaResponse']
}) {
  const [pdf, setPdf] = useState<Pdf>({ status: config.mock || config.internal ? 'fallback' : 'loading' })
  const [cellCollection, setCellCollection] = useState<Api['CellFeatureCollection'] | 'unavailable' | null>(null)
  const [showAllCells, setShowAllCells] = useState(false)
  const range = rankRange(ward)
  const priority = scoreBand(ward.status, ward.score)
  const cells = useMemo(() => cellCollection && cellCollection !== 'unavailable'
    ? cellCollection.features.map((feature) => feature.properties)
      .filter((cell) => cell.suppressed === false && cell.cell_rank_in_ward != null && cell.cell_score != null)
      .sort((a, b) => (a.cell_rank_in_ward ?? 0) - (b.cell_rank_in_ward ?? 0))
    : [], [cellCollection])

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined
    void getDataService().then(async (service) => {
      const cellsRequest = service.getWardCells(ward.ward_id, controller.signal).then((collection) => {
        if (!controller.signal.aborted) setCellCollection(collection)
      }).catch(() => { if (!controller.signal.aborted) setCellCollection('unavailable') })
      if (config.mock || config.internal) { await cellsRequest; return }
      try {
        const blob = await service.getWardBrief(ward.ward_id, controller.signal)
        if (controller.signal.aborted) return
        if (!blob.size || await blob.slice(0, 5).text() !== '%PDF-') {
          setPdf({ status: 'fallback' })
          return
        }
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setPdf({ status: 'ready', url: objectUrl })
      } catch {
        if (!controller.signal.aborted) setPdf({ status: 'fallback' })
      }
      await cellsRequest
    }).catch(() => {
      if (!controller.signal.aborted) { setPdf({ status: 'fallback' }); setCellCollection('unavailable') }
    })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [ward.ward_id])

  const allCells = cellCollection && cellCollection !== 'unavailable' ? cellCollection.features : []
  const suppressedCount = allCells.filter((feature) => feature.properties.suppressed === true).length
  const visibleCells = showAllCells ? cells : cells.slice(0, 10)

  return (
    <section className="panel brief-view" aria-label="Ward inspection brief">
      <div className="brief-toolbar">
        <span role="status">{config.mock ? 'Synthetic mock · print preview' : pdf.status === 'ready' ? 'API PDF available' : pdf.status === 'loading' ? 'Checking for API PDF…' : 'API PDF unavailable · browser print fallback'}</span>
        {pdf.status === 'ready' && <a className="primary-button" href={pdf.url} download={`ward-${ward.ward_id}-inspection.pdf`}><Download size={15} /> Download PDF</a>}
        <button type="button" className="secondary-button" disabled={cellCollection === null} onClick={() => window.print()}><Printer size={15} /> Print / Save as PDF</button>
      </div>
      {pdf.status === 'ready' && <details className="pdf-preview"><summary>Preview API PDF</summary>
        <object data={pdf.url} type="application/pdf" aria-label="Ward inspection brief PDF"><a href={pdf.url} target="_blank" rel="noreferrer">Open API PDF</a></object>
      </details>}
      <article className="brief-paper">
        <header className="brief-title">
          <div><span className="brief-kicker">Field review · Delhi ward</span>
            <h2>{ward.ward_name}</h2>
            <p>{ward.ward_id} · {meta?.city ?? 'City unavailable'} · {config.e9 ? 'Authorized internal preview' : config.internal ? 'Delhi candidate preview' : isSyntheticDataset(meta) ? 'Synthetic demonstration' : 'Public ward summary'}</p>
          </div>
          <span className={`brief-priority brief-priority-${priority.id}`}>{priority.label}</span>
        </header>
        <dl className="brief-metrics">
          <div><dt>Inspection Index</dt><dd>{metric(ward.score, '/100')}</dd></div>
          <div><dt>City rank</dt><dd>{metric(ward.rank)}</dd></div>
          <div><dt>Rank sensitivity</dt><dd>{range?.label ?? 'Unavailable'}</dd></div>
          <div><dt>Building coverage</dt><dd>{metric(ward.coverage_pct, '%')}</dd></div>
        </dl>
        <div className="brief-overview-grid">
          <WardMiniMap wardId={ward.ward_id} wardName={ward.ward_name} />
          <section className="brief-overview" aria-labelledby="brief-overview-title">
            <h3 id="brief-overview-title">Ward overview</h3>
            <dl>
              <div><dt>Buildings with data</dt><dd>{metric(ward.n_buildings_with_data)} / {metric(ward.n_buildings)}</dd></div>
              <div><dt>Scored grid cells</dt><dd>{cellCollection === null ? 'Loading…' : cellCollection === 'unavailable' ? 'Unavailable' : metric(cells.length)}</dd></div>
              <div><dt>Suppressed cells</dt><dd>{cellCollection === null ? 'Loading…' : cellCollection === 'unavailable' ? 'Unavailable' : metric(suppressedCount)}</dd></div>
              <div><dt>Median vertical motion</dt><dd>{metric(ward.vlm_median_mm_yr, ' mm/yr')}</dd></div>
            </dl>
          </section>
        </div>
        <section className="brief-section">
          <h3>Indicators and evidence</h3>
          <dl className="brief-indicators">
            <div><dt>Share sinking at least 4 mm/yr</dt><dd>{metric(ward.share_sinking_gt4 == null ? null : ward.share_sinking_gt4 * 100, '%')}</dd></div>
            <div><dt>90th percentile distortion</dt><dd>{ward.beta_p90_ratio_horizon ?? metric(ward.beta_p90_horizon)}</dd></div>
            <div><dt>Building exposure</dt><dd>{metric(ward.n_buildings)}</dd></div>
            <div><dt>Groundwater extraction</dt><dd>{metric(ward.gw_stage_pct, '%')}</dd></div>
          </dl>
          <div className="brief-coverage-note">
            <strong>Coverage and uncertainty</strong>
            <p>{metric(ward.coverage_pct, '%')} coverage ({metric(ward.n_buildings_with_data)} of {metric(ward.n_buildings)} buildings). {range
              ? 'The rank range is the 5th–95th percentile under indicator-weight variation.'
              : 'A rank sensitivity range is unavailable.'}
              {ward.status === 'insufficient_data' && ' Coverage is insufficient for a ward score or rank.'}</p>
            <p>{ward.flags.length ? ward.flags.map((flag) => flagLabels[flag] ?? flag).join(' · ') : 'No data-quality flags reported.'}</p>
          </div>
        </section>
        <section className="brief-section brief-cells">
          <div className="brief-cell-heading">
            <div><h3>Priority grid cells</h3><p>Top 10 shown by default · small-sample cells stay suppressed.</p></div>
            {cells.length > 10 && <button type="button" className="secondary-button" aria-expanded={showAllCells}
              onClick={() => setShowAllCells((value) => !value)}><ChevronDown size={15} />{showAllCells ? 'Show top 10' : `View all ${cells.length}`}</button>}
          </div>
          {cells.length > 0 ? <div className="brief-cell-table"><table><thead><tr><th>Rank</th><th>Cell</th><th>Index</th></tr></thead>
            <tbody>{visibleCells.map((cell) => <tr key={cell.cell_id}><td>{cell.cell_rank_in_ward}</td><th scope="row">{cell.cell_id}</th><td>{metric(cell.cell_score, '/100')}</td></tr>)}</tbody>
          </table></div> : <p>{cellCollection === null ? 'Loading cell evidence…' : cellCollection === 'unavailable' ? 'Cell evidence unavailable.' : 'No publishable ranked cells in this ward.'}</p>}
        </section>
        <footer className="brief-footer">
          <strong>Interpretation</strong>
          <p>This brief supports area inspection prioritization. It does not certify a building. Motion projections assume constant rates.</p>
          <p>Data vintage {meta?.data_vintage ?? 'unavailable'} · Engine {meta?.engine_version ?? 'unavailable'} · C2 {meta?.contract_versions.C2 ?? 'unavailable'}</p>
          {typeof meta?.params.horizon_years === 'number' && <p>Distortion scenario: {meta.params.horizon_years} years at constant rates. Rank ranges describe sensitivity to indicator weights.</p>}
        </footer>
      </article>
    </section>
  )
}
