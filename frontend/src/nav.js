// Переход между экранами скетча: меняем адрес на #/id-экрана (App.jsx слушает hashchange).
// В настоящем приложении здесь был бы роутер (например, react-router).
export const go = (id, variant) => {
  window.location.hash = '/' + id + (variant ? '/' + variant : '')
}
