/**
 * COMPONENTE: BlogCard
 * ====================
 * Um post na lista do blog: imagem com a decoração de trevos e borboletas
 * (src/assets/deco-blog.png) saindo de um lado e o texto do outro.
 * Os cards alternam o lado:
 *
 *   card par:   [trevos + imagem]  [texto]
 *   card ímpar: [texto]  [imagem + trevos espelhados]
 *
 * Props:
 * - post:    um item de data/posts.js
 * - reverse: true = imagem à direita (decoração espelhada)
 */

import { Link } from 'react-router-dom'
import PostAuthor from './PostAuthor'
import { POST_TYPES } from '../../data/posts'
import './css/BlogCard.css'

export default function BlogCard({ post, reverse = false }) {
  const link = `/blog/${post.slug}`

  return (
    <article className={`blog-card ${reverse ? 'blog-card--reverse' : ''}`}>
      {/* 🖼️ IMAGEM COM A DECORAÇÃO DE TREVOS */}
      <Link to={link} className="blog-card-media" tabIndex={-1} aria-hidden="true">
        <span className="blog-card-deco"></span>
        <span className="blog-card-image">
          {post.cover && <img src={post.cover} alt="" />}
          <span className="blog-card-tag">{POST_TYPES[post.type]}</span>
        </span>
      </Link>

      {/* 📝 TEXTO */}
      <div className="blog-card-text">
        <PostAuthor author={post.author} date={post.date} />
        <h3 className="blog-card-title">
          <Link to={link}>{post.title}</Link>
        </h3>
        <p className="blog-card-excerpt">{post.excerpt}</p>
        <Link to={link} className="blog-card-more">
          SAIBA MAIS <span className="visually-hidden">sobre: {post.title}</span>
        </Link>
      </div>
    </article>
  )
}