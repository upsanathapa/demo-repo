const NEPAL_TIME_ZONE = 'Asia/Kathmandu'

export function workshopDateTimeInput(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: NEPAL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]))
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`
}

export function workshopInputToISO(value) {
  if (!value) return null
  const date = new Date(`${value}:00+05:45`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function formatWorkshopDateTime(value, lang) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-NP', {
    timeZone: NEPAL_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
