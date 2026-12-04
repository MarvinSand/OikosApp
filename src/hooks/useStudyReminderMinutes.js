import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'

// Minuten vor Beginn, zu denen die Bibelstudium-Erinnerung kommt (0 = aus, Standard 10).
export function useStudyReminderMinutes() {
  const { user } = useAuth()
  const [minutes, setLocal] = useState(10)
  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('study_reminder_minutes').eq('id', user.id).single()
      .then(({ data }) => { if (data?.study_reminder_minutes != null) setLocal(data.study_reminder_minutes) })
  }, [user?.id])
  async function setMinutes(m) {
    const prev = minutes
    setLocal(m)
    const { error } = await supabase.from('profiles').update({ study_reminder_minutes: m }).eq('id', user.id)
    if (error) setLocal(prev)
  }
  return { minutes, setMinutes }
}
