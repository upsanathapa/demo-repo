import { useEffect, useState } from 'react'
import LanguageToggle from './LanguageToggle'
import {
  createNotice,
  deleteNotice,
  fetchNotices,
  reviewNotice,
  updateNotice,
} from '../lib/api'
import { t } from '../lib/i18n'

function httpsUrl(value) {
  if (!value) return null

  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function formatNoticeDate(value, lang) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(lang === 'ne' ? 'ne-NP' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function NoticeForm({
  draft,
  updateDraft,
  onSubmit,
  saving,
  editingId,
  resetEditor,
  publicSubmission = false,
}) {
  return (
    <form className="notice-form" onSubmit={onSubmit}>
      <label htmlFor="notice-title">{t('notice_title_label')}</label>
      <input
        id="notice-title"
        className="input"
        value={draft.title}
        maxLength={160}
        required
        onChange={(event) => updateDraft('title', event.target.value)}
      />
      <label htmlFor="notice-body">{t('notice_details_label')}</label>
      <textarea
        id="notice-body"
        className="input"
        value={draft.body}
        rows={5}
        required
        onChange={(event) => updateDraft('body', event.target.value)}
      />
      <label htmlFor="notice-source">{t('notice_source_label')}</label>
      <input
        id="notice-source"
        className="input"
        type="url"
        value={draft.source_url}
        placeholder="https://"
        onChange={(event) => updateDraft('source_url', event.target.value)}
      />
      <div className="notice-form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving
            ? t('notice_saving')
            : editingId
              ? t('notice_update_button')
              : t(publicSubmission ? 'notice_submit_button' : 'notice_add_button')}
        </button>
        {editingId && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={resetEditor}
            disabled={saving}
          >
            {t('notice_cancel')}
          </button>
        )}
      </div>
    </form>
  )
}

export default function Notices({
  screen,
  onScreenChange,
  lang,
  onLangChange,
  user,
  admin,
  adminLoading,
  adminCheckError,
  onAdminLogin,
  onAdminLogout,
}) {
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({ title: '', body: '', source_url: '' })
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    setFeedback(null)
  }, [screen])

  useEffect(() => {
    if (
      screen !== 'notice-view' &&
      !(screen === 'notice-admin' && admin)
    ) return

    let active = true
    setLoading(true)
    fetchNotices({ includePending: screen === 'notice-admin' && admin })
      .then((data) => {
        if (active) setNotices(data)
      })
      .catch((error) => {
        console.error('Could not load notices:', error)
        if (active) setFeedback({ type: 'error', key: 'notice_load_error' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [screen, admin])

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function resetEditor() {
    setEditingId(null)
    setDraft({ title: '', body: '', source_url: '' })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (saving) return

    const title = draft.title.trim()
    const body = draft.body.trim()
    const source = draft.source_url.trim()
    if (!title || !body) {
      setFeedback({ type: 'error', key: 'notice_required_error' })
      return
    }

    const sourceUrl = source ? httpsUrl(source) : null
    if (source && !sourceUrl) {
      setFeedback({ type: 'error', key: 'notice_https_error' })
      return
    }

    const publicSubmission = screen === 'notice-submit'
    const notice = { title, body, source_url: sourceUrl }
    if (!editingId) {
      notice.status = publicSubmission ? 'pending' : 'approved'
    }

    setSaving(true)
    setFeedback(null)
    try {
      if (editingId) {
        await updateNotice(editingId, notice)
        setFeedback({ type: 'success', key: 'notice_update_success' })
      } else {
        await createNotice(notice)
        setFeedback({
          type: 'success',
          key: publicSubmission ? 'notice_submit_success' : 'notice_add_success',
        })
      }
      resetEditor()
    } catch (error) {
      console.error('Could not save notice:', error)
      setFeedback({
        type: 'error',
        key: editingId ? 'notice_update_error' : 'notice_add_error',
      })
      return
    } finally {
      setSaving(false)
    }

    try {
      setNotices(
        await fetchNotices({
          includePending: screen === 'notice-admin' && admin,
        }),
      )
    } catch (error) {
      console.error('Notice saved, but the list could not be refreshed:', error)
      setFeedback({ type: 'error', key: 'notice_refresh_error' })
    } finally {
      setSaving(false)
    }
  }

  async function handleReview(notice, status) {
    setSaving(true)
    setFeedback(null)
    try {
      await reviewNotice(notice.id, status)
      setNotices(await fetchNotices({ includePending: true }))
      setFeedback({
        type: 'success',
        key: status === 'approved' ? 'notice_approve_success' : 'notice_reject_success',
      })
    } catch (error) {
      console.error('Could not review notice:', error)
      setFeedback({
        type: 'error',
        key: status === 'approved' ? 'notice_approve_error' : 'notice_reject_error',
      })
    } finally {
      setSaving(false)
    }
  }

  function startEditing(notice) {
    setEditingId(notice.id)
    setDraft({
      title: notice.title,
      body: notice.body,
      source_url: notice.source_url || '',
    })
    setFeedback(null)
  }

  async function handleDelete(notice) {
    if (!window.confirm(t('notice_delete_confirm'))) return

    try {
      await deleteNotice(notice.id)
      setNotices((current) => current.filter((item) => item.id !== notice.id))
      if (editingId === notice.id) resetEditor()
      setFeedback({ type: 'success', key: 'notice_delete_success' })
    } catch (error) {
      console.error('Could not delete notice:', error)
      setFeedback({ type: 'error', key: 'notice_delete_error' })
    }
  }

  async function handleAdminLogin() {
    setFeedback(null)
    await onAdminLogin()
  }

  async function handleAdminLogout() {
    setFeedback(null)
    try {
      await onAdminLogout()
    } catch (error) {
      console.error('Could not log out:', error)
      setFeedback({ type: 'error', key: 'notice_logout_error' })
    }
  }

  return (
    <main className="notices-screen">
      <header className="notices-header">
        <button
          type="button"
          className="screen-back"
          onClick={() => onScreenChange(screen === 'notices' ? 'home' : 'notices')}
        >
          ← {t('notice_back')}
        </button>
        <h1>{t('notice_title')}</h1>
        <LanguageToggle lang={lang} onChange={onLangChange} />
      </header>

      <section className="notices-content">
        {screen === 'notices' && (
          <div className="notices-menu">
            <button
              type="button"
              className="notice-option-card"
              onClick={() => onScreenChange('notice-view')}
            >
              <span className="notice-option-icon" aria-hidden="true">▤</span>
              <span className="notice-option-title">{t('notice_view_title')}</span>
              <span className="notice-option-copy">{t('notice_view_copy')}</span>
            </button>
            <button
              type="button"
              className="notice-option-card"
              onClick={() => onScreenChange('notice-submit')}
            >
              <span className="notice-option-icon" aria-hidden="true">＋</span>
              <span className="notice-option-title">{t('notice_submit_button')}</span>
              <span className="notice-option-copy">{t('notice_submit_copy')}</span>
            </button>
            <button
              type="button"
              className="notice-option-card"
              onClick={() => onScreenChange(admin ? 'notice-admin' : 'notice-login')}
            >
              <span className="notice-option-icon" aria-hidden="true">⌑</span>
              <span className="notice-option-title">
                {t(admin ? 'notice_dashboard' : 'notice_admin_login')}
              </span>
              <span className="notice-option-copy">
                {t(admin ? 'notice_manage_heading' : 'notice_admin_copy')}
              </span>
            </button>
          </div>
        )}

        {screen === 'notice-view' && (
          <section className="notices-panel">
            <div className="notice-dashboard-heading">
              <h2>{t('notice_view_title')}</h2>
              <div className="notice-heading-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onScreenChange('notice-submit')}
                >
                  {t('notice_submit_button')}
                </button>
                {admin && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onScreenChange('notice-admin')}
                  >
                    {t('notice_dashboard_button')}
                  </button>
                )}
              </div>
            </div>
            {loading ? (
              <p className="notice-empty">{t('notice_loading')}</p>
            ) : notices.length === 0 ? (
              <p className="notice-empty">{t('notice_empty')}</p>
            ) : (
              <div className="notice-list">
                {notices.map((notice) => {
                  const sourceUrl = httpsUrl(notice.source_url)
                  return (
                    <article className="notice-card" key={notice.id}>
                      <h3>{notice.title}</h3>
                      <p className="notice-date">{formatNoticeDate(notice.created_at, lang)}</p>
                      <p className="notice-body">{notice.body}</p>
                      {sourceUrl && (
                        <a href={sourceUrl} target="_blank" rel="noreferrer">
                          {t('notice_source_link')}
                        </a>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {screen === 'notice-submit' && (
          <section className="notices-panel notice-submit-panel">
            <h2>{t('notice_submit_heading')}</h2>
            <p className="notice-submit-copy">{t('notice_submit_copy')}</p>
            <NoticeForm
              draft={draft}
              updateDraft={updateDraft}
              onSubmit={handleSubmit}
              saving={saving}
              editingId={editingId}
              resetEditor={resetEditor}
              publicSubmission
            />
            {feedback && (
              <p className={`notice-feedback notice-feedback-${feedback.type}`} role="status">
                {t(feedback.key)}
              </p>
            )}
          </section>
        )}

        {screen === 'notice-login' && (
          <section className="notices-panel notice-login-panel">
            <h2>{t('notice_admin_login')}</h2>
            <p>{t('notice_login_copy')}</p>
            {adminLoading ? (
              <p className="notice-empty">{t('notice_checking_admin')}</p>
            ) : adminCheckError ? (
              <p className="notice-feedback notice-feedback-error" role="alert">
                {t('notice_admin_check_error')}
              </p>
            ) : user && !admin ? (
              <p className="notice-feedback notice-feedback-error" role="alert">
                {t('notice_not_admin')}
              </p>
            ) : null}
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAdminLogin}
              disabled={adminLoading}
            >
              {t('notice_google_login')}
            </button>
            {feedback && (
              <p className={`notice-feedback notice-feedback-${feedback.type}`} role="status">
                {t(feedback.key)}
              </p>
            )}
          </section>
        )}

        {screen === 'notice-admin' && (
          <section className="notices-panel">
            <div className="notice-dashboard-heading">
              <h2>{t('notice_dashboard')}</h2>
              <button type="button" className="btn btn-ghost" onClick={handleAdminLogout}>
                {t('notice_logout')}
              </button>
            </div>
            {adminLoading ? (
              <p className="notice-empty">{t('notice_checking_admin')}</p>
            ) : !admin ? (
              <p className="notice-feedback notice-feedback-error" role="alert">
                {adminCheckError ? t('notice_admin_check_error') : t('notice_not_admin')}
              </p>
            ) : (
              <>
                <NoticeForm
                  draft={draft}
                  updateDraft={updateDraft}
                  onSubmit={handleSubmit}
                  saving={saving}
                  editingId={editingId}
                  resetEditor={resetEditor}
                />

                {feedback && (
                  <p className={`notice-feedback notice-feedback-${feedback.type}`} role="status">
                    {t(feedback.key)}
                  </p>
                )}

                <h3 className="notice-admin-list-title">{t('notice_manage_heading')}</h3>
                {loading ? (
                  <p className="notice-empty">{t('notice_loading')}</p>
                ) : notices.length === 0 ? (
                  <p className="notice-empty">{t('notice_empty')}</p>
                ) : (
                  <div className="notice-list">
                    {notices.map((notice) => (
                      <article className="notice-card" key={notice.id}>
                        <h3>{notice.title}</h3>
                        <p className="notice-date">{formatNoticeDate(notice.created_at, lang)}</p>
                        <p className={`notice-status notice-status-${notice.status}`}>
                          {t(`notice_status_${notice.status}`)}
                        </p>
                        <p className="notice-body">{notice.body}</p>
                        <div className="notice-actions">
                          {notice.status !== 'approved' && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => handleReview(notice, 'approved')}
                              disabled={saving}
                            >
                              {t('notice_approve')}
                            </button>
                          )}
                          {notice.status === 'pending' && (
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() => handleReview(notice, 'rejected')}
                              disabled={saving}
                            >
                              {t('notice_reject')}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => startEditing(notice)}
                          >
                            {t('notice_edit')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleDelete(notice)}
                          >
                            {t('notice_delete')}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </section>
    </main>
  )
}
