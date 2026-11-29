/**
 * PÁGINA: AdminBanners
 * ====================
 * Banners do carrossel do topo do site (/painel/banners). Só o admin da
 * Trevo abre esta página (os estúdios não veem o menu e são mandados de
 * volta para /painel; a API também recusa).
 *
 * Cinco listas, cada uma salva separado:
 * - Início           -> carrossel da página inicial (/)
 * - Página de jogos  -> carrossel da página inicial dos jogos (/jogo)
 * - Blog             -> carrossel da página do blog (/blog)
 * - Sobre            -> arte de fundo do topo da página Sobre (1 imagem)
 * - Contact Us       -> arte de fundo do topo da página Contact Us (1 imagem)
 */

// ===============================================
// IMPORTAÇÕES
// ===============================================

import { useCallback, useEffect, useState } from 'react'
import AdminLayout from '../../components/Admin/AdminLayout'
import BannerList from '../../components/Admin/BannerList'
import { Alert } from '../../components/Admin/AdminUI'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import '../../styles/globals.css'

// ===============================================
// COMPONENTE PRINCIPAL
// ===============================================

export default function AdminBanners() {
  const { run } = useAuth()
  const [data, setData] = useState(null) // { home: [...], jogos: [...], blog: [...], sobre: [...], contato: [...] }
  const [error, setError] = useState('')
  const [dirtyPages, setDirtyPages] = useState({}) // { home: true, jogos: false }

  // ---------- Carrega as duas listas ----------
  useEffect(() => {
    run((token) => api.admin.getBanners(token))
      .then(setData)
      .catch((err) => setError(err.message))
  }, [run])

  // Cada lista avisa se tem mudança sem salvar
  const handleDirty = useCallback((page, value) => {
    setDirtyPages((old) => (old[page] === value ? old : { ...old, [page]: value }))
  }, [])

  return (
    <AdminLayout
      title="Banners"
      subtitle="Imagens do topo das páginas do site. Cada lista é salva separada."
      crumbs={[{ label: 'Banners' }]}
      dirty={Object.values(dirtyPages).some(Boolean)}
    >
      <Alert tone="info">
        Tamanho recomendado: <strong>1600 × 520 px</strong>. O cabeçalho do site fica por cima da parte de cima da
        imagem e, no celular, só o meio aparece. Até 8 banners por página. Nas artes de fundo do Sobre e do
        Contact Us, use <strong>1600 × 800 px</strong>: o texto da página fica por cima, e a parte de baixo some no branco.
      </Alert>

      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && <p className="admin-loading">Carregando banners...</p>}

      {data && (
        <div className="admin-stack">
          <BannerList page="home" title="Início (página inicial)" preview="/" initial={data.home}
            onDirtyChange={handleDirty} />
          <BannerList page="jogos" title="Página de jogos (/jogo)" preview="/jogo" initial={data.jogos}
            onDirtyChange={handleDirty} />
          <BannerList page="blog" title="Blog (/blog)" preview="/blog" initial={data.blog || []}
            onDirtyChange={handleDirty} />
          <BannerList page="sobre" title="Sobre: arte de fundo do topo" preview="/sobre" initial={data.sobre || []}
            background onDirtyChange={handleDirty} />
          <BannerList page="contato" title="Contact Us: arte de fundo do topo" preview="/contato"
            initial={data.contato || []} background onDirtyChange={handleDirty} />
        </div>
      )}
    </AdminLayout>
  )
}