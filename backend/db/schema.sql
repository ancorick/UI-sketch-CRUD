-- =====================================================================
--  Event Hub — схема базы данных (PostgreSQL 17)
--
--  Это ГЛАВНЫЙ файл про данные: все таблицы, все поля, все правила.
--  Читать сверху вниз: типы-перечисления → таблицы → триггеры → индексы.
--
--  Применяется командой:  npm run db:reset
--  (удаляет ВСЁ и создаёт заново, затем заливает тестовые данные из seed.js)
-- =====================================================================

-- ---------- 0. Очистка (чтобы скрипт можно было запускать много раз) ----------
DROP TABLE IF EXISTS
  mail_outbox, auth_tokens, audit_log, checklist_items, checklists, email_templates,
  post_likes, posts, feedback, registrations, events, settings, users
CASCADE;
DROP TYPE IF EXISTS user_role, user_status, event_status, event_kind, registration_status, post_status, post_type CASCADE;
DROP FUNCTION IF EXISTS set_updated_at CASCADE;


-- ---------- 1. Перечисления (ENUM): допустимые значения статусов и ролей ----------
-- База сама не даст записать, например, role = 'superman'.

CREATE TYPE user_role AS ENUM (
  'guest',    -- обычный пользователь «с улицы»
  'student',  -- студент: определяется по домену почты (settings.student_domains)
  'teacher',  -- преподаватель: создаёт СВОИ занятия/ивенты для студентов, публикует только через проверку админа
  'staff',    -- организатор: создаёт ивенты, отмечает вход, пишет посты
  'admin'     -- админ: управляет всем, подтверждает pending-аккаунты и посты
);

CREATE TYPE user_status AS ENUM (
  'pending',   -- создан, ждёт подтверждения админом (если включено в settings)
  'active',    -- может входить
  'blocked',   -- заблокирован админом
  'rejected',  -- админ отклонил заявку
  'deleted'    -- пользователь сам удалил аккаунт (мягкое удаление, данные обезличены)
);

CREATE TYPE event_status AS ENUM (
  'draft',      -- черновик, виден только организаторам
  'pending',    -- отправлен на модерацию (если settings.require_event_approval)
  'published',  -- опубликован, на него можно записаться
  'cancelled',  -- отменён (вместо удаления, если уже есть регистрации)
  'done'        -- прошёл
);

-- Ивент — это не только мероприятие: преподаватель может провести занятие или консультацию для своих студентов
CREATE TYPE event_kind AS ENUM (
  'event',         -- мероприятие (открытый день, вечер профессий, воркшоп)
  'lesson',        -- занятие преподавателя
  'consultation'   -- консультация / разбор
);

CREATE TYPE registration_status AS ENUM (
  'active',     -- билет действует
  'cancelled'   -- билет аннулирован админом
);

CREATE TYPE post_status AS ENUM (
  'pending',    -- ждёт модерации админом
  'published',  -- виден в ленте
  'rejected',   -- отклонён (причина в review_note)
  'hidden'      -- скрыт админом из ленты (мягкое удаление)
);

CREATE TYPE post_type AS ENUM ('announcement', 'results', 'story', 'notice', 'tip');
-- announcement = Анонс, results = Итоги, story = История, notice = Объявление, tip = Совет


-- ---------- 2. Таблицы ----------

-- 2.1 Пользователи (аккаунты). Гость БЕЗ аккаунта сюда не попадает — он есть только в registrations.
CREATE TABLE users (
  id             SERIAL       PRIMARY KEY,
  first_name     VARCHAR(60)  NOT NULL,
  last_name      VARCHAR(60)  NOT NULL,
  email          VARCHAR(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash  TEXT         NOT NULL,          -- НЕ пароль, а bcrypt-хеш. Сам пароль нигде не хранится.
  phone          VARCHAR(30),
  role           user_role    NOT NULL DEFAULT 'guest',      -- ДЕЙСТВУЮЩАЯ роль (даёт права)
  requested_role user_role,                                  -- какую роль человек ПОПРОСИЛ при регистрации;
                                                             -- админ подтверждает её, меняет на другую или отклоняет заявку
  status         user_status  NOT NULL DEFAULT 'active',
  status_reason  TEXT,                           -- почему отклонён / заблокирован (видит админ)
  approved_by    INT          REFERENCES users(id) ON DELETE SET NULL,
  approved_at    TIMESTAMPTZ,
  last_login_at  TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,                -- когда человек подтвердил почту по ссылке из письма (NULL = не подтвердил)
  deleted_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2.2 Настройки сайта. Ровно ОДНА строка (id всегда = 1).
CREATE TABLE settings (
  id                          INT          PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand                       VARCHAR(60)  NOT NULL DEFAULT 'PICSART ACADEMY',
  student_domains             TEXT[]       NOT NULL DEFAULT ARRAY['student.am'],
  default_capacity            INT          NOT NULL DEFAULT 50 CHECK (default_capacity > 0),
  guest_registration_enabled  BOOLEAN      NOT NULL DEFAULT true,   -- можно ли брать билет без аккаунта
  require_account_approval    BOOLEAN      NOT NULL DEFAULT true,   -- новые аккаунты = pending
  require_post_approval       BOOLEAN      NOT NULL DEFAULT true,   -- посты организаторов = pending
  require_event_approval      BOOLEAN      NOT NULL DEFAULT true,   -- ивенты организаторов = pending (у преподавателей — всегда)
  updated_by                  INT          REFERENCES users(id) ON DELETE SET NULL,
  updated_at                  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2.3 Ивенты (события)
CREATE TABLE events (
  id             SERIAL        PRIMARY KEY,
  kind           event_kind    NOT NULL DEFAULT 'event',      -- мероприятие / занятие / консультация
  title          VARCHAR(140)  NOT NULL DEFAULT '',
  about          TEXT          NOT NULL DEFAULT '',
  event_date     DATE,                              -- у черновика может не быть даты
  event_time     TIME,
  place          VARCHAR(200)  NOT NULL DEFAULT '',
  is_online      BOOLEAN       NOT NULL DEFAULT false,
  price          INT           NOT NULL DEFAULT 0 CHECK (price >= 0),    -- в драмах, 0 = бесплатно
  capacity       INT           NOT NULL CHECK (capacity > 0),
  students_only  BOOLEAN       NOT NULL DEFAULT false,                   -- закрытый ивент для студентов
  tags           TEXT[]        NOT NULL DEFAULT '{}',
  cover_url      TEXT,
  ask_phone      BOOLEAN       NOT NULL DEFAULT false,  -- поле «Телефон» в форме регистрации
  ask_source     BOOLEAN       NOT NULL DEFAULT false,  -- поле «Откуда узнали»
  status         event_status  NOT NULL DEFAULT 'draft',
  review_note    TEXT,                                  -- комментарий модератора при отклонении
  cancel_reason  TEXT,
  created_by     INT           REFERENCES users(id) ON DELETE SET NULL,  -- автор: по нему «мой ивент»
  approved_by    INT           REFERENCES users(id) ON DELETE SET NULL,
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- Правило: всё, что не черновик, обязано иметь название, дату и место.
  CONSTRAINT events_ready_check CHECK (
    status = 'draft' OR (title <> '' AND event_date IS NOT NULL AND place <> '')
  )
);

-- 2.4 Регистрации = билеты. Гость без аккаунта: user_id = NULL, данные лежат прямо в строке.
CREATE TABLE registrations (
  id             SERIAL        PRIMARY KEY,
  -- Код билета, он же содержимое QR. Случайный, чтобы его нельзя было угадать перебором.
  code           VARCHAR(20)   NOT NULL UNIQUE DEFAULT ('EH-' || upper(substr(md5(random()::text), 1, 8))),
  -- ON DELETE RESTRICT: ивент с регистрациями удалить НЕЛЬЗЯ — только отменить (принятое решение).
  event_id       INT           NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  user_id        INT           REFERENCES users(id) ON DELETE SET NULL,
  first_name     VARCHAR(60)   NOT NULL,
  last_name      VARCHAR(60)   NOT NULL,
  email          VARCHAR(254)  NOT NULL CHECK (email = lower(email)),
  phone          VARCHAR(30),
  source         VARCHAR(200),                       -- «откуда узнали»
  status         registration_status NOT NULL DEFAULT 'active',
  checked_in_at  TIMESTAMPTZ,                        -- время прохода на входе (NULL = не пришёл)
  checked_in_by  INT           REFERENCES users(id) ON DELETE SET NULL,
  crm_sent_at    TIMESTAMPTZ,                        -- когда передан лидом в Navigator CRM
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)                           -- одна почта = один билет на ивент
);

-- 2.5 Отзывы. Один отзыв на один билет. Видят только staff и admin, удаляет только admin.
CREATE TABLE feedback (
  id               SERIAL       PRIMARY KEY,
  registration_id  INT          NOT NULL UNIQUE REFERENCES registrations(id) ON DELETE CASCADE,
  rating           SMALLINT     NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text             TEXT         NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2.6 Посты в ленту
CREATE TABLE posts (
  id             SERIAL        PRIMARY KEY,
  author_id      INT           REFERENCES users(id) ON DELETE SET NULL,
  author_name    VARCHAR(100)  NOT NULL,              -- подпись: «Picsart Academy», «Анна Саакян»
  author_title   VARCHAR(100)  NOT NULL DEFAULT '',   -- «Организатор», «Выпускница, спикер»
  type           post_type     NOT NULL DEFAULT 'announcement',
  text           TEXT          NOT NULL CHECK (length(trim(text)) > 0),
  event_id       INT           REFERENCES events(id) ON DELETE SET NULL,  -- ссылка «Открыть ивент»
  students_only  BOOLEAN       NOT NULL DEFAULT false,
  pinned         BOOLEAN       NOT NULL DEFAULT false,
  status         post_status   NOT NULL DEFAULT 'pending',
  review_note    TEXT,
  approved_by    INT           REFERENCES users(id) ON DELETE SET NULL,
  approved_at    TIMESTAMPTZ,
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 2.7 Лайки постов (связь «многие ко многим»: пользователь ↔ пост)
CREATE TABLE post_likes (
  post_id     INT          NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)                     -- один человек — один лайк
);

-- 2.8 Шаблоны писем. Ровно три штуки: создавать и удалять НЕЛЬЗЯ, только править.
CREATE TABLE email_templates (
  key         VARCHAR(20)   PRIMARY KEY CHECK (key IN ('confirm', 'remind', 'after')),
  subject     VARCHAR(200)  NOT NULL,
  body        TEXT          NOT NULL,
  updated_by  INT           REFERENCES users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 2.9 Чек-листы организатора (Выпускной, Визиты партнёров, ...)
CREATE TABLE checklists (
  id           SERIAL        PRIMARY KEY,
  title        VARCHAR(100)  NOT NULL,
  description  TEXT          NOT NULL DEFAULT '',
  created_by   INT           REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE checklist_items (
  id            SERIAL        PRIMARY KEY,
  checklist_id  INT           NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
  text          VARCHAR(200)  NOT NULL,
  done          BOOLEAN       NOT NULL DEFAULT false,
  position      INT           NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 2.10 Журнал действий. Только запись и чтение: менять историю нельзя.
CREATE TABLE audit_log (
  id          BIGSERIAL    PRIMARY KEY,
  actor_id    INT          REFERENCES users(id) ON DELETE SET NULL,  -- NULL = система или гость
  action      VARCHAR(60)  NOT NULL,                                -- 'event.publish', 'user.approve', ...
  entity      VARCHAR(30)  NOT NULL,                                -- 'event', 'user', 'post', ...
  entity_id   INT,
  details     JSONB        NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);


-- 2.11 Демо-почта: все письма, которые «отправил» сервер. Настоящей отправки нет —
-- письма лежат здесь, а сайт показывает их на экране «Почта (демо)». Так работают Mailpit / MailHog при разработке.
CREATE TABLE mail_outbox (
  id          SERIAL        PRIMARY KEY,
  to_email    VARCHAR(254)  NOT NULL,
  kind        VARCHAR(20)   NOT NULL CHECK (kind IN ('ticket', 'remind', 'after', 'cancel', 'test', 'reset', 'verify', 'account')),
  subject     VARCHAR(200)  NOT NULL,
  body        TEXT          NOT NULL,
  link        TEXT,                                   -- кнопка в письме: адрес экрана сайта, например #/ticket/EH-...
  link_label  VARCHAR(60),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 2.12 Одноразовые ссылки из писем: сброс пароля и подтверждение почты.
-- Храним НЕ сам токен, а его SHA-256: даже утечка базы не даст войти по чужой ссылке.
CREATE TABLE auth_tokens (
  id          SERIAL        PRIMARY KEY,
  user_id     INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        VARCHAR(10)   NOT NULL CHECK (kind IN ('reset', 'verify')),
  token_hash  CHAR(64)      NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ   NOT NULL,
  used_at     TIMESTAMPTZ,                            -- ссылка одноразовая: после использования не работает
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ---------- 3. Триггер: updated_at обновляется сам при любом UPDATE ----------
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at           BEFORE UPDATE ON users           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER settings_updated_at        BEFORE UPDATE ON settings        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER events_updated_at          BEFORE UPDATE ON events          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER registrations_updated_at   BEFORE UPDATE ON registrations   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER feedback_updated_at        BEFORE UPDATE ON feedback        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER posts_updated_at           BEFORE UPDATE ON posts           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER email_templates_updated_at BEFORE UPDATE ON email_templates FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER checklists_updated_at      BEFORE UPDATE ON checklists      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER checklist_items_updated_at BEFORE UPDATE ON checklist_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ---------- 4. Индексы: ускоряют частые выборки ----------
CREATE INDEX users_status_idx          ON users (status);
CREATE INDEX events_status_date_idx    ON events (status, event_date);
CREATE INDEX events_created_by_idx     ON events (created_by);
CREATE INDEX registrations_event_idx   ON registrations (event_id);
CREATE INDEX registrations_user_idx    ON registrations (user_id);
CREATE INDEX registrations_email_idx   ON registrations (email);
CREATE INDEX posts_status_idx          ON posts (status, pinned, published_at);
CREATE INDEX checklist_items_list_idx  ON checklist_items (checklist_id, position);
CREATE INDEX audit_log_created_idx     ON audit_log (created_at DESC);
CREATE INDEX mail_outbox_to_idx        ON mail_outbox (to_email, id DESC);
CREATE INDEX auth_tokens_user_idx      ON auth_tokens (user_id, kind);
