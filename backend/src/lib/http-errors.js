// Ошибки с HTTP-статусом. Бросаем их в любом месте (throw notFound()),
// а middleware/error-handler.js превращает их в JSON-ответ { error, fields }.
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields // { поле: 'что не так' } — для подсветки полей формы на фронте
  }
}

export const badRequest = (message = 'Неверный запрос', fields) => new HttpError(400, message, fields) // данные не прошли проверку
export const unauthorized = (message = 'Нужно войти в аккаунт') => new HttpError(401, message)      // кто ты? (нет/плохой токен)
export const forbidden = (message = 'Недостаточно прав') => new HttpError(403, message)             // знаю, кто ты, но тебе нельзя
export const notFound = (message = 'Не найдено') => new HttpError(404, message)                     // такой записи нет
export const conflict = message => new HttpError(409, message)                                       // нельзя в текущем состоянии
