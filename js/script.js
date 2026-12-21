'use strict';

// Sapience, книжный магазин. Скрипт без библиотек.

const $ = (id) => document.getElementById(id);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const GENRES = {
  prose: 'Проза',
  detective: 'Детектив',
  scifi: 'Фантастика',
  fantasy: 'Фэнтези',
  nonfiction: 'Нон-фикшн',
  poetry: 'Поэзия'
};

const deliveryNames = {
  courier: 'курьером',
  pickup: 'самовывозом',
  post: 'Почтой России'
};

const orderLabels = {
  name: 'имя и фамилию',
  email: 'email',
  city: 'город доставки',
  giftCount: 'подарочную упаковку',
  delivery: 'способ получения',
  address: 'адрес или комментарий',
  consent: 'согласие на обработку данных'
};

const orderNames = ['name', 'email', 'city', 'giftCount', 'delivery', 'address', 'consent'];
const MAX_QTY = 99;
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

let cart = [];
let currentFilter = 'all';
let currentQuery = '';
let lastFocused = null;

// элементы страницы
const menu = $('siteNav'), burger = $('burger'), overlay = $('overlay');
const cartDrawer = $('cart'), cartButton = $('cartOpen'), cartClose = $('cartClose'), cartCheckout = $('cartCheckout');
const cartCount = $('cartCount'), cartTitleCount = $('cartTitleCount'), cartTotal = $('cartTotal');
const cartItemsBox = $('cartItems'), cartEmptyBox = $('cartEmpty'), cartFooter = $('cartFoot'), cartEmptyButton = $('cartEmptyCatalog');

const catalog = $('catalog'), catalogGrid = $('catalogGrid'), catalogEmpty = $('catalogEmpty');
const resetButton = $('resetFilters'), filtersBox = document.querySelector('.catalog__filters');
const filterButtons = $$('.filter-btn');
const searchInput = $('catalogSearch'), searchClear = $('searchClear');
const diaryTable = $('diaryTable');

const addBookForm = $('addBookForm'), addBookStatus = $('addBookStatus');
const bookInputs = {
  bookTitle: $('bookTitle'),
  bookAuthor: $('bookAuthor'),
  bookGenre: $('bookGenre'),
  bookPrice: $('bookPrice')
};

const orderForm = $('orderForm'), orderSubmit = $('orderSubmit'), formNote = $('formNote'), formMessage = $('formMessage');
const orderFields = {
  name: $('orderName'),
  email: $('orderEmail'),
  city: $('orderCity'),
  giftCount: $('orderGift'),
  address: $('orderAddress'),
  consent: $('orderConsent')
};
const deliveryRadios = $$('input[name="delivery"]');
const orderErrors = {
  name: $('orderNameError'),
  email: $('orderEmailError'),
  city: $('orderCityError'),
  giftCount: $('orderGiftError'),
  delivery: $('orderDeliveryError'),
  address: $('orderAddressError'),
  consent: $('orderConsentError')
};

const pageBlocks = [document.querySelector('.skip-link'), $('header'), $('main'), $('contacts')];

// страховка для текста, который вставляется в HTML
function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function formatPrice(value) {
  return Math.round(value).toLocaleString('ru-RU') + ' ₽';
}

function plural(count, one, few, many) {
  const lastTwo = count % 100;
  const lastOne = count % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return many;
  if (lastOne === 1) return one;
  if (lastOne >= 2 && lastOne <= 4) return few;
  return many;
}

function getCards() {
  return $$('.book-card');
}

function findCard(id) {
  return getCards().find((card) => card.dataset.id === id) || null;
}

// мобильное меню
function openMenu() {
  menu.classList.add('is-open');
  burger.classList.add('is-open');
  burger.setAttribute('aria-expanded', 'true');
  burger.setAttribute('aria-label', 'Закрыть меню');
  const firstLink = menu.querySelector('.nav__link');
  if (firstLink) firstLink.focus();
}

function closeMenu(returnFocus) {
  menu.classList.remove('is-open');
  burger.classList.remove('is-open');
  burger.setAttribute('aria-expanded', 'false');
  burger.setAttribute('aria-label', 'Открыть меню');
  if (returnFocus) burger.focus();
}

burger.addEventListener('click', () => {
  if (menu.classList.contains('is-open')) closeMenu(false);
  else openMenu();
});

$$('.nav__link', menu).forEach((link) => {
  link.addEventListener('click', () => closeMenu(false));
});

window.addEventListener('resize', () => {
  if (window.innerWidth >= 900 && menu.classList.contains('is-open')) closeMenu(false);
});

// корзина
function setPageInert(value) {
  pageBlocks.forEach((block) => {
    if (block) block.inert = value;
  });
}

function openCart(opener) {
  lastFocused = opener;
  closeMenu(false);
  cartDrawer.inert = false;
  cartDrawer.setAttribute('aria-hidden', 'false');
  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('is-open');
  cartDrawer.classList.add('is-open');
  document.body.classList.add('no-scroll');
  setPageInert(true);
  cartClose.focus({ preventScroll: true });
}

function closeCart(returnFocus) {
  if (!cartDrawer.classList.contains('is-open')) return;
  overlay.classList.remove('is-open');
  cartDrawer.classList.remove('is-open');
  overlay.setAttribute('aria-hidden', 'true');
  cartDrawer.setAttribute('aria-hidden', 'true');
  cartDrawer.inert = true;
  document.body.classList.remove('no-scroll');
  setPageInert(false);
  if (returnFocus && lastFocused) lastFocused.focus({ preventScroll: true });
}

function getCartCount() {
  return cart.reduce((sum, item) => sum + item.qty, 0);
}

function getCartTotal() {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function findCartItem(id) {
  return cart.find((item) => item.id === id);
}

function cartItemHtml(item) {
  const title = esc(item.title);
  return `
    <li class="cart-item" data-id="${esc(item.id)}">
      <img class="cart-item__img" src="${esc(item.cover)}" alt="Обложка книги «${title}»" width="56" height="84" loading="lazy">
      <div class="cart-item__info">
        <p class="cart-item__title">${title}</p>
        <p class="cart-item__author">${esc(item.author)}</p>
        <div class="cart-item__controls">
          <div class="qty" role="group" aria-label="Количество книги «${title}»">
            <button class="qty__btn" type="button" data-action="decrease" aria-label="Уменьшить количество книги «${title}»">−</button>
            <span class="qty__value" aria-live="polite">${item.qty}</span>
            <button class="qty__btn" type="button" data-action="increase" aria-label="Увеличить количество книги «${title}»">+</button>
          </div>
          <button class="cart-item__remove" type="button" data-action="remove" aria-label="Удалить книгу «${title}» из корзины">Удалить</button>
        </div>
      </div>
      <p class="cart-item__price">${formatPrice(item.price * item.qty)}</p>
    </li>`;
}

function updateBookButtons() {
  getCards().forEach((card) => {
    const button = card.querySelector('[data-action="add-to-cart"]');
    if (!button) return;
    const item = findCartItem(card.dataset.id);
    if (item) {
      button.textContent = 'В корзине · ' + item.qty;
      button.classList.add('is-added');
      button.setAttribute('aria-label', 'В корзине · ' + item.qty + ' — добавить ещё книгу «' + card.dataset.title + '» в корзину');
    } else {
      button.textContent = 'В корзину';
      button.classList.remove('is-added');
      button.setAttribute('aria-label', 'В корзину — добавить книгу «' + card.dataset.title + '» в корзину');
    }
  });
}

function renderCart() {
  cartItemsBox.textContent = '';
  const count = getCartCount();
  cartCount.textContent = count;
  cartTitleCount.textContent = count;
  cartButton.setAttribute('aria-label', 'Корзина ' + count + ' — открыть');
  cartTotal.textContent = formatPrice(getCartTotal());
  cartEmptyBox.hidden = cart.length > 0;
  cartFooter.hidden = cart.length === 0;

  if (cart.length > 0) {
    const list = document.createElement('ul');
    list.className = 'cart-list';
    list.innerHTML = cart.map(cartItemHtml).join('');
    cartItemsBox.append(list);
  }

  updateBookButtons();
  updateOrderForm();
}

function addToCart(id) {
  const card = findCard(id);
  if (!card) return;
  const item = findCartItem(id);
  if (item) {
    if (item.qty < MAX_QTY) item.qty += 1;
  } else {
    const image = card.querySelector('.book-card__img');
    cart.push({
      id: id,
      title: card.dataset.title,
      author: card.dataset.author,
      price: Number(card.dataset.price),
      cover: image ? image.getAttribute('src') : 'assets/images/cover-custom.webp',
      qty: 1
    });
  }
  renderCart();
}

function changeQuantity(id, delta) {
  const item = findCartItem(id);
  if (!item) return;
  const next = item.qty + delta;
  if (next <= 0) cart = cart.filter((entry) => entry.id !== id);
  else if (next <= MAX_QTY) item.qty = next;
  renderCart();
}

function removeFromCart(id) {
  cart = cart.filter((item) => item.id !== id);
  renderCart();
}

cartButton.addEventListener('click', () => openCart(cartButton));
cartClose.addEventListener('click', () => closeCart(true));
overlay.addEventListener('click', () => closeCart(true));
cartCheckout.addEventListener('click', () => closeCart(false));

cartEmptyButton.addEventListener('click', () => {
  closeCart(false);
  catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => searchInput.focus({ preventScroll: true }), 350);
});

cartItemsBox.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('.cart-item');
  if (!row) return;
  const id = row.dataset.id;
  if (button.dataset.action === 'increase') changeQuantity(id, 1);
  else if (button.dataset.action === 'decrease') changeQuantity(id, -1);
  else if (button.dataset.action === 'remove') removeFromCart(id);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (cartDrawer.classList.contains('is-open')) closeCart(true);
  else if (menu.classList.contains('is-open')) closeMenu(true);
});

// каталог: фильтр и поиск сохраняю в адресе, чтобы работали ссылка и кнопка «назад»
function setFilter(filter) {
  currentFilter = filter;
  filterButtons.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function updateFiltersFade() {
  const moreToRight = filtersBox.scrollLeft + filtersBox.clientWidth < filtersBox.scrollWidth - 2;
  filtersBox.classList.toggle('has-more', moreToRight);
}

function applyCatalog() {
  let visible = 0;
  let matched = 0;

  getCards().forEach((card) => {
    const genreOk = currentFilter === 'all' || card.dataset.genre === currentFilter;
    const text = (card.dataset.title + ' ' + card.dataset.author).toLowerCase();
    const queryOk = currentQuery === '' || text.includes(currentQuery);
    const hidden = !(genreOk && queryOk);
    const available = card.dataset.available !== 'false';
    card.classList.toggle('is-filtered-out', hidden);
    card.classList.toggle('is-unavailable', !available);
    if (!hidden) {
      matched += 1;
      if (available) visible += 1;
    }
  });

  catalogEmpty.hidden = visible > 0;
  if (visible === 0) {
    const title = catalogEmpty.querySelector('.catalog__empty-title');
    const text = catalogEmpty.querySelector('.catalog__empty-text');
    if (matched > 0) {
      title.textContent = 'Все подходящие книги скрыты';
      text.textContent = 'Верните книгу в каталог в читательском дневнике или покажите все книги.';
      catalogEmpty.dataset.mode = 'hidden';
      resetButton.textContent = 'Показать все книги';
    } else {
      title.textContent = 'Ничего не нашлось';
      text.textContent = 'Попробуйте изменить запрос или выбрать другой жанр.';
      catalogEmpty.dataset.mode = 'empty';
      resetButton.textContent = 'Сбросить фильтры';
    }
  } else {
    catalogEmpty.removeAttribute('data-mode');
  }
}

function resetCatalogFilters(showHidden) {
  if (showHidden) getCards().forEach((card) => setCardVisible(card.dataset.id, true));
  setFilter('all');
  currentQuery = '';
  searchInput.value = '';
  searchClear.hidden = true;
}

function updateUrl(mode) {
  const params = new URLSearchParams(window.location.search);
  if (currentFilter === 'all') params.delete('genre');
  else params.set('genre', currentFilter);
  if (currentQuery === '') params.delete('q');
  else params.set('q', currentQuery);
  const query = params.toString();
  const url = window.location.pathname + (query ? '?' + query : '') + window.location.hash;
  if (mode === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
}

function loadCatalogFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const genre = params.get('genre') || 'all';
  const query = (params.get('q') || '').trim();
  const exists = filterButtons.some((button) => button.dataset.filter === genre);
  setFilter(exists ? genre : 'all');
  currentQuery = query.toLowerCase();
  searchInput.value = query;
  searchClear.hidden = query === '';
  applyCatalog();
}

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (currentFilter === button.dataset.filter) return;
    setFilter(button.dataset.filter);
    applyCatalog();
    updateUrl('push');
  });
});

searchInput.addEventListener('input', () => {
  currentQuery = searchInput.value.trim().toLowerCase();
  searchClear.hidden = searchInput.value === '';
  applyCatalog();
  updateUrl('replace');
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  currentQuery = '';
  searchClear.hidden = true;
  applyCatalog();
  updateUrl('replace');
  searchInput.focus();
});

resetButton.addEventListener('click', () => {
  resetCatalogFilters(catalogEmpty.dataset.mode === 'hidden');
  applyCatalog();
  updateUrl('replace');
  searchInput.focus();
});

window.addEventListener('popstate', loadCatalogFromUrl);
filtersBox.addEventListener('scroll', updateFiltersFade);
window.addEventListener('resize', updateFiltersFade);
window.addEventListener('load', updateFiltersFade);

catalogGrid.addEventListener('click', (event) => {
  const addButton = event.target.closest('[data-action="add-to-cart"]');
  if (addButton) {
    const card = addButton.closest('.book-card');
    if (card) addToCart(card.dataset.id);
    return;
  }
  const removeButton = event.target.closest('[data-action="remove-book"]');
  if (removeButton) {
    const card = removeButton.closest('.book-card');
    if (card) removeCustomBook(card);
  }
});

// читательский дневник
function setCardVisible(id, isVisible) {
  const card = findCard(id);
  if (card) card.dataset.available = isVisible ? 'true' : 'false';
  const button = diaryTable.querySelector('.table-btn[data-card="' + id + '"]');
  if (!button) return;
  const title = card ? card.dataset.title : '';
  button.setAttribute('aria-pressed', String(isVisible));
  button.textContent = isVisible ? 'Показана' : 'Скрыта';
  button.classList.toggle('is-shown', isVisible);
  button.classList.toggle('is-hidden-state', !isVisible);
  button.setAttribute('aria-label', isVisible
    ? 'Показана — скрыть книгу «' + title + '» в каталоге'
    : 'Скрыта — показать книгу «' + title + '» в каталоге');
}

diaryTable.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action="toggle-card"]');
  if (!button) return;
  const isVisible = button.getAttribute('aria-pressed') !== 'true';
  setCardVisible(button.dataset.card, isVisible);
  applyCatalog();
});

// форма «добавить свою книгу»
function getBookErrors() {
  const title = bookInputs.bookTitle.value.trim();
  const author = bookInputs.bookAuthor.value.trim();
  const genre = bookInputs.bookGenre.value;
  const priceText = bookInputs.bookPrice.value.trim();
  const price = Number(priceText);
  const errors = { bookTitle: '', bookAuthor: '', bookGenre: '', bookPrice: '' };

  if (title.length < 2) errors.bookTitle = title === '' ? 'Введите название книги.' : 'Название — минимум 2 символа.';
  if (author.length < 2) errors.bookAuthor = author === '' ? 'Введите имя автора.' : 'Имя автора — минимум 2 символа.';
  if (!GENRES[genre]) errors.bookGenre = 'Выберите жанр из списка.';
  if (priceText === '') errors.bookPrice = 'Укажите цену книги.';
  else if (!Number.isInteger(price) || price < 100 || price > 5000) errors.bookPrice = 'Цена — целое число от 100 до 5000 ₽.';
  return errors;
}

function showBookError(name, message) {
  const input = bookInputs[name];
  input.closest('.field').classList.toggle('has-error', message !== '');
  $(input.id + 'Error').textContent = message;
  input.setAttribute('aria-invalid', message !== '' ? 'true' : 'false');
}

function checkBookField(name) {
  const errors = getBookErrors();
  showBookError(name, errors[name]);
}

function setBookStatus(text, type) {
  addBookStatus.textContent = text;
  addBookStatus.className = 'add-book__status' + (type ? ' is-' + type : '');
}

function createCustomCard(book) {
  const title = esc(book.title);
  const card = document.createElement('article');
  card.className = 'book-card book-card--custom';
  card.dataset.id = book.id;
  card.dataset.title = book.title;
  card.dataset.author = book.author;
  card.dataset.genre = book.genre;
  card.dataset.price = String(book.price);
  card.dataset.available = 'true';
  card.dataset.custom = 'true';
  card.innerHTML = `
    <div class="book-card__cover">
      <img class="book-card__img" src="assets/images/cover-custom.webp" alt="Обложка книги «${title}»" width="600" height="900" loading="lazy">
      <button class="book-card__remove" type="button" data-action="remove-book" title="Удалить книгу из каталога" aria-label="Удалить книгу «${title}» из каталога">×</button>
    </div>
    <div class="book-card__body">
      <p class="book-card__genre">${GENRES[book.genre]}</p>
      <h3 class="book-card__title">${title}</h3>
      <p class="book-card__author">${esc(book.author)}</p>
      <div class="book-card__footer">
        <p class="book-card__price">${formatPrice(book.price)}</p>
        <button class="btn btn--card" type="button" data-action="add-to-cart" aria-label="В корзину — добавить книгу «${title}» в корзину">В корзину</button>
      </div>
    </div>`;
  return card;
}

function removeCustomBook(card) {
  const title = card.dataset.title;
  card.remove();
  cart = cart.filter((item) => item.id !== card.dataset.id);
  renderCart();
  applyCatalog();
  setBookStatus('Книга «' + title + '» удалена из каталога.', 'success');
}

addBookForm.addEventListener('focusout', (event) => {
  if (bookInputs[event.target.name]) checkBookField(event.target.name);
});

addBookForm.addEventListener('input', (event) => {
  const name = event.target.name;
  if (!bookInputs[name]) return;
  if ($(bookInputs[name].id + 'Error').textContent !== '') checkBookField(name);
  if (addBookStatus.textContent !== '') setBookStatus('', '');
});

addBookForm.addEventListener('change', (event) => {
  const name = event.target.name;
  if (!bookInputs[name]) return;
  if (name === 'bookGenre') checkBookField(name);
  if (addBookStatus.textContent !== '') setBookStatus('', '');
});

addBookForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const errors = getBookErrors();
  let firstInvalid = null;

  Object.keys(bookInputs).forEach((name) => {
    showBookError(name, errors[name]);
    if (errors[name] !== '' && !firstInvalid) firstInvalid = name;
  });

  if (firstInvalid) {
    setBookStatus('Проверьте выделенные поля — книга пока не добавлена.', 'error');
    bookInputs[firstInvalid].focus();
    return;
  }

  const book = {
    id: 'custom-' + Date.now(),
    title: bookInputs.bookTitle.value.trim(),
    author: bookInputs.bookAuthor.value.trim(),
    genre: bookInputs.bookGenre.value,
    price: Number(bookInputs.bookPrice.value)
  };

  const card = createCustomCard(book);
  catalogGrid.append(card);
  addBookForm.reset();
  Object.keys(bookInputs).forEach((name) => showBookError(name, ''));
  resetCatalogFilters(false);
  applyCatalog();
  updateUrl('replace');
  setBookStatus('Книга «' + book.title + '» добавлена в каталог.', 'success');
  window.requestAnimationFrame(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }));
});

// заказ учебный: после проверки просто показываю номер и честно пишу, что данные никуда не ушли
function getOrderErrors() {
  const name = orderFields.name.value.trim();
  const email = orderFields.email.value.trim();
  const city = orderFields.city.value;
  const giftText = orderFields.giftCount.value.trim();
  const giftNumber = Number(giftText);
  const address = orderFields.address.value.trim();
  const delivery = document.querySelector('input[name="delivery"]:checked');
  const consent = orderFields.consent.checked;
  const errors = { name: '', email: '', city: '', giftCount: '', delivery: '', address: '', consent: '' };

  if (name.length < 2) errors.name = 'Введите имя и фамилию (минимум 2 символа).';
  else if (!/^[А-Яа-яЁёA-Za-z\s-]+$/.test(name)) errors.name = 'Имя может содержать только буквы, пробел и дефис.';

  if (email === '') errors.email = 'Введите email.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Укажите email в формате name@domain.ru.';

  if (city === '') errors.city = 'Выберите город доставки.';

  if (giftText === '') errors.giftCount = 'Укажите количество книг (можно 0).';
  else if (!Number.isInteger(giftNumber) || giftNumber < 0 || giftNumber > 10) errors.giftCount = 'Введите целое число от 0 до 10.';

  if (!delivery) errors.delivery = 'Выберите способ получения.';
  if (address.length < 10) errors.address = 'Напишите подробнее: улица, дом, квартира.';
  if (!consent) errors.consent = 'Нужно согласие на обработку персональных данных.';
  return errors;
}

function showOrderError(name, message) {
  const isDelivery = name === 'delivery';
  const box = isDelivery ? orderForm.querySelector('[data-field-box="delivery"]') : orderFields[name].closest('.field');
  box.classList.toggle('has-error', message !== '');
  orderErrors[name].textContent = message;
  const inputs = isDelivery ? deliveryRadios : [orderFields[name]];
  inputs.forEach((input) => input.setAttribute('aria-invalid', message !== '' ? 'true' : 'false'));
}

function checkOrderField(name) {
  const errors = getOrderErrors();
  showOrderError(name, errors[name]);
}

function updateOrderForm() {
  const errors = getOrderErrors();
  const invalid = orderNames.filter((name) => errors[name] !== '');
  const count = getCartCount();
  const total = getCartTotal();
  const ready = count > 0 && invalid.length === 0;
  orderSubmit.disabled = !ready;

  let note = '';
  if (count === 0 && invalid.length > 0) note = 'Добавьте книги в корзину и заполните обязательные поля.';
  else if (count === 0) note = 'Корзина пуста — добавьте хотя бы одну книгу из каталога.';
  else if (invalid.length > 0) note = 'Осталось заполнить: ' + invalid.map((name) => orderLabels[name]).join(', ') + '.';
  else note = 'Всё готово: ' + count + ' ' + plural(count, 'книга', 'книги', 'книг') + ' на ' + formatPrice(total) + '.';

  formNote.textContent = note;
  formNote.classList.toggle('is-ready', ready);
  return errors;
}

function showFormMessage(title, text, type) {
  formMessage.innerHTML = '<strong>' + esc(title) + '</strong><span>' + esc(text) + '</span>';
  formMessage.className = 'form-message is-' + type;
  formMessage.hidden = false;
}

function handleOrderChange(event) {
  const name = event.target.dataset.field;
  if (!name) return;
  if (!formMessage.hidden) formMessage.hidden = true;
  if (event.type === 'focusout' || orderErrors[name].textContent !== '') checkOrderField(name);
  updateOrderForm();
}

orderForm.addEventListener('focusout', handleOrderChange);
orderForm.addEventListener('input', handleOrderChange);
orderForm.addEventListener('change', handleOrderChange);

orderForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const errors = getOrderErrors();
  let firstInvalid = null;

  orderNames.forEach((name) => {
    showOrderError(name, errors[name]);
    if (errors[name] !== '' && !firstInvalid) firstInvalid = name;
  });

  updateOrderForm();

  if (firstInvalid) {
    showFormMessage('Проверьте выделенные поля', 'Заказ пока не отправлен: исправьте ошибки в форме.', 'error');
    const input = firstInvalid === 'delivery' ? deliveryRadios[0] : orderFields[firstInvalid];
    input.focus();
    return;
  }

  if (getCartCount() === 0) {
    showFormMessage('Корзина пуста', 'Добавьте хотя бы одну книгу из каталога, чтобы оформить заказ.', 'error');
    return;
  }

  const name = orderFields.name.value.trim();
  const email = orderFields.email.value.trim();
  const count = getCartCount();
  const total = getCartTotal();
  const delivery = document.querySelector('input[name="delivery"]:checked');
  const orderNumber = 'MS-' + String(Date.now()).slice(-6);

  showFormMessage(
    'Демо-заказ № ' + orderNumber + ' проверен',
    name + ', ' + count + ' ' + plural(count, 'книга', 'книги', 'книг') + ' на ' + formatPrice(total) +
      '. Способ получения: ' + deliveryNames[delivery.value] + '. Это учебный проект: данные никуда не отправляются, письмо на ' +
      email + ' не придёт.',
    'success'
  );

  orderForm.reset();
  orderNames.forEach((field) => showOrderError(field, ''));
  cart = [];
  renderCart();
  formMessage.focus({ preventScroll: true });
});

// запуск
loadCatalogFromUrl();
renderCart();
updateFiltersFade();
