import { useEffect } from 'react'
import { experience } from '../data/content'
import { own, smaller, studio, type Piece } from '../data/work'
import articlesData from '../data/articles.json'
import { useReveal } from '../hooks/useReveal'
import '../styles/work.css'

interface Props {
  dark: boolean
  toggle: () => void
}

interface Article { title: string; url: string; publishedAt: string; excerpt: string }
const articles = (articlesData as { articles: Article[] }).articles

const when = (s: string) => {
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

const out = { target: '_blank', rel: 'noreferrer' }

function Shown({ piece }: { piece: Piece }) {
  const { image, second } = piece
  return (
    <article className="piece" id={piece.id}>
      <figure>
        <img src={image.src} width={image.w} height={image.h} alt={image.alt} loading="lazy" />
        {second && <img className="two" src={second.src} width={second.w} height={second.h} alt={second.alt} loading="lazy" />}
      </figure>
      <div>
        <h3>{piece.name}</h3>
        <p>{piece.text}</p>
        <p className="made">{piece.made}</p>
        {piece.links && (
          <p className="links">
            {piece.links.map((l) => <a key={l.href} href={l.href} {...out}>{l.label}</a>)}
          </p>
        )}
      </div>
    </article>
  )
}

export default function Work({ dark, toggle }: Props) {
  useEffect(() => {
    document.title = 'Work - Suraj Kushvaha'
    // the page is drawn after the browser has looked for the #place, so go there by hand
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [])
  const sky = dark ? 'night' : 'dawn'
  const root = useReveal<HTMLElement>('.piece')

  return (
    <div className="work">
      <header className="bar">
        {/* plain links: the home page and the world are separate documents to load */}
        <a href="/">Suraj Kushvaha</a>
        <nav>
          <a href="/world">World</a>
          <button onClick={toggle}>{dark ? 'Switch to dawn' : 'Switch to night'}</button>
        </nav>
      </header>

      <main ref={root}>
        <div className="hero">
          <picture>
            <source media="(max-width: 760px)" srcSet={`/stills/${sky}-tall.webp`} />
            <img src={`/stills/${sky}.webp`} width={2400} height={1200} alt="" fetchPriority="high" />
          </picture>
          <div className="wrap">
            <h1>Everything I&apos;ve built</h1>
            <p>Some of it shipped. Some of it only exists because the idea would not leave me alone.</p>
          </div>
        </div>

        <section className="wrap" aria-labelledby="studio">
          <div className="lead">
            <h2 id="studio">Made at Sykomess</h2>
            <p>
              <a href="https://sykomess.com" {...out}>Sykomess</a> is where my night projects live now. It is a creative
              technology studio, and part of Kiraav Ventures.
            </p>
          </div>
          {studio.map((p) => <Shown key={p.id} piece={p} />)}
        </section>

        <section className="wrap" aria-labelledby="own">
          <div className="lead"><h2 id="own">Made on my own</h2></div>
          {own.map((p) => <Shown key={p.id} piece={p} />)}
        </section>

        <a className="door" href="/world">
          <img src="/stills/chain.webp" width={2400} height={1120} alt="Grassy islands floating at night, joined by stepping stones, with a project standing on each" loading="lazy" />
          <span className="btn">Walk through it in 3D</span>
        </a>

        <section className="wrap" aria-labelledby="smaller">
          <div className="lead"><h2 id="smaller">Smaller and stranger</h2></div>
          <ul className="small">
            {smaller.map((s) => (
              <li key={s.name}>
                <h3>{s.href ? <a href={s.href} {...out}>{s.name}</a> : s.name}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="wrap job" aria-labelledby="job">
          <div className="lead">
            <h2 id="job">The day job</h2>
            <p>Asite, Ahmedabad, since February 2023.</p>
          </div>
          <ol>
            {experience.map((e) => (
              <li key={e.role}>
                <h3>{e.role}</h3>
                <p className="made">{e.dates}</p>
                <p>{e.bullets ? e.bullets[0] : e.note}</p>
              </li>
            ))}
          </ol>
        </section>

        {articles.length > 0 && (
          <section className="wrap" aria-labelledby="writing">
            <div className="lead">
              <h2 id="writing">Writing</h2>
              <p><a href="https://surajkushvaha.hashnode.dev" {...out}>All posts on Hashnode</a></p>
            </div>
            <ul className="small posts">
              {articles.map((a) => (
                <li key={a.url}>
                  <h3><a href={a.url} {...out}>{a.title}</a></h3>
                  <p className="made">{when(a.publishedAt)}</p>
                  <p>{a.excerpt}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="wrap" id="contact">
        <h2>Your turn. What are we building?</h2>
        <a className="btn" href="mailto:suraj04patel@gmail.com">Email Suraj</a>
        <p className="links">
          <a href="https://github.com/surajkushvaha" {...out}>GitHub</a>
          <a href="https://www.linkedin.com/in/surajkushvaha" {...out}>LinkedIn</a>
          <a href="https://x.com/surajkushvaha0" {...out}>X</a>
          <a href="https://bio.link/surajkushvaha" {...out}>Everywhere else</a>
        </p>
      </footer>
    </div>
  )
}
