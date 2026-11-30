/**
 * COMPONENTE: ContactHero
 * =======================
 * Topo da página Contact, no mesmo esquema do topo do Sobre:
 * arte de rascunho no fundo (some no branco embaixo), título preto,
 * subtítulo laranja logo abaixo e um texto curto. Duas estrelas de enfeite.
 *
 *   ┌──────────── arte de fundo (raios laranja) ────────────┐
 *   │   ★              FALE COM A GENTE                      │
 *   │            ONDE OS INDIES CRIAM RAÍZES   (laranja)     │
 *   │          Parcerias, suporte ou imprensa...         ★   │
 *   └────────────────────────────────────────────────────────┘
 *
 * - O cabeçalho flutua por cima da arte (ver pages/Contact.jsx).
 * - PROVISÓRIO: a arte é a mesma do Sobre, com a cor puxada para laranja
 *   (filtro no CSS). Quando tiver a arte própria da Contact, passe na prop
 *   "background" e apague o "filter" em .contact-hero-bg.
 * - As estrelas são o componente Art: troque por artes com a prop "src".
 *
 * Props:
 * - title:      título (padrão: "FALE COM A GENTE")
 * - subtitle:   frase laranja embaixo do título
 * - text:       texto curto de apresentação
 * - background: imagem de fundo reserva (padrão: arte do Sobre puxada para laranja).
 *   A arte cadastrada no painel (Painel → Banners, "Contact Us: arte de fundo
 *   do topo") tem prioridade e aparece com as cores originais.
 */

// ===============================================
// IMPORTAÇÕES
// ===============================================

import { useEffect, useState } from 'react'
import Art from '../shared/Art'
import { api } from '../../services/api'
import aboutArt from '../../assets/background.png'
import './css/ContactHero.css'

// ===============================================
// COMPONENTE PRINCIPAL
// ===============================================

export default function ContactHero({
  title = 'FALE COM A GENTE',
  subtitle = 'ONDE OS INDIES CRIAM RAÍZES',
  text = '',
  background = aboutArt,
}) {
  const [art, setArt] = useState(null) // null = carregando, '' = imagem reserva, ou o endereço da arte do painel
  const [artReady, setArtReady] = useState(false) // a imagem já terminou de carregar

  useEffect(() => {
    let active = true
    api
      .getBanners('contato')
      .then((list) => active && setArt(list[0]?.image || ''))
      .catch(() => active && setArt('')) // sem a API: imagem reserva
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="contact-hero" aria-labelledby="contact-hero-title">
      {/* ========== ARTE DE FUNDO (só enfeite) ========== */}
      {/* Só aparece depois da resposta da API, para a imagem reserva não piscar antes da arte do painel */}
      {art !== null && (
        <img
          className={['contact-hero-bg', art && 'contact-hero-bg--panel', artReady && 'is-ready'].filter(Boolean).join(' ')}
          src={art || background}
          alt=""
          aria-hidden="true"
          onLoad={() => setArtReady(true)}
        />
      )}

      <div className="contact-hero-inner">
        {/* Estrelas de enfeite (depois viram artes) */}
        <Art size={70} color="black" className="contact-hero-star contact-hero-star--left" />
        <Art size={46} color="orange" className="contact-hero-star contact-hero-star--right" />

        {/* ========== TÍTULO ========== */}
        <h1 id="contact-hero-title" className="contact-hero-title">{title}</h1>
        {subtitle && <p className="contact-hero-subtitle">{subtitle}</p>}
        {text && <p className="contact-hero-text">{text}</p>}
      </div>
    </section>
  )
}