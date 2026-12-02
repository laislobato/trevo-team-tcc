/**
 * COMPONENTE: Header
 * ==================
 * Topo de todas as páginas: faixa ciano de ponta a ponta (um pouco
 * transparente), com um canto ciano em diagonal à esquerda e o círculo
 * da logo "pendurado" para fora da faixa.
 *
 * Computador:
 *   ┌────────╱───────────────────────────────────────────────────────────────┐
 *   │ (logo)╱   JOGOS | CONTATO | SOBRE | BLOG |  Steam Xbox Switch PlayStation Epic │
 *   │  ⬤  ╱─────────────────────────────────────────────────────────────────┘
 *   └───╱    <- canto ciano atrás do círculo
 *
 * Celular:
 *   (logo)                                        [ ☰ ]
 *   (ao clicar nos tracinhos, as páginas e as redes descem em lista)
 *
 * Props:
 * - flat: true = a faixa FLUTUA por cima do topo da página (carrossel,
 *         banner do blog, arte do About...). Sem ela, a faixa fica no topo
 *         da página, empurrando o conteúdo.
 *
 * Os ícones das plataformas vêm do SocialIcon (escolhe pelo nome ou pelo link).
 */

import { Fragment, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
// ⚠️ Confira a extensão do arquivo na pasta assets (.png, .svg ou .webp)
import logoFull from '../../assets/logo.png'
import logoDark from '../../assets/logo_inverted.png' // versão para o modo escuro e o alto contraste
import SocialIcon from './SocialIcon'
import './css/Header.css'

// Páginas do menu: "to" é a rota definida no App.jsx
const navItems = [
  { label: 'Jogos', to: '/jogo', end: true },
  { label: 'Contato', to: '/contato' },
  { label: 'Sobre', to: '/sobre' },
  { label: 'Blog', to: '/blog' },
]

// Plataformas onde estão os jogos (troque "#" pelos links reais)
const socials = [
  { label: 'Steam', url: '#' },
  { label: 'Xbox', url: '#' },
  { label: 'Nintendo Switch', url: '#' },
  { label: 'PlayStation', url: '#' },
  { label: 'Epic Games', url: '#' },
]

export default function Header({ flat = false }) {
  // false = menu fechado | true = menu aberto (só faz efeito no celular)
  const [isOpen, setIsOpen] = useState(false)
  const toggleMenu = () => setIsOpen((open) => !open)
  const closeMenu = () => setIsOpen(false)

  return (
    <header className={`header ${flat ? 'header--flat' : ''}`}>
      {/* Canto ciano em diagonal, atrás do círculo da logo (só enfeite) */}
      <span className="header-corner" aria-hidden="true"></span>

      <div className="header-wrapper">

        {/* 🔝 LOGO NO CÍRCULO (leva para a Home) + TRACINHOS (só no celular) */}
        <div className="header-brand">
          <Link to="/" className="header-logo" onClick={closeMenu} aria-label="Trevo Team: página inicial">
            <img src={logoFull} alt="Trevo Team" className="header-logo-img logo-light" />
            <img src={logoDark} alt="Trevo Team" className="header-logo-img logo-dark" />
          </Link>

          <button
            type="button"
            className={`header-menu-toggle ${isOpen ? 'is-open' : ''}`}
            onClick={toggleMenu}
            aria-label={isOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={isOpen}
            aria-controls="header-menu"
          >
            <span className="header-menu-bar"></span>
            <span className="header-menu-bar"></span>
            <span className="header-menu-bar"></span>
          </button>
        </div>

        {/* 🔗 PÁGINAS + REDES
            - Computador: sempre visível, em linha
            - Celular: só aparece quando "is-open" está ativo */}
        <div id="header-menu" className={`header-menu ${isOpen ? 'is-open' : ''}`}>
          <nav className="header-nav" aria-label="Menu principal">
            {navItems.map((item) => (
              <Fragment key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className="header-nav-link"
                  onClick={closeMenu}
                >
                  {item.label}
                </NavLink>
                {/* Tracinho vertical "|" depois de cada página */}
                <span className="header-nav-separator" aria-hidden="true"></span>
              </Fragment>
            ))}
          </nav>

          <ul className="header-socials" aria-label="Plataformas">
            {socials.map((social) => (
              <li key={social.label}>
                <a
                  href={social.url}
                  className="header-social"
                  aria-label={`Trevo Team: ${social.label}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <SocialIcon label={social.label} url={social.url} />
                </a>
              </li>
            ))}
          </ul>
        </div>

      </div>
    </header>
  )
}