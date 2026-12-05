import { useCallback, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { driver, type Driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import {
  TOUR_EVENT,
  buildTourSteps,
  hasSeenTour,
  markTourSeen,
  tourPageFor,
  tourScopeFor,
} from './tour'

function waitForElement(selector: string, timeoutMs = 4000): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(false)
    if (document.querySelector(selector)) return resolve(true)

    const startedAt = Date.now()
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        observer.disconnect()
        resolve(true)
      } else if (Date.now() - startedAt > timeoutMs) {
        observer.disconnect()
        resolve(false)
      }
    })

    observer.observe(document.documentElement, { childList: true, subtree: true })
    window.setTimeout(() => {
      observer.disconnect()
      resolve(Boolean(document.querySelector(selector)))
    }, timeoutMs)
  })
}

export function SiteTour() {
  const location = useLocation()
  const driverRef = useRef<Driver | null>(null)
  const autoStartedRef = useRef(false)

  const launch = useCallback(() => {
    // Guard against double-launch (React StrictMode mounts effects twice) so only
    // one overlay is ever on screen.
    if (document.querySelector('.driver-popover')) return

    const page = tourPageFor(location.pathname)
    const scope = tourScopeFor(location.pathname)
    const isNarrow = window.matchMedia('(max-width: 767px)').matches
    const steps = buildTourSteps(page, isNarrow)
    const selected = isNarrow && page !== 'general' && page !== 'admin-dashboard' ? steps.slice(0, 2) : steps
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    driverRef.current?.destroy()
    const tour = driver({
      steps: selected,
      showProgress: true,
      progressText: '{{current}} of {{total}}',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      allowClose: true,
      animate: !reduceMotion,
      overlayColor: '#171936',
      overlayOpacity: 0.55,
      stagePadding: 8,
      stageRadius: 16,
      smoothScroll: true,
      popoverClass: 'lexquora-tour',
      onDestroyed: () => {
        markTourSeen(scope)
        driverRef.current = null
      },
    })
    driverRef.current = tour
    tour.drive()
  }, [location.pathname])

  // Replay requests coming from the Help menu or any other trigger.
  useEffect(() => {
    const onRequest = () => {
      const isNarrow = window.matchMedia('(max-width: 767px)').matches
      const firstSelector = buildTourSteps(tourPageFor(location.pathname), isNarrow)[0]?.element
      if (typeof firstSelector === 'string') {
        void waitForElement(firstSelector, 2500).then(() => launch())
      } else {
        launch()
      }
    }
    window.addEventListener(TOUR_EVENT, onRequest)
    return () => window.removeEventListener(TOUR_EVENT, onRequest)
  }, [launch, location.pathname])

  // First visit to a tour landing page: offer the tour once content has rendered.
  // Public: the bare acts library. Admin: the dashboard.
  useEffect(() => {
    const page = tourPageFor(location.pathname)
    const scope = tourScopeFor(location.pathname)
    const landingSelector =
      page === 'catalog'
        ? '[data-tour="catalog-card"]'
        : page === 'admin-dashboard'
          ? '[data-tour="admin-metrics"]'
          : null
    if (!landingSelector) return
    if (hasSeenTour(scope) || autoStartedRef.current) return

    let cancelled = false
    const timer = window.setTimeout(() => {
      void waitForElement(landingSelector, 6000).then((ready) => {
        if (!cancelled && ready && !hasSeenTour(scope)) {
          autoStartedRef.current = true
          launch()
        }
      })
    }, 1100)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [location.pathname, launch])

  useEffect(() => {
    return () => driverRef.current?.destroy()
  }, [])

  return null
}
