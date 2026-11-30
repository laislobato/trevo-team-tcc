/**
 * COMPONENTE: AboutHero
 * =====================
 * Topo da página About: arte de fundo (rascunho com raios verdes),
 * título "SOBRE NÓS" e 2 cards levemente inclinados.
 *
 *   ┌──────────────── arte de fundo (some no branco embaixo) ───────────────┐
 *   │                            SOBRE NÓS                                  │
 *   │     ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾╱   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲                                │
 *   │    │   imagem 1    │   │   imagem 2    │                               │
 *   │    ╱______________╱     ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲                               │
 *   │       TÍTULO 1               TÍTULO 2                                 │
 *   │      SUBTÍTULO 1            SUBTÍTULO 2   (laranja)                   │
 *   │    texto...               texto...                                    │
 *   └───────────────────────────────────────────────────────────────────────┘
 *    ───────────────────────────── <> ────────────────────────────────────
 *
 * - Os cards vêm do painel (Painel → Página About; só o admin da Trevo altera).
 * - Sem imagem, o card fica branco (lugar da foto).
 * - O cabeçalho flutua por cima da parte de cima da arte (ver About.jsx).
 *
 * Arte de fundo: vem do painel (Painel → Banners, "Sobre: arte de fundo do
 * topo"). Sem arte cadastrada (ou sem a API), usa src/assets/about-hero.png.
 * Enquanto a API não responde, nenhuma arte aparece (assim a arte padrão não
 * pisca antes da do painel), e a imagem surge aos poucos depois de carregar.
 *
 * Props:
 * - title: título da seção (padrão: "SOBRE NÓS")
 */

// ===============================================
// IMPORTAÇÕES
// ===============================================

import { useEffect, useState } from 'react'
import background from '../../assets/about-hero.png'
import { api } from '../../services/api'
import './css/Abouthero.css'

const BACKGROUND = background

// Enquanto carrega: 2 cards vazios (a página não "pula" quando os dados chegam)
const LOADING_CARDS = [{ id: 'carregando-1' }, { id: 'carregando-2' }]

// ===============================================
// COMPONENTE PRINCIPAL
// ===============================================

export default function AboutHero({ title = 'SOBRE NÓS' }) {
  const [cards, setCards] = useState(null) // null = carregando
  const [art, setArt] = useState(null) // null = carregando, '' = arte padrão, ou o endereço da arte do painel
  const [artReady, setArtReady] = useState(false) // a imagem já terminou de carregar

  // Busca os cards quando a página abre
  useEffect(() => {
    let active = true
    api
      .getAboutCards()
      .then((list) => active && setCards(list))
      .catch(() => active && setCards([])) // sem a API: mostra só o título
    api
      .getBanners('sobre')
      .then((list) => active && setArt(list[0]?.image || ''))
      .catch(() => active && setArt('')) // sem a API: arte padrão
    return () => {
      active = false
    }
  }, [])

  const loading = cards === null

  return (
    <section className="about-hero" aria-labelledby="about-hero-title">
      {/* ========== ARTE DE FUNDO (só enfeite) ========== */}
      {art !== null && (
        <img className={`about-hero-bg ${artReady ? 'is-ready' : ''}`.trim()} src={art || BACKGROUND} alt=""
          aria-hidden="true" onLoad={() => setArtReady(true)} />
      )}

      <div className="about-hero-inner">
        {/* ========== TÍTULO ========== */}
        <h1 id="about-hero-title" className="about-hero-title">{title}</h1>

        {/* ========== CARDS ========== */}
        <ul className="about-hero-cards" aria-busy={loading}>
          {(loading ? LOADING_CARDS : cards).map((card) => (
            <li key={card.id} className="about-card">
              {/* Moldura branca inclinada com a imagem */}
              <div className="about-card-frame">
                {card.image && <img className="about-card-image" src={card.image} alt="" />}
              </div>

              {card.title && <h2 className="about-card-title">{card.title}</h2>}
              {card.subtitle && <p className="about-card-subtitle">{card.subtitle}</p>}
              {card.text && <p className="about-card-text">{card.text}</p>}
            </li>
          ))}
        </ul>
      </div>

      {/* ========== DIVISÓRIA COM "<>" (enfeite) ========== */}
      <div className="about-hero-divider" aria-hidden="true">
        <span className="about-hero-divider-icon">&lt;&gt;</span>
      </div>
    </section>
  )
}