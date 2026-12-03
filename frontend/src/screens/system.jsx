// Системные экраны: ошибки и состояния, которые могут случиться на любом экране.
// Каждому соответствует HTTP-статус ответа API.
import { go } from '../nav'
import { Button, Empty, Note, Skeleton, Spinner } from '../ui'

export const NotFound = () => (
  <Empty icon="404" title="Страница не найдена" action={<Button inline onClick={() => go('home')}>На главную</Button>}>
    Ссылка устарела или в ней опечатка.
  </Empty>
)

export const Forbidden = () => (
  <Empty icon="403" title="Нет доступа" action={<Button inline onClick={() => go('home')}>На главную</Button>}>
    У твоей роли нет прав на этот раздел. Если это ошибка — напиши администратору.
  </Empty>
)

export const Unauthorized = () => (
  <Empty icon="401" title="Нужно войти" action={<Button inline onClick={() => go('login', 'expired')}>Войти</Button>}>
    Сессия истекла или ты ещё не вошёл.
  </Empty>
)

export const ServerError = () => (
  <Empty icon="500" title="Что-то сломалось у нас" action={<Button inline variant="ghost">Попробовать снова</Button>}>
    Мы уже знаем об ошибке. Твои данные не потерялись.
  </Empty>
)

export const Offline = () => (
  <>
    <Note><b>Нет интернета.</b> Показываем то, что успели загрузить. Билеты с QR доступны офлайн.</Note>
    <Skeleton blocks={1} lines={3} />
  </>
)

export const Loading = () => (
  <>
    <Spinner />
    <p className="meta" style={{ textAlign: 'center' }}>Загружаем…</p>
  </>
)
