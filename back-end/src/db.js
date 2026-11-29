/**
 * ARQUIVO: db.js
 * ==============
 * Abre o banco SQLite (um arquivo só) e cria as tabelas se ainda não existirem.
 * Usa o SQLite que já vem no Node (node:sqlite), sem instalar nada.
 *
 * Tabelas:
 * - users       -> logins do painel
 *                  role 'admin'  = equipe da Trevo (mexe em tudo)
 *                  role 'studio' = um estúdio (developer_id diz qual; só mexe no que é dele)
 * - developers  -> estúdios exibidos em "Developed By"
 *                  is_trevo = 1 marca a própria Trevo Team (fixa no topo do painel,
 *                  não pode ser apagada; os integrantes dela aparecem na página About)
 * - posts       -> posts do blog (developer_id = estúdio dono do post)
 * - games       -> jogos (developer_id = estúdio dono do jogo)
 * - banners     -> banners do topo das páginas: Home ('home'), /jogo ('jogos'),
 *                  /blog ('blog') e as artes de fundo de /sobre ('sobre') e
 *                  /contato ('contato'); só o admin da Trevo altera
 * - about_cards -> os 2 cards do topo da página About (só o admin da Trevo altera)
 * - meta        -> anotações internas (ex.: se os exemplos já foram criados)
 *
 * Bancos criados antes dos logins de estúdio são atualizados sozinhos
 * (ver migrate): a conta que já existia vira 'admin' e nada se perde.
 */

import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { hashPassword } from './services/passwords.js'
import { EXAMPLE_DEVELOPERS, EXAMPLE_POSTS, EXAMPLE_GAMES, TREVO_TEAM } from './seed.js'
import { DEFAULT_ABOUT_CARDS } from './services/about.js'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS developers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    logo        TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    active_devs INTEGER NOT NULL DEFAULT 0,
    socials     TEXT NOT NULL DEFAULT '[]',  -- lista JSON [{ label, url }]
    -- lista JSON [{ name, nickname, role, photo, description, socials: [{ label, url }] }]
    members     TEXT NOT NULL DEFAULT '[]',
    is_trevo    INTEGER NOT NULL DEFAULT 0,  -- 1 = a própria Trevo Team
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS posts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    slug         TEXT NOT NULL UNIQUE,
    type         TEXT NOT NULL CHECK (type IN ('anuncio', 'patch', 'aviso')),
    title        TEXT NOT NULL,
    excerpt      TEXT NOT NULL DEFAULT '',
    subtitle     TEXT NOT NULL DEFAULT '',
    body         TEXT NOT NULL DEFAULT '',   -- parágrafos separados por linha em branco
    cover        TEXT NOT NULL DEFAULT '',
    gallery      TEXT NOT NULL DEFAULT '[]', -- lista JSON com até 3 imagens
    author_name  TEXT NOT NULL DEFAULT '',
    author_photo TEXT NOT NULL DEFAULT '',
    developer_id INTEGER REFERENCES developers(id) ON DELETE SET NULL,
    status       TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'publicado')),
    published_at TEXT,                       -- data de publicação (UTC); no futuro = agendado
    created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS posts_published ON posts (status, published_at);

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'studio')),
    -- estúdio do login; apagar o estúdio apaga os logins dele junto
    developer_id  INTEGER REFERENCES developers(id) ON DELETE CASCADE,
    created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS games (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    slug            TEXT NOT NULL UNIQUE,        -- endereço: /jogo/<slug>
    title           TEXT NOT NULL,
    subtitle        TEXT NOT NULL DEFAULT '',
    developer_id    INTEGER REFERENCES developers(id) ON DELETE SET NULL,
    -- vitrine e banner da página /jogo
    character       TEXT NOT NULL DEFAULT '',    -- personagem da vitrine
    character_image TEXT NOT NULL DEFAULT '',    -- imagem da vitrine (recortada no arco)
    color           TEXT NOT NULL DEFAULT 'green' CHECK (color IN ('green', 'cyan', 'orange')),
    banner          TEXT NOT NULL DEFAULT '',    -- (antigo) os banners agora ficam na tabela "banners"
    description     TEXT NOT NULL DEFAULT '',    -- texto curto (vitrine e topo da página do jogo)
    -- quadro de informações
    genre           TEXT NOT NULL DEFAULT '',
    rating          TEXT NOT NULL DEFAULT 'Livre', -- classificação indicativa
    theme           TEXT NOT NULL DEFAULT '',
    platforms       TEXT NOT NULL DEFAULT '[]',  -- lista JSON ["PC", "Xbox", ...]
    -- resto da página do jogo
    art             TEXT NOT NULL DEFAULT '',    -- arte inteira na faixa colorida do topo
    quote           TEXT NOT NULL DEFAULT '',
    screenshots     TEXT NOT NULL DEFAULT '[]',  -- lista JSON com até 3 imagens
    about           TEXT NOT NULL DEFAULT '',
    characters      TEXT NOT NULL DEFAULT '[]',  -- lista JSON [{ name, text, image }]
    status          TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'publicado')),
    created_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS games_developer ON games (developer_id);

  ${bannersTable('banners')}

  CREATE INDEX IF NOT EXISTS banners_page ON banners (page, position);

  CREATE TABLE IF NOT EXISTS about_cards (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    position   INTEGER NOT NULL DEFAULT 0,  -- ordem na página (0 = esquerda)
    image      TEXT NOT NULL DEFAULT '',
    title      TEXT NOT NULL DEFAULT '',
    subtitle   TEXT NOT NULL DEFAULT '',    -- linha laranja embaixo do título
    text       TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`

/** Tabela de banners (usada também para atualizar bancos antigos, ver migrate) */
function bannersTable(name) {
  return `CREATE TABLE IF NOT EXISTS ${name} (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    page       TEXT NOT NULL CHECK (page IN ('home', 'jogos', 'blog', 'sobre', 'contato')), -- página onde aparece
    position   INTEGER NOT NULL DEFAULT 0,                      -- ordem no carrossel
    image      TEXT NOT NULL DEFAULT '',
    alt        TEXT NOT NULL DEFAULT '',                        -- descrição da imagem
    link       TEXT NOT NULL DEFAULT '',                        -- para onde leva (opcional)
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`
}

/**
 * Atualiza bancos antigos sem apagar nada.
 * Cada passo confere se a mudança já foi feita antes de fazer.
 */
function migrate(db) {
  const userColumns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)

  // 1) Logins de estúdio: colunas "role" e "developer_id" na tabela users
  if (!userColumns.includes('role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'studio'))`)
  }
  if (!userColumns.includes('developer_id')) {
    db.exec('ALTER TABLE users ADD COLUMN developer_id INTEGER REFERENCES developers(id) ON DELETE CASCADE')
  }

  // 2) Jogos: imagem da página separada da imagem da vitrine (coluna "art").
  //    Começa com a mesma imagem da vitrine, para nada mudar no site até trocar.
  const gameColumns = db.prepare('PRAGMA table_info(games)').all().map((c) => c.name)
  if (!gameColumns.includes('art')) {
    db.exec(`ALTER TABLE games ADD COLUMN art TEXT NOT NULL DEFAULT ''`)
    db.exec('UPDATE games SET art = character_image')
  }

  // 3) Banners da página /jogo: antes eram montados com os jogos publicados
  //    (um banner por jogo). Copia esses banners para a tabela nova, uma vez,
  //    para o site continuar igual.
  if (!getMeta(db, 'banners_from_games')) {
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM banners WHERE page = 'jogos'`).get()
    if (total === 0) copyGameBanners(db)
    setMeta(db, 'banners_from_games', 'ok')
  }

  // 4) Trevo Team: coluna is_trevo e a desenvolvedora da própria Trevo
  const devColumns = db.prepare('PRAGMA table_info(developers)').all().map((c) => c.name)
  if (!devColumns.includes('is_trevo')) {
    db.exec('ALTER TABLE developers ADD COLUMN is_trevo INTEGER NOT NULL DEFAULT 0')
  }
  ensureTrevo(db)

  // 5) Cards do topo da página About: começam com um texto inicial, uma vez só
  //    (se a equipe apagar pelo painel, não voltam quando o servidor reinicia)
  if (!getMeta(db, 'about_cards')) {
    if (count(db, 'about_cards') === 0) {
      const insert = db.prepare('INSERT INTO about_cards (position, image, title, subtitle, text) VALUES (?, ?, ?, ?, ?)')
      DEFAULT_ABOUT_CARDS.forEach((c, i) => insert.run(i, c.image, c.title, c.subtitle, c.text))
    }
    setMeta(db, 'about_cards', 'ok')
  }

  // 6) Banners do Blog, do Sobre e do Contact Us: bancos antigos só aceitavam
  //    'home' e 'jogos'. O SQLite não muda essa regra numa tabela pronta, então a
  //    tabela é refeita com a regra nova, copiando todos os banners que já existem.
  const { sql: bannersSql = '' } = db.prepare(`SELECT sql FROM sqlite_master WHERE name = 'banners'`).get() || {}
  if (!bannersSql.includes("'contato'")) {
    db.exec('BEGIN')
    try {
      db.exec(bannersTable('banners_new'))
      db.exec(`INSERT INTO banners_new (id, page, position, image, alt, link, created_at)
               SELECT id, page, position, image, alt, link, created_at FROM banners`)
      db.exec('DROP TABLE banners')
      db.exec('ALTER TABLE banners_new RENAME TO banners')
      db.exec('CREATE INDEX IF NOT EXISTS banners_page ON banners (page, position)')
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }

  db.exec('CREATE INDEX IF NOT EXISTS users_developer ON users (developer_id)')
  db.exec('CREATE INDEX IF NOT EXISTS posts_developer ON posts (developer_id)')
}

/** Abre (ou cria) o banco. Use ':memory:' nos testes. */
export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON;')
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;')
  db.exec(SCHEMA)
  migrate(db)
  return db
}

/** Cria a conta de admin da Trevo na primeira vez (se ainda não existir nenhum admin). */
export function ensureAdmin(db, email, password) {
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM users WHERE role = 'admin'`).get()
  if (total > 0) return false
  if (!email || !password) {
    console.warn('⚠️  Nenhuma conta criada: preencha ADMIN_EMAIL e ADMIN_PASSWORD no .env.')
    return false
  }
  db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')`).run(email, hashPassword(password))
  return true
}

/**
 * Garante que existe a desenvolvedora da Trevo Team (sempre, mesmo sem exemplos):
 * - se já houver uma marcada, não faz nada;
 * - se houver uma chamada "Trevo Team", marca essa;
 * - senão, cria com os integrantes que estavam fixos na página About.
 */
function ensureTrevo(db) {
  if (db.prepare('SELECT 1 FROM developers WHERE is_trevo = 1').get()) return
  const byName = db.prepare(`SELECT id FROM developers WHERE lower(name) = 'trevo team'`).get()
  if (byName) {
    db.prepare('UPDATE developers SET is_trevo = 1 WHERE id = ?').run(byName.id)
    return
  }
  db.prepare(`INSERT INTO developers (name, description, active_devs, socials, members, is_trevo)
              VALUES (?, ?, ?, ?, ?, 1)`)
    .run(TREVO_TEAM.name, TREVO_TEAM.description, TREVO_TEAM.members.length, '[]', JSON.stringify(TREVO_TEAM.members))
}

/** Cria um banner na página /jogo para cada jogo publicado (imagem, nome e link do jogo) */
function copyGameBanners(db) {
  const insert = db.prepare(`INSERT INTO banners (page, position, image, alt, link) VALUES ('jogos', ?, ?, ?, ?)`)
  const games = db.prepare(`SELECT slug, title, banner FROM games WHERE status = 'publicado' ORDER BY created_at, id`).all()
  games.forEach((g, i) => insert.run(i, g.banner, g.title, `/jogo/${g.slug}`))
}

// ===============================================
// EXEMPLOS
// ===============================================

const getMeta = (db, key) => db.prepare('SELECT value FROM meta WHERE key = ?').get(key)?.value
const setMeta = (db, key, value) =>
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
const count = (db, table) => db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total

/**
 * Coloca o conteúdo de exemplo (fictício) no banco, UMA vez só:
 * - posts e desenvolvedoras: se ainda não houver nenhum post;
 * - jogos: se ainda não houver nenhum jogo (bancos antigos ganham os 3 jogos
 *   que antes ficavam fixos no site).
 * Cada parte é anotada na tabela "meta". Assim, se a equipe apagar todos os
 * exemplos pelo painel, eles não voltam quando o servidor reinicia.
 * Devolve true se criou alguma coisa.
 */
export function seedExamples(db) {
  let created = false

  if (!getMeta(db, 'seed_posts')) {
    if (count(db, 'posts') === 0) {
      seedPosts(db)
      created = true
    }
    setMeta(db, 'seed_posts', 'ok')
  }

  if (!getMeta(db, 'seed_games')) {
    if (count(db, 'games') === 0) {
      seedGames(db)
      created = true
    }
    setMeta(db, 'seed_games', 'ok')
  }

  return created
}

function seedPosts(db) {
  const insertDev = db.prepare(`
    INSERT INTO developers (name, description, active_devs, socials, members)
    VALUES (:name, :description, :activeDevs, :socials, :members)`)
  // 'trevo' = a própria Trevo Team (criada antes, em ensureTrevo)
  const devIds = { trevo: db.prepare('SELECT id FROM developers WHERE is_trevo = 1').get()?.id ?? null }
  for (const dev of EXAMPLE_DEVELOPERS) {
    const { lastInsertRowid } = insertDev.run({
      name: dev.name,
      description: dev.description,
      activeDevs: dev.activeDevs,
      socials: JSON.stringify(dev.socials),
      members: JSON.stringify(dev.members),
    })
    devIds[dev.key] = Number(lastInsertRowid)
  }

  const insertPost = db.prepare(`
    INSERT INTO posts (slug, type, title, excerpt, subtitle, body, author_name, developer_id, status, published_at)
    VALUES (:slug, :type, :title, :excerpt, :subtitle, :body, :authorName, :developerId, 'publicado', :publishedAt)`)
  for (const { developerKey, ...post } of EXAMPLE_POSTS) {
    insertPost.run({ ...post, developerId: devIds[developerKey] })
  }
}

/** Jogos de exemplo, ligados às desenvolvedoras de exemplo pelo nome (se existirem) */
function seedGames(db) {
  const findDev = db.prepare('SELECT id FROM developers WHERE name = ?')
  const insertGame = db.prepare(`
    INSERT INTO games (slug, title, subtitle, developer_id, character, color, description, genre, rating,
      theme, platforms, quote, screenshots, about, characters, status)
    VALUES (:slug, :title, :subtitle, :developerId, :character, :color, :description, :genre, :rating,
      :theme, :platforms, :quote, '[]', :about, :characters, 'publicado')`)
  for (const { developerName, platforms, characters, ...game } of EXAMPLE_GAMES) {
    insertGame.run({
      ...game,
      developerId: findDev.get(developerName)?.id ?? null,
      platforms: JSON.stringify(platforms),
      characters: JSON.stringify(characters),
    })
  }
  // Banners da página /jogo para os jogos de exemplo (se ainda não houver nenhum)
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM banners WHERE page = 'jogos'`).get()
  if (total === 0) copyGameBanners(db)
}