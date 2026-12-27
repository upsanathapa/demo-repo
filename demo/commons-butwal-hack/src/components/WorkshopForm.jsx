import { useState } from 'react'
import { t } from '../lib/i18n'
import { workshopInputToISO } from '../lib/workshops'

export default function WorkshopForm({ workshop, onSubmit, onCancel, saving }) {
  const [title, setTitle] = useState(workshop.title || '')
  const [details, setDetails] = useState(workshop.details || '')
  const [locationName, setLocationName] = useState(workshop.location_name || '')
  const [startsAt, setStartsAt] = useState(workshop.starts_at || '')
  const [endsAt, setEndsAt] = useState(workshop.ends_at || '')
  const [dateError, setDateError] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    const start = workshopInputToISO(startsAt)
    const end = workshopInputToISO(endsAt)
    if (!start || !end || new Date(end) <= new Date(start)) {
      setDateError(true)
      return
    }

    setDateError(false)
    onSubmit({
      ...workshop,
      title: title.trim(),
      details: details.trim(),
      location_name: locationName.trim(),
      starts_at: start,
      ends_at: end,
    })
  }

  return (
    <form className="report workshop-form" onSubmit={handleSubmit}>
      <div className="report-head">
        <h2>{t(workshop.id ? 'workshop_edit' : 'workshop_add')}</h2>
        <button type="button" className="icon-btn" onClick={onCancel} aria-label={t('form_cancel')}>
          ×
        </button>
      </div>

      <label className="label" htmlFor="workshop-title">{t('workshop_title')}</label>
      <input
        id="workshop-title"
        className="input"
        value={title}
        maxLength={160}
        required
        onChange={(event) => setTitle(event.target.value)}
      />

      <label className="label" htmlFor="workshop-details">{t('workshop_details')}</label>
      <textarea
        id="workshop-details"
        className="input"
        value={details}
        rows={3}
        required
        onChange={(event) => setDetails(event.target.value)}
      />

      <label className="label" htmlFor="workshop-location">{t('workshop_location')}</label>
      <input
        id="workshop-location"
        className="input"
        value={locationName}
        maxLength={180}
        required
        onChange={(event) => setLocationName(event.target.value)}
      />

      <label className="label" htmlFor="workshop-start">{t('workshop_start')}</label>
      <input
        id="workshop-start"
        className="input"
        type="datetime-local"
        value={startsAt}
        required
        onChange={(event) => setStartsAt(event.target.value)}
      />

      <label className="label" htmlFor="workshop-end">{t('workshop_end')}</label>
      <input
        id="workshop-end"
        className="input"
        type="datetime-local"
        value={endsAt}
        required
        onChange={(event) => setEndsAt(event.target.value)}
      />

      <p className="workshop-time-zone">{t('workshop_timezone')}</p>
      {dateError && <p className="workshop-date-error" role="alert">{t('workshop_end_error')}</p>}

      <div className="report-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          {t('form_cancel')}
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving || !title.trim() || !details.trim() || !locationName.trim()}
        >
          {saving
            ? t('workshop_saving')
            : t(workshop.id ? 'workshop_save' : 'workshop_add')}
        </button>
      </div>
    </form>
  )
}
