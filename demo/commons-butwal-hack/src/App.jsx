import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  LayersControl,
  Marker,
  Popup,
  Circle,
  CircleMarker,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import ReportForm from './components/ReportForm'
import ReportCard from './components/ReportCard'
import WorkshopForm from './components/WorkshopForm'
import Timeline from './components/Timeline'
import Logo from './components/Logo'
import LanguageToggle from './components/LanguageToggle'
import Notices from './components/Notices'
import ResolutionProofs from './components/ResolutionProofs'
import {
  fetchIssues,
  createIssue,
  confirmIssue,
  castFixVote,
  supabase,
  fetchFlagCounts,
  flagIssue,
  isAdmin,
  setIssueStatus,
  fetchHelpers,
  toggleHelper,
  fetchWorkshops,
  createWorkshop,
  updateWorkshop,
  deleteWorkshop,
} from './lib/api'
import {
  formatWorkshopDateTime,
  workshopDateTimeInput,
} from './lib/workshops'
import { t, catLabel, getLang, setLang } from './lib/i18n'
import { AI_HELP_CONTENT, findAIHelpTopic } from './lib/aiHelp'
import {
  CATEGORY_NAMES,
  categoryInfo,
  displayStatus,
  statusKey,
  isFixed,
  timeAgo,
  daysOpen,
  daysOpenLabel,
  priorityLevel,
  priorityLabel,
  priorityScore,
} from './lib/helpers'

const CENTER = [27.66875, 83.46506]
const NOTICE_AUTH_RETURN_KEY = 'commons_notice_auth_return'

function getInitialScreen() {
  try {
    if (sessionStorage.getItem(NOTICE_AUTH_RETURN_KEY) === 'notice-login') {
      return 'notice-login'
    }
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
  return 'home'
}

function pinIcon(issue) {
  const { color, emoji } = categoryInfo(issue.category)
  return L.divIcon({
    className: 'pin-wrap',
    html: `<div class="pin" style="background:${color}"><span>${emoji}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -30],
  })
}

const pendingIcon = L.divIcon({
  className: 'pending-wrap',
  html: '<div class="pending-pin"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const workshopIcon = L.divIcon({
  className: 'workshop-pin-wrap',
  html: '<span class="workshop-pin" aria-hidden="true">🎓</span>',
  iconSize: [38, 38],
  iconAnchor: [19, 19],
  popupAnchor: [0, -18],
})

function complaintText(issue) {
  return (
    `Issue: ${issue.title}\n` +
    `Category: ${issue.category}\n` +
    `Details: ${issue.description || 'No extra details'}\n` +
    `Location: https://www.openstreetmap.org/?mlat=${issue.lat}&mlon=${issue.lng}#map=19/${issue.lat}/${issue.lng}\n` +
    `Open for ${daysOpen(issue)} day(s). Confirmed by ${issue.confirmations} neighbour(s) on Commons.`
  )
}

function wardBriefing(issues) {
  const top = issues
    .filter((i) => !isFixed(i))
    .sort((a, b) => priorityScore(b) - priorityScore(a))
    .slice(0, 5)
  const lines = top.map(
    (i, n) =>
      `${n + 1}. ${i.title} (${i.category}) - open ${daysOpen(i)} day(s), confirmed by ${i.confirmations} neighbour(s). ` +
      `Location: https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=19/${i.lat}/${i.lng}`
  )
  return (
    `Commons Butwal - neighbourhood briefing\n` +
    `${top.length} open issue(s) need attention, most urgent first:\n\n` +
    `${lines.join('\n')}\n\n` +
    `Reported and confirmed by neighbours: commons-butwal.vercel.app`
  )
}

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng)
    },
  })
  return null
}

function FlyTo({ target }) {
  const map = useMap()

  useEffect(() => {
    if (target) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 17), {
        duration: 0.8,
      })
    }
  }, [target, map])

  return null
}

function ClosePopupWhenReporting({ pending }) {
  const map = useMap()

  useEffect(() => {
    if (pending) map.closePopup()
  }, [pending, map])

  return null
}

function Locator({ tick, onFound, onError }) {
  const map = useMap()

  useMapEvents({
    locationfound(e) {
      onFound({
        lat: e.latlng.lat,
        lng: e.latlng.lng,
        acc: e.accuracy,
      })
    },
    locationerror() {
      onError()
    },
  })

  useEffect(() => {
    if (tick > 0) {
      map.locate({
        setView: true,
        maxZoom: 19,
        enableHighAccuracy: true,
        timeout: 15000,
      })
    }
  }, [tick, map])

  return null
}

function ResizeMapOnShow({ active }) {
  const map = useMap()

  useEffect(() => {
    if (!active) return undefined

    const frame = requestAnimationFrame(() => {
      map.invalidateSize({ pan: false })
    })
    return () => cancelAnimationFrame(frame)
  }, [active, map])

  return null
}

export default function App() {
  const [screen, setScreen] = useState(getInitialScreen)
  const [chatInput, setChatInput] = useState('')
  const [chatMessages, setChatMessages] = useState([])
  const [showAbout, setShowAbout] = useState(false)
  const [lang, setLangState] = useState(getLang)
  const [issues, setIssues] = useState([])
  const [workshops, setWorkshops] = useState([])
  const [workshopsLoading, setWorkshopsLoading] = useState(true)
  const [workshopNow, setWorkshopNow] = useState(0)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(null)
  const [workshopPlacement, setWorkshopPlacement] = useState(false)
  const [movingWorkshopId, setMovingWorkshopId] = useState(null)
  const [workshopDraft, setWorkshopDraft] = useState(null)
  const [workshopSaving, setWorkshopSaving] = useState(false)
  const [category, setCategory] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All Status')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('priority')
  const [tab, setTab] = useState('issues')
  const [target, setTarget] = useState(null)
  const [toast, setToast] = useState(null)
  const [locateTick, setLocateTick] = useState(0)
  const [me, setMe] = useState(null)
  const [user, setUser] = useState(null)
  const [flagCounts, setFlagCounts] = useState({})
  const [helpers, setHelpers] = useState({ counts: {}, mine: {} })
  const [admin, setAdmin] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminCheckError, setAdminCheckError] = useState(false)
  const [showHow, setShowHow] = useState(() => {
    try {
      return !localStorage.getItem('commons_seen_how')
    } catch {
      return false
    }
  })
  const markerRefs = useRef({})
  const workshopMarkerRefs = useRef({})
  const openedFromLink = useRef(false)

  function switchLang(next) {
    setLang(next)
    setLangState(next)
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    try {
      sessionStorage.removeItem(NOTICE_AUTH_RETURN_KEY)
    } catch {
      // Storage may be unavailable in restricted browser contexts.
    }
  }, [])

  // Get the current session and listen for authentication changes
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      loadIssues()
    })

    return () => subscription.unsubscribe()
  }, [])

  // Check whether the logged-in user is an admin
  useEffect(() => {
    let active = true
    if (!user) {
      setAdmin(false)
      setAdminLoading(false)
      setAdminCheckError(false)
      return () => {
        active = false
      }
    }
    setAdminLoading(true)
    setAdminCheckError(false)
    isAdmin()
      .then((value) => {
        if (!active) return
        setAdmin(value)
        if (value) {
          setScreen((current) =>
            current === 'notice-login' ? 'notice-admin' : current
          )
        }
      })
      .catch((error) => {
        console.error('Could not check admin access:', error)
        if (active) {
          setAdmin(false)
          setAdminCheckError(true)
          notify('error', 'notice_admin_check_error')
        }
      })
      .finally(() => {
        if (active) setAdminLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  async function signInWithGoogle(returnToNotices = false) {
    if (returnToNotices) {
      try {
        sessionStorage.setItem(NOTICE_AUTH_RETURN_KEY, 'notice-login')
      } catch (error) {
        console.error('Could not preserve the notice page during sign-in:', error)
        notify('error', 'notice_login_error')
        return
      }
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      if (returnToNotices) {
        sessionStorage.removeItem(NOTICE_AUTH_RETURN_KEY)
      }
      console.error('Google sign-in failed:', error)
      notify('error', 'notice_login_error')
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  async function signOutFromNotices() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setScreen('notices')
    notify('ok', 'notice_logout_success')
  }

  function notify(type, key) {
    setToast({ type, key })
    setTimeout(() => setToast(null), 3500)
  }

  function closeHow() {
    setShowHow(false)
    try {
      localStorage.setItem('commons_seen_how', '1')
    } catch {
      // storage unavailable: ignore
    }
  }

  async function loadIssues() {
    try {
      setIssues(await fetchIssues())
      setFlagCounts(await fetchFlagCounts())
      setHelpers(await fetchHelpers())
    } catch (e) {
      console.error(e)
      notify('error', 'toast_loadFail')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadIssues()
  }, [])

  useEffect(() => {
    let active = true
    fetchWorkshops()
      .then((data) => {
        if (active) {
          setWorkshopNow(Date.now())
          setWorkshops(data)
        }
      })
      .catch((error) => {
        console.error('Could not load workshops:', error)
        if (active) {
          setToast({ type: 'error', key: 'workshop_load_error' })
          window.setTimeout(() => setToast(null), 3500)
        }
      })
      .finally(() => {
        if (active) setWorkshopsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setWorkshopNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  function handleMapPick(position) {
    if (workshopPlacement) {
      if (!admin) return
      setWorkshopPlacement(false)
      setWorkshopDraft({
        id: null,
        title: '',
        details: '',
        location_name: '',
        lat: position.lat,
        lng: position.lng,
        starts_at: '',
        ends_at: '',
      })
      return
    }

    if (movingWorkshopId) {
      if (!admin) return
      const current = workshops.find((item) => item.id === movingWorkshopId)
      setMovingWorkshopId(null)
      if (!current) return
      setWorkshopDraft({
        ...current,
        lat: position.lat,
        lng: position.lng,
        starts_at: workshopDateTimeInput(current.starts_at),
        ends_at: workshopDateTimeInput(current.ends_at),
      })
      return
    }

    setPending(position)
  }

  function startWorkshopPlacement() {
    if (!admin) return
    setPending(null)
    setWorkshopDraft(null)
    setMovingWorkshopId(null)
    setWorkshopPlacement(true)
    setTab('workshops')
  }

  function cancelWorkshopPlacement() {
    setWorkshopPlacement(false)
    setMovingWorkshopId(null)
  }

  function startWorkshopEditing(workshop) {
    if (!admin) return
    setWorkshopPlacement(false)
    setMovingWorkshopId(null)
    setWorkshopDraft({
      ...workshop,
      starts_at: workshopDateTimeInput(workshop.starts_at),
      ends_at: workshopDateTimeInput(workshop.ends_at),
    })
  }

  function startWorkshopMove(workshop) {
    if (!admin) return
    setPending(null)
    setWorkshopDraft(null)
    setWorkshopPlacement(false)
    setMovingWorkshopId(workshop.id)
  }

  async function handleWorkshopSubmit(draft) {
    if (!admin || workshopSaving) return
    setWorkshopSaving(true)
    const workshop = {
      title: draft.title.trim(),
      details: draft.details.trim(),
      location_name: draft.location_name.trim(),
      lat: draft.lat,
      lng: draft.lng,
      starts_at: draft.starts_at,
      ends_at: draft.ends_at,
    }

    try {
      const saved = draft.id
        ? await updateWorkshop(draft.id, workshop)
        : await createWorkshop(workshop)
      setWorkshops((current) => [
        ...current.filter((item) => item.id !== saved.id),
        saved,
      ])
      setWorkshopDraft(null)
      notify('ok', draft.id ? 'workshop_update_success' : 'workshop_add_success')
    } catch (error) {
      console.error('Could not save workshop:', error)
      notify('error', 'workshop_save_error')
    } finally {
      setWorkshopSaving(false)
    }
  }

  async function handleWorkshopDelete(workshop) {
    if (!admin || !window.confirm(t('workshop_delete_confirm'))) return
    try {
      await deleteWorkshop(workshop.id)
      setWorkshops((current) => current.filter((item) => item.id !== workshop.id))
      setWorkshopDraft((current) => current?.id === workshop.id ? null : current)
      notify('ok', 'workshop_delete_success')
    } catch (error) {
      console.error('Could not delete workshop:', error)
      notify('error', 'workshop_delete_error')
    }
  }

  async function addIssue(details) {
    try {
      const { photoFailed } = await createIssue(details, pending)
      setPending(null)
      await loadIssues()
      if (photoFailed) {
        notify('error', 'toast_photoFailed')
      } else {
        notify('ok', 'toast_thanksReport')
      }
    } catch (e) {
      console.error(e)
      notify('error', 'toast_saveFail')
    }
  }

  async function handleConfirm(id) {
    if (!user) {
      notify('error', 'sign_in_needed')
      return
    }
    try {
      await confirmIssue(id)
      await loadIssues()
      notify('ok', 'toast_thanksConfirm')
    } catch (e) {
      console.error(e)
      notify('error', 'toast_confirmFail')
    }
  }

  async function handleFixVote(id, vote) {
    if (!user) {
      notify('error', 'sign_in_needed')
      return
    }
    try {
      await castFixVote(id, vote)
      await loadIssues()
      notify('ok', 'fix_thanks')
    } catch (e) {
      console.error(e)
      notify('error', 'fix_failed')
    }
  }

  async function handleFlag(id) {
    if (!user) {
      notify('error', 'sign_in_needed')
      return
    }
    if (!window.confirm(t('flag_confirm'))) return
    try {
      await flagIssue(id)
      await loadIssues()
      notify('ok', 'flag_thanks')
    } catch (e) {
      console.error(e)
      notify('error', e.message === 'sign_in_required' ? 'sign_in_needed' : 'flag_failed')
    }
  }

  async function handleHelp(id) {
    if (!user) {
      notify('error', 'sign_in_needed')
      return
    }
    const wasHelping = !!helpers.mine[id]
    try {
      await toggleHelper(id, !wasHelping)
      await loadIssues()
      if (!wasHelping) notify('ok', 'help_thanks')
    } catch (e) {
      console.error(e)
      notify('error', 'help_failed')
    }
  }

  async function handleSetStatus(id, status) {
    try {
      await setIssueStatus(id, status)
      await loadIssues()
      notify('ok', 'admin_updated')
    } catch (e) {
      console.error(e)
      notify('error', 'admin_failed')
    }
  }

  async function copyComplaint(issue) {
    try {
      await navigator.clipboard.writeText(complaintText(issue))
      notify('ok', 'toast_copied')
    } catch (e) {
      console.error(e)
      notify('error', 'toast_copyFail')
    }
  }

  async function copyLink(issue) {
    const url = `${window.location.origin}/?issue=${issue.id}`
    try {
      await navigator.clipboard.writeText(url)
      notify('ok', 'share_copied')
    } catch (e) {
      console.error(e)
      notify('error', 'toast_copyFail')
    }
  }

  function sendWhatsApp(issue) {
    const link = `${window.location.origin}/?issue=${issue.id}`
    const text = `${complaintText(issue)}\n${link}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  async function copyBriefing() {
    try {
      await navigator.clipboard.writeText(wardBriefing(issues))
      notify('ok', 'brief_copied')
    } catch (e) {
      console.error(e)
      notify('error', 'toast_copyFail')
    }
  }

  function selectIssue(issue) {
    setTarget({ lat: issue.lat, lng: issue.lng, t: Date.now() })
    setTimeout(() => markerRefs.current[issue.id]?.openPopup(), 900)
  }

  function selectWorkshop(workshop) {
    setTarget({ lat: workshop.lat, lng: workshop.lng })
    setTimeout(() => workshopMarkerRefs.current[workshop.id]?.openPopup(), 900)
  }

  // Opens the right pin when someone visits a shared link like /?issue=...
  useEffect(() => {
    if (openedFromLink.current || issues.length === 0) return
    const id = new URLSearchParams(window.location.search).get('issue')
    if (!id) return
    const found = issues.find((i) => i.id === id)
    if (found) {
      openedFromLink.current = true
      selectIssue(found)
    }
  }, [issues])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = issues
      .filter((i) => {
        if (category === 'MyReports') {
          return user ? i.user_id === user.id : false
        }
        return category === 'All' || i.category === category
      })
      .filter((i) => {
        if (statusFilter === 'All Status') return true
        return statusKey(i) === statusFilter
      })
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q)
      )
      .filter((i) => (flagCounts[i.id] || 0) < 3)
    return list.sort(
      sort === 'priority'
        ? (a, b) => priorityScore(b) - priorityScore(a)
        : (a, b) => new Date(b.created_at) - new Date(a.created_at)
    )
  }, [issues, category, statusFilter, query, sort, user, flagCounts])

  const activeWorkshops = useMemo(
    () =>
      workshops
        .filter((workshop) => new Date(workshop.ends_at).getTime() > workshopNow)
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)),
    [workshops, workshopNow]
  )

  const fixed = issues.filter((i) => isFixed(i)).length
  const confirmations = issues.reduce((sum, i) => sum + i.confirmations, 0)

  function askAIHelp(question) {
    const topicKey = findAIHelpTopic(question)
    const reply = topicKey
      ? AI_HELP_CONTENT.topics[topicKey].answer[lang]
      : AI_HELP_CONTENT.fallback[lang]

    setChatMessages((messages) => [
      ...messages,
      { role: 'user', text: question },
      { role: 'assistant', text: reply },
    ])
    setChatInput('')
  }

  return (
    <>
      {screen === 'home' && (
        <main className="landing-screen">
          <div className="landing-orb landing-orb-peach" aria-hidden="true" />
          <div className="landing-orb landing-orb-lime" aria-hidden="true" />
          <div className="landing-orb landing-orb-blue" aria-hidden="true" />
          <div className="landing-content">
          <LanguageToggle
            lang={lang}
            onChange={switchLang}
          />
            <p className="landing-eyebrow">COMMUNITY • CARE • ACTION</p>
          <h1>Common Butwal</h1>
            <p className="landing-lead">
              Helpful local guidance and a map for a better neighbourhood.
            </p>
            <div className="landing-cards">
              <button
                className="landing-card landing-card-help"
                onClick={() => setScreen('help')}
              >
                <span className="landing-card-icon" aria-hidden="true">✦</span>
                <span className="landing-card-title">AI Help</span>
                <span className="landing-card-copy">
                  Get guidance on common ward services
                </span>
                <span className="landing-card-arrow" aria-hidden="true">→</span>
              </button>
              <button
                className="landing-card landing-card-map"
                onClick={() => setScreen('map')}
              >
                <span className="landing-card-icon" aria-hidden="true">⌖</span>
                <span className="landing-card-title">Issue Map</span>
                <span className="landing-card-copy">
                  Report and follow neighbourhood issues
                </span>
                <span className="landing-card-arrow" aria-hidden="true">→</span>
              </button>
            </div>
            <button
              className="landing-notices-link"
              onClick={() => setScreen('notices')}
            >
              {t('notice_card_title')} →
            </button>
          </div>
        </main>
      )}

      {screen === 'help' && (
        <main className="help-screen">
          <header className="help-header">
            <button className="screen-back" onClick={() => setScreen('home')}>
              ← Back
            </button>
            <h1>AI Help</h1>
            <div className="lang">
              <button className={lang === 'en' ? 'on' : ''} onClick={() => switchLang('en')}>
                EN
              </button>
              <button className={lang === 'ne' ? 'on' : ''} onClick={() => switchLang('ne')}>
                नेपाली
              </button>
            </div>
          </header>
          <section className="help-chat" aria-label="Guided ward services assistant">
            <div className="help-intro">
              <div className="help-avatar" aria-hidden="true">✦</div>
              <div>
                <h2>{lang === 'ne' ? 'नमस्कार! म कसरी सहयोग गर्न सक्छु?' : 'Namaste! How can I help?'}</h2>
                <p>
                  {lang === 'ne'
                    ? 'तलका चार विषयमध्ये एउटा छान्नुहोस् वा आफ्नो प्रश्न लेख्नुहोस्।'
                    : 'Choose one of these four topics or type your question.'}
                </p>
              </div>
            </div>
            <div className="help-questions" aria-label="Common questions">
              {Object.values(AI_HELP_CONTENT.topics).map((topic) => (
                <button
                  key={topic.question.en}
                  className="help-question"
                  onClick={() => askAIHelp(topic.question[lang])}
                >
                  {topic.question[lang]}
                </button>
              ))}
            </div>
            <div className="help-messages" aria-live="polite">
              {chatMessages.map((message, index) => (
                <p
                  className={`help-message help-message-${message.role}`}
                  key={`${index}-${message.role}`}
                >
                  {message.text}
                </p>
              ))}
            </div>
            <form
              className="help-compose"
              onSubmit={(event) => {
                event.preventDefault()
                const question = chatInput.trim()
                if (question) askAIHelp(question)
              }}
            >
              <input
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder={lang === 'ne' ? 'आफ्नो प्रश्न लेख्नुहोस्…' : 'Type your question…'}
                aria-label={lang === 'ne' ? 'आफ्नो प्रश्न लेख्नुहोस्' : 'Type your question'}
              />
              <button type="submit" disabled={!chatInput.trim()}>
                {lang === 'ne' ? 'पठाउनुहोस्' : 'Send'}
              </button>
            </form>
          </section>
        </main>
      )}

      {screen.startsWith('notice') && (
        <Notices
          screen={screen}
          onScreenChange={setScreen}
          lang={lang}
          onLangChange={switchLang}
          user={user}
          admin={admin}
          adminLoading={adminLoading}
          adminCheckError={adminCheckError}
          onAdminLogin={() => signInWithGoogle(true)}
          onAdminLogout={signOutFromNotices}
        />
      )}

      <div className="app" style={{ display: screen === 'map' ? 'flex' : 'none' }}>
      <header className="header">
        <div className="brand">
          <Logo size={42} />
          <div>
            <h1>Commons Butwal</h1>
            <p>{t('tagline')}</p>
          </div>
        </div>
        <div className="header-right">
          <button className="how-btn map-back" onClick={() => setScreen('home')}>
            ← Back
          </button>
          <div className="stats">
            <div className="stat">
              <b>{issues.length}</b>
              <span>{t('stat_reported')}</span>
            </div>
            <div className="stat">
              <b>{confirmations}</b>
              <span>{t('stat_confirmations')}</span>
            </div>
            <div className="stat">
              <b>{fixed}</b>
              <span>{t('stat_fixed')}</span>
            </div>
          </div>

          <div className="auth-section" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {user.user_metadata?.avatar_url && (
                  <img
                    src={user.user_metadata.avatar_url}
                    alt="Avatar"
                    style={{ width: 28, height: 28, borderRadius: '50%' }}
                  />
                )}
                <button
                  className={`btn ${category === 'MyReports' ? 'btn-primary' : 'btn-ghost'}`}
                  style={{
                    fontSize: '13px',
                    padding: '6px 12px',
                    background: category === 'MyReports' ? '#2563eb' : '#f1f5f9',
                    color: category === 'MyReports' ? '#fff' : '#1e293b',
                    fontWeight: '600',
                  }}
                  onClick={() => setCategory('MyReports')}
                >
                  👤 My Reports
                </button>
                <button
                  className="btn btn-ghost"
                  style={{ fontSize: '13px', padding: '6px 10px' }}
                  onClick={signOut}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                className="btn btn-primary"
                style={{ fontSize: '13px', padding: '6px 12px' }}
                onClick={signInWithGoogle}
              >
                Sign in with Google
              </button>
            )}
          </div>

          <div className="lang">
            <button className={lang === 'en' ? 'on' : ''} onClick={() => switchLang('en')}>
              EN
            </button>
            <button className={lang === 'ne' ? 'on' : ''} onClick={() => switchLang('ne')}>
              नेपाली
            </button>
          </div>
          <button className="how-btn" onClick={() => setShowHow(true)}>
            {t('howBtn')}
          </button>
          <button className="how-btn" onClick={() => setShowAbout(true)}>
            About
          </button>
        </div>
      </header>

      <div className="main">
        <aside className="sidebar">
          <div className="tabs">
            <button
              className={`tab ${tab === 'issues' ? 'tab-on' : ''}`}
              onClick={() => setTab('issues')}
            >
              {t('tabIssues')} ({issues.length})
            </button>
            <button
              className={`tab ${tab === 'report' ? 'tab-on' : ''}`}
              onClick={() => setTab('report')}
            >
              {t('tabReport')}
            </button>
            <button
              className={`tab ${tab === 'workshops' ? 'tab-on' : ''}`}
              onClick={() => setTab('workshops')}
            >
              {t('tabWorkshops')} ({activeWorkshops.length})
            </button>
          </div>

          {tab === 'issues' && (
            <>
              <div className="sidebar-top">
                <input
                  className="search"
                  placeholder={t('searchPh')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="chips">
                  {['All', ...CATEGORY_NAMES].map((c) => (
                    <button
                      key={c}
                      className={`chip ${category === c ? 'chip-on' : ''}`}
                      onClick={() => setCategory(c)}
                    >
                      {c === 'All' ? t('all') : `${categoryInfo(c).emoji} ${catLabel(c)}`}
                    </button>
                  ))}
                </div>

                {/* Status filter pills */}
                <div
                  className="chips"
                  style={{ marginTop: '8px', borderTop: '1px solid #e2e8f0', paddingTop: '8px' }}
                >
                  {['All Status', 'reported', 'confirmed', 'sent', 'fixed'].map((st) => (
                    <button
                      key={st}
                      className={`chip ${statusFilter === st ? 'chip-on' : ''}`}
                      onClick={() => setStatusFilter(st)}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                    >
                      {st === 'All Status' ? '🔍 All Status' : st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>

                <div className="sort" style={{ marginTop: '8px' }}>
                  <button
                    className={`sort-btn ${sort === 'priority' ? 'sort-on' : ''}`}
                    onClick={() => setSort('priority')}
                  >
                    {t('sortPriority')}
                  </button>
                  <button
                    className={`sort-btn ${sort === 'newest' ? 'sort-on' : ''}`}
                    onClick={() => setSort('newest')}
                  >
                    {t('sortNewest')}
                  </button>
                </div>
              </div>

              <div className="list">
                {loading && <p className="empty">{t('loading')}</p>}
                {!loading && visible.length === 0 && <p className="empty">{t('emptyList')}</p>}
                {visible.map((issue) => {
                  const { color, emoji } = categoryInfo(issue.category)
                  const level = priorityLevel(issue)
                  return (
                    <button key={issue.id} className="card" onClick={() => selectIssue(issue)}>
                      <span className="card-icon" style={{ background: color }}>
                        {emoji}
                      </span>
                      <span className="card-body">
                        <span className="card-title">{issue.title}</span>
                        <span className="card-meta">
                          {catLabel(issue.category)} · {daysOpenLabel(issue)}
                        </span>
                      </span>
                      <span className="card-side">
                        <span className={`status status-${statusKey(issue)}`}>
                          {displayStatus(issue)}
                        </span>
                        {level === 'high' ? (
                          <span className="prio prio-high">{priorityLabel('high')}</span>
                        ) : (
                          <span className="count">✓ {issue.confirmations}</span>
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {tab === 'report' && (
            <div className="list">
              <ReportCard issues={issues} onSelect={selectIssue} />
              <button className="btn btn-primary brief-btn" onClick={copyBriefing}>
                {t('brief_btn')}
              </button>
            </div>
          )}

          {tab === 'workshops' && (
            <div className="list workshop-list">
              <div className="workshop-list-header">
                <h2>{t('tabWorkshops')}</h2>
                {admin ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={startWorkshopPlacement}
                  >
                    {t('workshop_add')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => signInWithGoogle()}
                    disabled={adminLoading}
                  >
                    {t(adminLoading ? 'workshop_checking_admin' : 'workshop_admin_login')}
                  </button>
                )}
              </div>
              {user && !admin && !adminLoading && (
                <p className="workshop-admin-note" role={adminCheckError ? 'alert' : 'status'}>
                  {t(
                    adminCheckError
                      ? 'notice_admin_check_error'
                      : 'workshop_admin_access_missing'
                  )}
                </p>
              )}
              {workshopsLoading ? (
                <p className="empty">{t('workshop_loading')}</p>
              ) : activeWorkshops.length === 0 ? (
                <p className="empty">{t('workshop_empty')}</p>
              ) : (
                activeWorkshops.map((workshop) => (
                  <button
                    key={workshop.id}
                    className="card workshop-list-card"
                    onClick={() => selectWorkshop(workshop)}
                  >
                    <span className="workshop-list-icon" aria-hidden="true">🎓</span>
                    <span className="card-body">
                      <span className="card-title">{workshop.title}</span>
                      <span className="card-meta">
                        {formatWorkshopDateTime(workshop.starts_at, lang)}
                      </span>
                      <span className="card-meta">{workshop.location_name}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="sidebar-foot">
            {t('hotline')} <b>1111</b>
          </div>
        </aside>

        <div className="map-wrap">
          <MapContainer center={CENTER} zoom={17} maxZoom={19}>
  <ResizeMapOnShow active={screen === 'map'} />
  <ClosePopupWhenReporting pending={pending} />
            <LayersControl key={lang} position="topright">
              <LayersControl.BaseLayer checked name={t('layer_streets')}>
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                  maxNativeZoom={19}
                  maxZoom={19}
                />
              </LayersControl.BaseLayer>
              <LayersControl.BaseLayer name={t('layer_sat')}>
                <TileLayer
                  attribution="Tiles &copy; Esri"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxNativeZoom={18}
                  maxZoom={19}
                />
              </LayersControl.BaseLayer>
            </LayersControl>

            <ClickHandler onPick={handleMapPick} />
            <FlyTo target={target} />
            <Locator
              tick={locateTick}
              onFound={setMe}
              onError={() => notify('error', 'loc_denied')}
            />

            {me && (
              <>
                <Circle
                  center={[me.lat, me.lng]}
                  radius={me.acc}
                  pathOptions={{ color: '#2563eb', weight: 1, fillOpacity: 0.1 }}
                />
                <CircleMarker
                  center={[me.lat, me.lng]}
                  radius={7}
                  pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
                />
              </>
            )}

            {pending && (
              <Marker
                position={[pending.lat, pending.lng]}
                icon={pendingIcon}
                draggable
                zIndexOffset={1000}
                eventHandlers={{
                  dragend: (e) => setPending(e.target.getLatLng()),
                }}
              />
            )}

            {visible.map((issue) => {
              const level = priorityLevel(issue)
              return (
                <Marker
                  key={issue.id}
                  position={[issue.lat, issue.lng]}
                  icon={pinIcon(issue)}
                  ref={(m) => {
                    if (m) markerRefs.current[issue.id] = m
                  }}
                >
                  <Popup>
                    <div className="popup">
                                                            {issue.photo_url && (
                        <div className="photo-frame" style={{ '--bg': `url(${issue.photo_url})` }}>
                          <a href={issue.photo_url} target="_blank" rel="noreferrer">
                            <img className="popup-photo" src={issue.photo_url} alt={issue.title} />
                          </a>
                        </div>
                      )}
                      <div className="popup-title">{issue.title}</div>
                      <div className="popup-meta">
                        {categoryInfo(issue.category).emoji} {catLabel(issue.category)} ·{' '}
                        {timeAgo(issue.created_at)}
                      </div>
                      <div className="popup-row">
                        <span className="popup-days">{daysOpenLabel(issue)}</span>
                        {level && (
                          <span className={`prio prio-${level}`}>{priorityLabel(level)}</span>
                        )}
                      </div>
                      <Timeline issue={issue} />
                      {issue.description && <p className="popup-desc">{issue.description}</p>}
                      <div className="popup-by">
                        {issue.reporter
                          ? t('reportedBy', { name: issue.reporter })
                          : t('anonymous')}
                      </div>

                      <div className="popup-actions">
                        <button
                          className="btn btn-primary"
                          onClick={() => handleConfirm(issue.id)}
                          disabled={issue.confirmedByMe}
                        >
                          {issue.confirmedByMe ? t('confirmedBtn') : t('confirmBtn')} (
                          {issue.confirmations})
                        </button>
                        <button className="btn btn-ghost" onClick={() => copyComplaint(issue)}>
                          {t('copyBtn')}
                        </button>
                        <button className="btn btn-ghost" onClick={() => copyLink(issue)}>
                          {t('share_btn')}
                        </button>
                        <button className="btn btn-ghost" onClick={() => sendWhatsApp(issue)}>
                          {t('wa_btn')}
                        </button>
                      </div>

                      <div className="help-box">
                        <div className="help-count">
                          🤝 {t('help_count', { n: helpers.counts[issue.id] || 0 })}
                        </div>
                        <button className="btn btn-ghost" onClick={() => handleHelp(issue.id)}>
                          {helpers.mine[issue.id] ? t('help_withdraw') : t('help_btn')}
                        </button>
                        <div className="help-note">{t('help_note')}</div>
                      </div>

                      {['sent', 'fixed', 'disputed'].includes(statusKey(issue)) && (
                        <div className="verify">
                          <div className="verify-title">{t('fix_ask')}</div>
                          {issue.status === 'sent' && statusKey(issue) === 'fixed' && (
                            <div className="verify-ok">✓ {t('fix_verified')}</div>
                          )}
                          {issue.myVote ? (
                            <div className="verify-done">
                              {t('fix_voted', {
                                v:
                                  issue.myVote === 'fixed'
                                    ? t('fix_voteFixed')
                                    : t('fix_voteBroken'),
                              })}
                            </div>
                          ) : (
                            <div className="verify-btns">
                              <button
                                className="btn btn-ghost"
                                onClick={() => handleFixVote(issue.id, 'fixed')}
                              >
                                {t('fix_yes')}
                              </button>
                              <button
                                className="btn btn-ghost"
                                onClick={() => handleFixVote(issue.id, 'broken')}
                              >
                                {t('fix_no')}
                              </button>
                            </div>
                          )}
                          <div className="verify-counts">
                            {t('fix_counts', { f: issue.fixedVotes, b: issue.brokenVotes })}
                          </div>
                        </div>
                      )}

                      <details className="fold">
                        <summary>Proof of resolution</summary>
                        <ResolutionProofs
                          issue={issue}
                          user={user}
                          admin={admin}
                          onUpdated={loadIssues}
                        />
                      </details>

                      {admin && (
                        <details className="admin-box">
                          <summary className="admin-title">Ward staff controls</summary>
                          <div className="admin-btns">
                            {['reported', 'sent', 'fixed'].map((s) => (
                              <button
                                key={s}
                                className={`chip ${issue.status === s ? 'chip-on' : ''}`}
                                onClick={() => handleSetStatus(issue.id, s)}
                              >
                                {s}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}

                      <button className="flag-btn" onClick={() => handleFlag(issue.id)}>
                        ⚑ {t('flag_btn')}
                      </button>
                    </div>
                  </Popup>
                </Marker>
              )
            })}

            {workshopDraft && (
              !workshopDraft.id ||
              workshops.some(
                (item) =>
                  item.id === workshopDraft.id &&
                  (Number(item.lat) !== Number(workshopDraft.lat) ||
                    Number(item.lng) !== Number(workshopDraft.lng))
              )
            ) && (
              <Marker
                position={[workshopDraft.lat, workshopDraft.lng]}
                icon={workshopIcon}
                interactive={false}
                keyboard={false}
              />
            )}

            {activeWorkshops.map((workshop) => (
              <Marker
                key={workshop.id}
                position={[workshop.lat, workshop.lng]}
                icon={workshopIcon}
                ref={(marker) => {
                  if (marker) workshopMarkerRefs.current[workshop.id] = marker
                }}
              >
                <Popup>
                  <div className="popup workshop-popup">
                    <div className="popup-title">{workshop.title}</div>
                    <p className="popup-desc">{workshop.details}</p>
                    <div className="workshop-popup-location">{workshop.location_name}</div>
                    <div className="workshop-popup-time">
                      <div>
                        <b>{t('workshop_starts')}:</b>{' '}
                        {formatWorkshopDateTime(workshop.starts_at, lang)}
                      </div>
                      <div>
                        <b>{t('workshop_ends')}:</b>{' '}
                        {formatWorkshopDateTime(workshop.ends_at, lang)}
                      </div>
                    </div>
                    <a
                      className="workshop-directions"
                      href={`https://www.google.com/maps/dir/?api=1&destination=${workshop.lat},${workshop.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t('workshop_directions')}
                    </a>
                    {admin && (
                      <div className="workshop-admin-actions">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => startWorkshopEditing(workshop)}
                        >
                          {t('workshop_edit')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => startWorkshopMove(workshop)}
                        >
                          {t('workshop_move')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => handleWorkshopDelete(workshop)}
                        >
                          {t('workshop_delete')}
                        </button>
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {!pending && !workshopPlacement && !movingWorkshopId && !workshopDraft && (
            <div className="hint">{t('hint')}</div>
          )}

          {!pending && !workshopPlacement && !movingWorkshopId && !workshopDraft && (
            <div className="map-tools">
              <button className="tool-btn" onClick={() => setLocateTick((n) => n + 1)}>
                📍 {t('loc_btn')}
              </button>
              {me && (
                <button
                  className="tool-btn tool-primary"
                  onClick={() => setPending({ lat: me.lat, lng: me.lng })}
                >
                  {t('loc_here')}
                </button>
              )}
              {admin && (
                <button className="tool-btn tool-primary" onClick={startWorkshopPlacement}>
                  🎓 {t('workshop_add')}
                </button>
              )}
            </div>
          )}

          {(workshopPlacement || movingWorkshopId) && (
            <div className="workshop-placement-hint" role="status">
              <span>
                {t(workshopPlacement ? 'workshop_place_prompt' : 'workshop_move_prompt')}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={cancelWorkshopPlacement}
              >
                {t('form_cancel')}
              </button>
            </div>
          )}

          {pending && (
            <ReportForm
              position={pending}
              onSubmit={addIssue}
              onCancel={() => setPending(null)}
              user={user}
            />
          )}

          {workshopDraft && (
            <WorkshopForm
              key={workshopDraft.id || 'new-workshop'}
              workshop={workshopDraft}
              onSubmit={handleWorkshopSubmit}
              onCancel={() => setWorkshopDraft(null)}
              saving={workshopSaving}
            />
          )}
        </div>
      </div>

      {showHow && (
        <div className="modal-back" onClick={closeHow}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{t('how_title')}</h2>
            <p className="modal-lead">{t('how_lead')}</p>
            <ol className="how">
              <li>
                <b>{t('how1Title')}</b> {t('how1')}
              </li>
              <li>
                <b>{t('how2Title')}</b> {t('how2')}
              </li>
              <li>
                <b>{t('how3Title')}</b> {t('how3')}
              </li>
              <li>
                <b>{t('how4Title')}</b> {t('how4')}
              </li>
            </ol>
            <p className="how-note">{t('how_note')}</p>
            <button className="btn btn-primary" onClick={closeHow}>
              {t('how_gotIt')}
            </button>
          </div>
        </div>
      )}

      {showAbout && (
        <div className="modal-back" onClick={() => setShowAbout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>About Commons Butwal</h2>
            <p className="modal-lead">
              Everyone notices a broken streetlight and assumes someone else reported it. Commons
              makes each problem visible, lets neighbours confirm it, and tracks it until it is
              really fixed.
            </p>

            <div className="about-grid">
              <div className="rc-tile">
                <b>{issues.length}</b>
                <span>problems on the map</span>
              </div>
              <div className="rc-tile">
                <b>{new Set(issues.map((i) => i.category)).size}</b>
                <span>categories</span>
              </div>
              <div className="rc-tile">
                <b>{issues.filter((i) => i.photo_url).length}</b>
                <span>with photos</span>
              </div>
              <div className="rc-tile">
                <b>{confirmations}</b>
                <span>neighbour confirmations</span>
              </div>
            </div>

            <h3 className="about-h">How we are different</h3>
            <p className="about-p">
              Hello Sarkar and Suchak help people file complaints to officials. Commons focuses on
              one neighbourhood and on follow-through: neighbours confirm instead of filing
              duplicates, every issue shows how many days it has been open, and a fix only counts
              when neighbours verify it.
            </p>

            <h3 className="about-h">Google sign-in</h3>
            <p className="about-p">
              Neighbours sign in with Google to confirm problems, vote on fixes, and flag fake
              reports, so each person counts once.
            </p>

            <button
              className="btn btn-primary"
              style={{ marginTop: 16 }}
              onClick={() => setShowAbout(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{t(toast.key)}</div>}
      </div>
    </>
  )
}