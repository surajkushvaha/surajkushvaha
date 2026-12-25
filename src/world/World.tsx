import { useCallback, useEffect, useRef, useState } from 'react'
import { Engine, type Caption } from './engine'
import { ISLES } from './isles'
import '../styles/world.css'

const fromHash = () => Math.max(0, ISLES.findIndex((s) => s.id === location.hash.slice(1)))

export default function World() {
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const words = useRef<HTMLDivElement>(null)
  const places = useRef<HTMLDivElement>(null)
  // a link straight to one of the pieces has already chosen; skip the welcome
  const [started, setStarted] = useState(() => fromHash() > 0)
  const [isle, setIsle] = useState(fromHash)
  const [dawn, setDawn] = useState(false)
  const [caption, setCaption] = useState<Caption>(null)
  const [sound, setSound] = useState(true)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [walked, setWalked] = useState(false)

  useEffect(() => {
    document.title = 'The world - Suraj Kushvaha'
    let e: Engine
    try {
      e = new Engine(host.current!, {
        isle: (i) => {
          setIsle(i)
          if (i) setWalked(true)
          history.replaceState(history.state, '', i ? `#${ISLES[i].id}` : location.pathname)
        },
        dawn: setDawn,
        caption: setCaption,
        ready: () => setReady(true),
      }, fromHash())
    } catch (err) {
      console.warn('No WebGL here:', err)
      setBroken(true)
      return
    }
    engine.current = e
    if (fromHash()) e.begin()
    if (import.meta.env.DEV) (window as unknown as { world: Engine }).world = e
    return () => {
      engine.current = null
      e.dispose()
    }
  }, [])

  // the words follow whoever is saying them
  useEffect(() => {
    if (!caption) return
    let raf = 0
    const follow = () => {
      raf = requestAnimationFrame(follow)
      const el = words.current
      const p = engine.current?.mouth(caption.who)
      if (!el || !p) return
      // on a phone held upright the words have their own place at the top
      if (innerWidth <= 760 && innerHeight > 480) return void el.style.removeProperty('transform')
      const w = el.offsetWidth
      const x = Math.min(innerWidth - w - 24, Math.max(24, p.x - w * 0.5))
      const y = Math.min(innerHeight * 0.6, Math.max(76, p.y - el.offsetHeight))
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    }
    follow()
    return () => cancelAnimationFrame(raf)
  }, [caption])

  const begin = useCallback(() => {
    setStarted(true)
    engine.current?.begin()
  }, [])
  const walk = useCallback((i: number) => {
    setWalked(true)
    engine.current?.walkTo(i)
  }, [])
  const jump = useCallback((i: number) => {
    places.current?.hidePopover?.()
    setStarted(true)
    engine.current?.begin()
    engine.current?.jump(i)
  }, [])

  const here = ISLES[isle]
  const next = ISLES[isle + 1]
  const prev = ISLES[isle - 1]

  if (broken)
    return (
      <main className="w w-flat">
        <h1>This browser can't draw the world</h1>
        <p>It needs WebGL, which is switched off or missing here. Everything in it is also on one plain page.</p>
        <a className="w-btn" href="/work">See the work</a>
      </main>
    )

  return (
    <main className={`w${dawn ? ' dawn' : ''}${started ? ' on' : ''}`}>
      <div ref={host} className="w-view" aria-hidden="true" />

      <header className="w-top">
        <a href="/">Suraj Kushvaha</a>
        <nav>
          <button popoverTarget="places">Places</button>
          <a href="/work">Work</a>
          <button
            aria-pressed={sound}
            onClick={() => {
              setSound(!sound)
              engine.current?.sound(!sound)
            }}
          >
            {sound ? 'Sound on' : 'Sound off'}
          </button>
        </nav>
      </header>

      <div id="places" popover="auto" ref={places} className="w-places">
        <ul>
          {ISLES.map((s, i) => (
            <li key={s.id}>
              <button onClick={() => jump(i)} aria-current={started && i === isle ? 'location' : undefined}>
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {!started && (
        <section className="w-gate">
          <h1>This is where the hill went</h1>
          <p>It came apart on the home page. The pieces are still up here, and I built something on each one. Kai and I will walk you round.</p>
          <button className="w-btn" onClick={begin}>Walk with us</button>
        </section>
      )}

      {started && here.text && (
        <section key={here.id} className={`w-text${isle % 2 ? ' left' : ' right'}`} aria-live="polite">
          <h2>{here.name}</h2>
          <p>{here.text}</p>
          {here.link && (
            <a href={here.link.href} target={here.link.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
              {here.link.label}
            </a>
          )}
        </section>
      )}

      {started && (
        <div className="w-go">
          {prev && <button className="w-back" onClick={() => walk(isle - 1)}>Back</button>}
          {next ? (
            <button className="w-btn" onClick={() => walk(isle + 1)}>Walk to {next.name}</button>
          ) : (
            <a className="w-btn" href="/">Go to the home page</a>
          )}
        </div>
      )}

      {started && !walked && (
        <p className="w-hint">
          <span className="keys">Arrow keys or W A S D to walk, drag to look around</span>
          <span className="taps">Tap the grass to walk there, drag to look around</span>
        </p>
      )}

      {/* stays mounted so the last line can fade instead of vanishing */}
      <div ref={words} className={`w-said${caption ? ' on' : ''}`} data-who={caption?.who === 'S' ? 'Suraj' : 'Kai'}>
        {caption?.text}
      </div>

      {!ready && <p className="w-wait" role="status">Waking the two of them up</p>}
    </main>
  )
}
