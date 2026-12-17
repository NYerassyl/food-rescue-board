const TOKEN_STORAGE_KEY = "food_rescue_token";

const PICTURES = {
  plov: "Plov",
  lagman: "Lagman",
  beshbarmak: "Beshbarmak",
  kuyrdak: "Kuyrdak",
  sushi: "Sushi",
  pizza: "Pizza",
  sendvich: "Sendvich",
};

const state = {
  category: "",
  organizationId: null,
  uploadedPhoto: null,
  token: localStorage.getItem(TOKEN_STORAGE_KEY) || "",
  user: null,
  currentView: "browse",
  offers: [],
  myOffers: [],
  myReservations: [],
  pendingDeleteOffer: null,
  activeOfferReservationsId: null,
};

const elements = {
  authControls: document.getElementById("auth-controls"),
  toastRegion: document.getElementById("toast-region"),
  navButtons: document.querySelectorAll(".nav-btn"),
  brandLink: document.getElementById("brand-link"),
  views: {
    browse: document.getElementById("view-browse"),
    organizations: document.getElementById("view-organizations"),
    "my-offers": document.getElementById("view-my-offers"),
    "my-reservations": document.getElementById("view-my-reservations"),
  },
  statActive: document.getElementById("stat-active"),
  statAvailable: document.getElementById("stat-available"),
  filterForm: document.getElementById("filter-form"),
  filterSearch: document.getElementById("filter-search-input"),
  categoryChips: document.querySelectorAll(".category-chip"),
  heroHeading: document.getElementById("hero-heading"),
  heroText: document.getElementById("hero-text"),
  offerImageOptions: document.getElementById("offer-image-options"),
  filterActiveOnly: document.getElementById("filter-active-only"),
  filterAvailableOnly: document.getElementById("filter-available-only"),
  filterResetBtn: document.getElementById("filter-reset-btn"),
  browseStatus: document.getElementById("browse-status"),
  offersGrid: document.getElementById("offers-grid"),
  myOffersStatus: document.getElementById("my-offers-status"),
  myOffersGrid: document.getElementById("my-offers-grid"),
  organizationsBack: document.getElementById("organizations-back-btn"),
  organizationsHeading: document.getElementById("organizations-heading"),
  organizationHours: document.getElementById("organization-hours"),
  organizationsStatus: document.getElementById("organizations-status"),
  organizationsGrid: document.getElementById("organizations-grid"),
  hoursForm: document.getElementById("hours-form"),
  hoursOpen: document.getElementById("hours-open"),
  hoursClose: document.getElementById("hours-close"),
  registerHours: document.getElementById("register-hours"),
  registerOpen: document.getElementById("register-open"),
  registerClose: document.getElementById("register-close"),
  offerOriginalPriceInput: document.getElementById("offer-original-price-input"),
  offerPriceInput: document.getElementById("offer-price-input"),
  offerPreparedInput: document.getElementById("offer-prepared-input"),
  offerDiscountPreview: document.getElementById("offer-discount-preview"),
  orgStats: document.getElementById("org-stats"),
  myReservationsStatus: document.getElementById("my-reservations-status"),
  myReservationsList: document.getElementById("my-reservations-list"),
  browseCreateBtn: document.getElementById("browse-create-btn"),
  myOffersCreateBtn: document.getElementById("my-offers-create-btn"),
  refreshReservationsBtn: document.getElementById("refresh-reservations-btn"),
  authModal: document.getElementById("auth-modal"),
  authModalTitle: document.getElementById("auth-modal-title"),
  authError: document.getElementById("auth-error"),
  authTabButtons: document.querySelectorAll("[data-auth-tab]"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  loginEmail: document.getElementById("login-email"),
  loginPassword: document.getElementById("login-password"),
  loginSubmitBtn: document.getElementById("login-submit-btn"),
  registerName: document.getElementById("register-name"),
  registerEmail: document.getElementById("register-email"),
  registerPassword: document.getElementById("register-password"),
  registerSubmitBtn: document.getElementById("register-submit-btn"),
  offerModal: document.getElementById("offer-modal"),
  offerModalTitle: document.getElementById("offer-modal-title"),
  offerFormError: document.getElementById("offer-form-error"),
  offerForm: document.getElementById("offer-form"),
  offerIdInput: document.getElementById("offer-id-input"),
  offerTitleInput: document.getElementById("offer-title-input"),
  offerDescriptionInput: document.getElementById("offer-description-input"),
  offerCategoryInput: document.getElementById("offer-category-input"),
  offerPortionsInput: document.getElementById("offer-portions-input"),
  offerLocationInput: document.getElementById("offer-location-input"),
  offerDeadlineInput: document.getElementById("offer-deadline-input"),
  offerSubmitBtn: document.getElementById("offer-submit-btn"),
  offerResModal: document.getElementById("offer-reservations-modal"),
  offerResTitle: document.getElementById("offer-res-modal-title"),
  offerResSubtitle: document.getElementById("offer-res-subtitle"),
  offerResStatus: document.getElementById("offer-res-status"),
  offerResList: document.getElementById("offer-res-list"),
  deleteModal: document.getElementById("delete-modal"),
  deleteModalText: document.getElementById("delete-modal-text"),
  deleteModalError: document.getElementById("delete-modal-error"),
  confirmDeleteBtn: document.getElementById("confirm-delete-btn"),
};

function clearNode(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined && text !== null) {
    el.textContent = String(text);
  }
  return el;
}

function isOrganization() {
  return Boolean(state.user && state.user.role === "organization");
}

function buildPicture(imageKey, photoUrl, label, className) {
  if (!photoUrl && !PICTURES[imageKey]) {
    return createEl("span", `${className} no-photo`, label);
  }
  const image = createEl("img", className);
  image.src = photoUrl || `/static/images/${imageKey}.jpg`;
  image.alt = "";
  return image;
}

const PHOTO_WIDTH = 800;
const PHOTO_HEIGHT = 600;

// Crops any picture to the 4:3 card shape and returns a small JPEG as a data URL.
// Drawing it again also drops hidden data such as the place where it was taken.
async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_WIDTH;
    canvas.height = PHOTO_HEIGHT;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    const scale = Math.max(PHOTO_WIDTH / image.naturalWidth, PHOTO_HEIGHT / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (PHOTO_WIDTH - width) / 2, (PHOTO_HEIGHT - height) / 2, width, height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch (_err) {
    throw new Error("This file could not be opened as a photo. Choose a JPG or PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function formatTimeLeft(isoString) {
  const minutes = Math.floor((new Date(isoString).getTime() - Date.now()) / 60000);
  if (minutes < 0) {
    return "Ended";
  }
  if (minutes < 60) {
    return `${Math.max(minutes, 1)} min left`;
  }
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min left`;
  }
  return `${Math.floor(minutes / (24 * 60))} d left`;
}

function showToast(message, variant = "success") {
  const toast = createEl("div", `toast toast-${variant}`);
  toast.setAttribute("role", variant === "error" ? "alert" : "status");
  const textNode = createEl("span", "", message);
  const closeBtn = createEl("button", "toast-close", "\u00d7");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.addEventListener("click", () => toast.remove());
  toast.append(textNode, closeBtn);
  elements.toastRegion.appendChild(toast);
  window.setTimeout(() => {
    if (toast.isConnected) {
      toast.remove();
    }
  }, 4500);
}

function extractErrorMessage(data, fallback) {
  if (!data) {
    return fallback;
  }
  if (typeof data.detail === "string") {
    return data.detail;
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : "";
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join("; ");
  }
  return fallback;
}

async function apiRequest(path, options = {}) {
  const headers = {
    Accept: "application/json",
    ...(options.headers || {}),
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (_err) {
    throw new Error("Network error. Please check that the FastAPI server is running.");
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && state.token && !path.startsWith("/api/auth/login")) {
      clearSession(false);
    }
    const fallback = `Request failed with status ${response.status}`;
    throw new Error(extractErrorMessage(data, fallback));
  }

  return data;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  renderAuthControls();
}

function clearSession(announce = true) {
  state.token = "";
  state.user = null;
  state.myOffers = [];
  state.myReservations = [];
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  renderAuthControls();
  if (announce) {
    showToast("You have been logged out.");
  }
  refreshActiveView();
}

function renderLoadingState(container, label) {
  clearNode(container);
  const box = createEl("div", "state-box");
  box.append(createEl("div", "spinner"), createEl("p", "", label));
  container.appendChild(box);
}

function renderEmptyState(container, heading, description, actionLabel, onAction) {
  clearNode(container);
  const box = createEl("div", "state-box");
  box.append(createEl("h3", "", heading), createEl("p", "", description));
  if (actionLabel && onAction) {
    const btn = createEl("button", "btn btn-primary", actionLabel);
    btn.type = "button";
    btn.addEventListener("click", onAction);
    box.appendChild(btn);
  }
  container.appendChild(box);
}

function renderErrorState(container, message, onRetry) {
  clearNode(container);
  const box = createEl("div", "state-box state-error");
  box.setAttribute("role", "alert");
  box.append(createEl("h3", "", "Could not load data"), createEl("p", "", message));
  if (onRetry) {
    const btn = createEl("button", "btn btn-secondary", "Try again");
    btn.type = "button";
    btn.addEventListener("click", onRetry);
    box.appendChild(btn);
  }
  container.appendChild(box);
}

function formatMoment(isoString) {
  const date = new Date(isoString);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(date);
  const dayStart = (value) => new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const days = Math.round((dayStart(date) - dayStart(new Date())) / 86400000);
  const names = { "-1": "Yesterday", 0: "Today", 1: "Tomorrow" };
  const day =
    names[days] || new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
  return `${day}, ${time}`;
}

function formatPrepared(isoString) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 60000));
  if (minutes >= 24 * 60) {
    return formatMoment(isoString);
  }
  const ago = minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
  return `${formatMoment(isoString)} (${ago})`;
}

function formatPrice(amount) {
  return amount === 0 ? "Free" : `${amount.toLocaleString("ru-RU")} \u20b8`;
}

function formatHours(opensAt, closesAt) {
  return opensAt && closesAt ? `${opensAt.slice(0, 5)}\u2013${closesAt.slice(0, 5)}` : "Hours not set";
}

function buildHours(opensAt, closesAt, isOpen) {
  const line = createEl("span", "hours", formatHours(opensAt, closesAt));
  if (isOpen !== null) {
    line.append(
      " ",
      createEl("span", isOpen ? "open-mark is-open" : "open-mark", isOpen ? "Open now" : "Closed now")
    );
  }
  return line;
}

function buildFacts(facts) {
  const list = createEl("dl", "offer-meta");
  facts.forEach(([term, value]) => {
    const line = createEl("div", "meta-line");
    const detail = createEl("dd");
    detail.append(value instanceof Node ? value : String(value));
    line.append(createEl("dt", "", term), detail);
    list.appendChild(line);
  });
  return list;
}

function toDatetimeLocalValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

let focusBeforeModal = null;

function openModal(modal) {
  focusBeforeModal = document.activeElement;
  document.body.classList.add("modal-open");
  modal.classList.remove("hidden");
  const firstInput = modal.querySelector("input:not([type='hidden']), button, select, textarea");
  if (firstInput) {
    firstInput.focus();
  }
}

function closeModal(modal) {
  modal.classList.add("hidden");
  document.body.classList.remove("modal-open");
  if (focusBeforeModal && focusBeforeModal.isConnected) {
    focusBeforeModal.focus();
  }
}

function setAuthTab(mode) {
  elements.authError.classList.add("hidden");
  elements.authError.textContent = "";
  const isLogin = mode === "login";
  elements.authModalTitle.textContent = isLogin ? "Sign in" : "Create account";
  elements.loginForm.classList.toggle("hidden", !isLogin);
  elements.registerForm.classList.toggle("hidden", isLogin);
  elements.authTabButtons.forEach((btn) => {
    const active = btn.dataset.authTab === mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
}

function openAuthModal(mode = "login") {
  setAuthTab(mode);
  openModal(elements.authModal);
}

function applyRole() {
  const organization = isOrganization();
  elements.navButtons.forEach((btn) => {
    const view = btn.dataset.view;
    const allowed =
      view === "browse" ||
      view === "organizations" ||
      (view === "my-offers" && organization) ||
      (view === "my-reservations" && Boolean(state.user) && !organization);
    btn.classList.toggle("hidden", !allowed);
  });
  elements.browseCreateBtn.classList.toggle("hidden", !organization);
  elements.heroHeading.textContent = organization
    ? "Surplus today? Share it before it goes to waste"
    : "Good food, still waiting for you";
  elements.heroText.textContent = organization
    ? "Post your extra portions, see who reserved them and confirm each pickup."
    : "Campus kitchens sell today's surplus for less, or give it away. Reserve now, pay at pickup.";

  const activeButton = [...elements.navButtons].find((btn) => btn.dataset.view === state.currentView);
  if (activeButton && activeButton.classList.contains("hidden")) {
    showView("browse");
  }
}

function renderAuthControls() {
  applyRole();
  clearNode(elements.authControls);
  if (state.user) {
    const pill = createEl("span", "user-pill", state.user.full_name);
    pill.appendChild(createEl("small", "", isOrganization() ? "Organization" : "Customer"));
    const logoutBtn = createEl("button", "btn btn-secondary btn-sm", "Log out");
    logoutBtn.type = "button";
    logoutBtn.addEventListener("click", () => clearSession(true));
    elements.authControls.append(pill, logoutBtn);
    return;
  }

  const loginBtn = createEl("button", "btn btn-secondary btn-sm", "Sign in");
  loginBtn.type = "button";
  loginBtn.addEventListener("click", () => openAuthModal("login"));

  const registerBtn = createEl("button", "btn btn-primary btn-sm", "Create account");
  registerBtn.type = "button";
  registerBtn.addEventListener("click", () => openAuthModal("register"));

  elements.authControls.append(loginBtn, registerBtn);
}

function updateStats(offers) {
  const open = offers.filter((item) => !item.is_expired && item.available_portions > 0);
  const portions = open.reduce((sum, item) => sum + item.available_portions, 0);
  elements.statActive.textContent = String(open.length);
  elements.statAvailable.textContent = String(portions);

  const used = new Set(offers.map((item) => item.category));
  elements.categoryChips.forEach((chip) => {
    const category = chip.dataset.category;
    chip.classList.toggle("hidden", category !== "" && !used.has(category));
  });
}

function getOfferStatusBadge(offer) {
  if (offer.is_expired) {
    return createEl("span", "badge badge-expired", "Expired");
  }
  if (offer.available_portions === 0) {
    return createEl("span", "badge badge-warning", "Fully reserved");
  }
  const soon = new Date(offer.pickup_deadline).getTime() - Date.now() < 2 * 60 * 60 * 1000;
  return createEl(
    "span",
    soon ? "badge badge-warning" : "badge badge-available",
    formatTimeLeft(offer.pickup_deadline)
  );
}

function buildButton(className, label, onClick) {
  const btn = createEl("button", className, label);
  btn.type = "button";
  if (onClick) {
    btn.addEventListener("click", onClick);
  } else {
    btn.disabled = true;
  }
  return btn;
}

function buildReserveForm(offer) {
  const form = createEl("form", "reserve-form");
  form.noValidate = true;

  const input = createEl("input", "reserve-input");
  input.type = "number";
  input.min = "1";
  input.max = String(offer.available_portions);
  input.step = "1";
  input.value = "1";
  input.setAttribute("aria-label", `Portions of ${offer.title}`);

  const reserveBtn = createEl("button", "btn btn-primary");
  reserveBtn.type = "submit";
  const updateTotal = () => {
    const total = (Number.parseInt(input.value, 10) || 0) * offer.price;
    reserveBtn.textContent = total > 0 ? `Reserve \u00b7 ${formatPrice(total)}` : "Reserve";
  };
  input.addEventListener("input", updateTotal);
  updateTotal();

  const step = (delta) => {
    const next = (Number.parseInt(input.value, 10) || 0) + delta;
    input.value = String(Math.min(Math.max(next, 1), offer.available_portions));
    updateTotal();
  };
  const minus = buildButton("step-btn", "\u2212", () => step(-1));
  minus.setAttribute("aria-label", "One portion less");
  const plus = buildButton("step-btn", "+", () => step(1));
  plus.setAttribute("aria-label", "One portion more");
  const stepper = createEl("div", "stepper");
  stepper.append(minus, input, plus);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      showToast("Please enter a positive whole number of portions.", "error");
      return;
    }
    const portions = Number.parseInt(raw, 10);
    reserveBtn.disabled = true;
    reserveBtn.textContent = "Reserving...";
    try {
      await apiRequest(`/api/offers/${offer.id}/reservations`, {
        method: "POST",
        body: { portions },
      });
      showToast(`Reserved ${portions} portion(s) of ${offer.title}. Pay at pickup.`);
      await refreshActiveView();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      reserveBtn.disabled = false;
      updateTotal();
    }
  });

  form.append(stepper, reserveBtn);
  return form;
}

function buildOfferCard(offer) {
  const isOwner = Boolean(state.user && state.user.id === offer.owner_id);
  const soldOut = offer.available_portions === 0;
  const card = createEl("article", offer.is_expired || soldOut ? "offer-card is-unavailable" : "offer-card");

  const media = createEl("div", "card-media");
  media.append(
    buildPicture(offer.image_key, offer.photo_url, offer.category, "card-photo"),
    getOfferStatusBadge(offer)
  );
  if (offer.price === 0) {
    media.appendChild(createEl("span", "discount-tag is-free", "Free"));
  } else if (offer.discount_percent > 0) {
    media.appendChild(createEl("span", "discount-tag", `\u2212${offer.discount_percent}%`));
  }

  const body = createEl("div", "card-body");
  const host = buildButton(
    "offer-host",
    isOwner ? `${offer.owner_name} (you)` : offer.owner_name,
    () => openOrganization(offer.owner_id)
  );
  const title = createEl("h3", "offer-title", offer.title);
  const desc = createEl("p", "offer-desc", offer.description);

  const price = createEl("p", "price-row");
  price.appendChild(createEl("strong", offer.price === 0 ? "price-now is-free" : "price-now", formatPrice(offer.price)));
  if (offer.original_price > offer.price) {
    const before = createEl("s", "", formatPrice(offer.original_price));
    before.setAttribute("aria-label", `Original price ${formatPrice(offer.original_price)}`);
    price.append(before, createEl("span", "price-note", "per portion"));
  }

  const meta = buildFacts([
    ["Cooked", formatPrepared(offer.prepared_at)],
    ["Pick up", `until ${formatMoment(offer.pickup_deadline).replace("Today, ", "")}`],
    ["Where", offer.pickup_location],
    ["Hours", buildHours(offer.owner_opens_at, offer.owner_closes_at, offer.owner_is_open)],
  ]);

  const portionBlock = createEl("div", "portion-block");
  const count = createEl("p", "portion-count");
  count.append(
    createEl("strong", "", offer.available_portions),
    document.createTextNode(` of ${offer.total_portions} portions left`)
  );
  const progressTrack = createEl("div", "progress-track");
  const progressFill = createEl("div", "progress-fill");
  const percent = offer.total_portions > 0 ? (offer.available_portions / offer.total_portions) * 100 : 0;
  progressFill.style.width = `${percent}%`;
  progressTrack.appendChild(progressFill);
  portionBlock.append(count, progressTrack);

  const footer = createEl("div", "card-footer");
  if (isOwner) {
    const actions = createEl("div", "owner-actions");
    actions.append(
      buildButton("btn btn-primary btn-sm", "Reservations", () => openOfferReservationsModal(offer)),
      buildButton("btn btn-secondary btn-sm", "Edit", () => openOfferModal(offer)),
      buildButton("btn btn-danger-outline btn-sm", "Delete", () => openDeleteModal(offer))
    );
    footer.appendChild(actions);
  } else if (offer.is_expired) {
    footer.appendChild(buildButton("btn btn-secondary btn-full", "Pickup time has passed"));
  } else if (soldOut) {
    footer.appendChild(buildButton("btn btn-secondary btn-full", "No portions left"));
  } else if (!state.user) {
    footer.appendChild(
      buildButton("btn btn-primary btn-full", "Sign in to reserve", () => openAuthModal("login"))
    );
  } else if (isOrganization()) {
    footer.appendChild(createEl("p", "footer-note", "Customers can reserve this offer."));
  } else {
    footer.appendChild(buildReserveForm(offer));
  }

  body.append(title, host, price, desc, meta, portionBlock, footer);
  card.append(media, body);
  return card;
}

function setCategory(category) {
  state.category = category;
  elements.categoryChips.forEach((chip) => {
    const active = chip.dataset.category === category;
    chip.classList.toggle("active", active);
    chip.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function resetFilters() {
  elements.filterForm.reset();
  setCategory("");
  loadBrowseOffers();
}

let browseRequestId = 0;

async function loadBrowseOffers() {
  browseRequestId += 1;
  const requestId = browseRequestId;
  renderLoadingState(elements.browseStatus, "Loading food offers...");
  clearNode(elements.offersGrid);

  const params = new URLSearchParams();
  if (elements.filterActiveOnly.checked) {
    params.set("active_only", "true");
  }
  if (elements.filterAvailableOnly.checked) {
    params.set("available_only", "true");
  }
  if (state.category) {
    params.set("category", state.category);
  }
  if (elements.filterSearch.value.trim()) {
    params.set("search", elements.filterSearch.value.trim());
  }

  const query = params.toString();
  const url = query ? `/api/offers?${query}` : "/api/offers";

  try {
    const offers = await apiRequest(url);
    if (requestId !== browseRequestId) {
      return;
    }
    state.offers = offers;
    if (!query) {
      updateStats(offers);
    }
    clearNode(elements.browseStatus);

    if (offers.length === 0) {
      renderEmptyState(
        elements.browseStatus,
        "No food offers match your filters",
        "Try another category or clear the filters.",
        "Clear filters",
        resetFilters
      );
      return;
    }

    offers.forEach((offer) => {
      elements.offersGrid.appendChild(buildOfferCard(offer));
    });
  } catch (err) {
    if (requestId === browseRequestId) {
      renderErrorState(elements.browseStatus, err.message, loadBrowseOffers);
    }
  }
}

function openOrganization(organizationId) {
  state.organizationId = organizationId;
  switchView("organizations");
  window.scrollTo(0, 0);
  elements.organizationsHeading.focus({ preventScroll: true });
}

function buildOrganizationCard(organization) {
  const card = createEl("article", "offer-card organization-card");
  const photos = createEl("div", "organization-photos");
  organization.pictures.forEach((picture) => {
    photos.appendChild(buildPicture(picture.image_key, picture.photo_url, "", "card-photo"));
  });
  if (organization.pictures.length === 0) {
    photos.appendChild(createEl("span", "card-photo no-photo", "Nothing on offer today"));
  }

  const count = organization.active_offers;
  const body = createEl("div", "card-body");
  const open = buildButton("btn btn-primary btn-full", count ? "See food" : "Open page", () =>
    openOrganization(organization.id)
  );
  open.setAttribute("aria-label", `${open.textContent}: ${organization.name}`);
  const footer = createEl("div", "card-footer");
  footer.appendChild(open);
  body.append(
    createEl("h3", "offer-title", organization.name),
    buildFacts([
      ["Hours", buildHours(organization.opens_at, organization.closes_at, organization.is_open)],
      ["Food", count === 1 ? "1 offer today" : `${count} offers today`],
    ]),
    footer
  );
  card.append(photos, body);
  return card;
}

// Shows every organization, or one organization with its food.
async function loadOrganizations() {
  const id = state.organizationId;
  const grid = elements.organizationsGrid;
  elements.organizationsBack.classList.toggle("hidden", id === null);
  elements.organizationHours.classList.add("hidden");
  elements.organizationsHeading.textContent = id === null ? "Organizations" : "";
  clearNode(grid);
  renderLoadingState(elements.organizationsStatus, "Loading...");

  try {
    const [data, offers] = await Promise.all(
      id === null
        ? [apiRequest("/api/organizations")]
        : [apiRequest(`/api/organizations/${id}`), apiRequest(`/api/offers?active_only=true&owner_id=${id}`)]
    );
    if (id !== state.organizationId) {
      return;
    }
    clearNode(elements.organizationsStatus);
    clearNode(grid);

    if (id === null) {
      data.forEach((item) => grid.appendChild(buildOrganizationCard(item)));
      if (data.length === 0) {
        renderEmptyState(
          elements.organizationsStatus,
          "No organizations yet",
          "Create an organization account to be the first to share food."
        );
      }
      return;
    }

    elements.organizationsHeading.textContent = data.name;
    clearNode(elements.organizationHours);
    elements.organizationHours.appendChild(buildHours(data.opens_at, data.closes_at, data.is_open));
    elements.organizationHours.classList.remove("hidden");
    offers.forEach((offer) => grid.appendChild(buildOfferCard(offer)));
    if (offers.length === 0) {
      renderEmptyState(
        elements.organizationsStatus,
        "Nothing on offer right now",
        "Check back later or look at other organizations."
      );
    }
  } catch (err) {
    if (id === state.organizationId) {
      renderErrorState(elements.organizationsStatus, err.message, loadOrganizations);
    }
  }
}

function updateDiscountPreview() {
  const original = Number(elements.offerOriginalPriceInput.value);
  const price = Number(elements.offerPriceInput.value);
  let text = "";
  if (elements.offerPriceInput.value === "" || elements.offerOriginalPriceInput.value === "") {
    text = "";
  } else if (price > original) {
    text = "Price now cannot be higher than the original price.";
  } else if (price === 0) {
    text = "Customers will see: Free";
  } else if (price < original) {
    text = `Customers will see: \u2212${Math.round((100 * (original - price)) / original)}%`;
  }
  elements.offerDiscountPreview.textContent = text;
}

async function loadOwnerStats() {
  const stats = await apiRequest("/api/offers/my-stats");
  clearNode(elements.orgStats);
  [
    ["Offers", stats.offers_count],
    ["Portions posted", stats.portions_posted],
    ["Waiting for pickup", stats.portions_waiting],
    ["Collected", stats.portions_collected],
  ].forEach(([label, value]) => {
    const tile = createEl("div", "org-stat");
    tile.append(createEl("dt", "", label), createEl("dd", "", value));
    elements.orgStats.appendChild(tile);
  });
}

async function loadMyOffers() {
  elements.hoursForm.classList.toggle("hidden", !isOrganization());
  if (isOrganization()) {
    elements.hoursOpen.value = (state.user.opens_at || "").slice(0, 5);
    elements.hoursClose.value = (state.user.closes_at || "").slice(0, 5);
  }
  clearNode(elements.orgStats);
  clearNode(elements.myOffersGrid);
  if (!isOrganization()) {
    renderEmptyState(
      elements.myOffersStatus,
      "Sign in to manage your offers",
      "Create an account or sign in to publish surplus food offers and confirm collections.",
      "Sign in",
      () => openAuthModal("login")
    );
    return;
  }

  renderLoadingState(elements.myOffersStatus, "Loading your published offers...");
  try {
    const offers = await apiRequest("/api/offers?mine_only=true");
    await loadOwnerStats();
    state.myOffers = offers;
    clearNode(elements.myOffersStatus);

    if (offers.length === 0) {
      renderEmptyState(
        elements.myOffersStatus,
        "You have not published any offers yet",
        "Post your first campus food offer so others can reserve portions before the deadline.",
        "Post food",
        () => openOfferModal(null)
      );
      return;
    }

    offers.forEach((offer) => {
      elements.myOffersGrid.appendChild(buildOfferCard(offer));
    });
  } catch (err) {
    renderErrorState(elements.myOffersStatus, err.message, loadMyOffers);
  }
}

function getReservationStatusBadge(statusValue) {
  if (statusValue === "reserved") {
    return createEl("span", "badge badge-warning", "Reserved");
  }
  if (statusValue === "collected") {
    return createEl("span", "badge badge-available", "Collected");
  }
  return createEl("span", "badge badge-neutral", "Cancelled");
}

function buildReservationRow(item, mode) {
  const card = createEl("article", "reservation-card");

  const info = createEl("div", "reservation-info");
  const titleRow = createEl("div", "reservation-title-row");
  const headingText = mode === "owner" ? `${item.user_name} — ${item.portions} portion(s)` : item.offer_title;
  titleRow.append(createEl("h3", "", headingText), getReservationStatusBadge(item.status));

  const total =
    item.total_price === 0
      ? "Free"
      : `${formatPrice(item.total_price)} (${item.portions} \u00d7 ${formatPrice(item.unit_price)})`;
  const facts =
    mode === "owner"
      ? [["Reserved", formatMoment(item.created_at)]]
      : [
          ["Portions", item.portions],
          ["Where", item.pickup_location],
          ["Pick up", `until ${formatMoment(item.pickup_deadline)}`],
          ["From", item.offer_owner_name],
        ];
  facts.push([item.status === "reserved" ? "To pay" : "Total", total]);
  if (item.collected_at) {
    facts.push(["Collected", formatMoment(item.collected_at)]);
  }
  const details = buildFacts(facts);

  info.append(titleRow, details);

  if (item.status === "reserved") {
    const code = createEl("p", "pickup-code", mode === "owner" ? "Code " : "Show this code at pickup ");
    code.appendChild(createEl("strong", "", item.pickup_code));
    info.appendChild(code);
  }

  if (mode === "customer") {
    card.appendChild(buildPicture(item.offer_image_key, item.offer_photo_url, item.offer_category, "reservation-thumb"));
  }

  const actions = createEl("div", "reservation-actions");
  if (mode === "customer" && item.status === "reserved") {
    const cancelBtn = createEl("button", "btn btn-danger-outline btn-sm", "Cancel reservation");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", async () => {
      cancelBtn.disabled = true;
      cancelBtn.textContent = "Cancelling...";
      try {
        await apiRequest(`/api/reservations/${item.id}/cancel`, { method: "POST" });
        showToast("Reservation cancelled and portions restored.");
        await Promise.all([loadMyReservations(), loadBrowseOffers()]);
      } catch (err) {
        showToast(err.message, "error");
        cancelBtn.disabled = false;
        cancelBtn.textContent = "Cancel reservation";
      }
    });
    actions.appendChild(cancelBtn);
  }

  if (mode === "owner" && item.status === "reserved") {
    const collectBtn = createEl("button", "btn btn-primary btn-sm", "Confirm pickup");
    collectBtn.type = "button";
    collectBtn.addEventListener("click", async () => {
      collectBtn.disabled = true;
      collectBtn.textContent = "Confirming...";
      try {
        await apiRequest(`/api/reservations/${item.id}/collect`, { method: "POST" });
        showToast(`Confirmed collection for ${item.user_name}.`);
        await loadOfferReservationsList(item.offer_id);
        await refreshActiveView();
      } catch (err) {
        showToast(err.message, "error");
        collectBtn.disabled = false;
        collectBtn.textContent = "Confirm pickup";
      }
    });
    actions.appendChild(collectBtn);
  }

  card.append(info, actions);
  return card;
}

async function loadMyReservations() {
  clearNode(elements.myReservationsList);
  if (!state.user) {
    renderEmptyState(
      elements.myReservationsStatus,
      "Sign in to view your reservations",
      "Track active pickups, cancel bookings to restore portions, and review collected items.",
      "Sign in",
      () => openAuthModal("login")
    );
    return;
  }

  renderLoadingState(elements.myReservationsStatus, "Loading your reservations...");
  try {
    const items = await apiRequest("/api/reservations/my");
    state.myReservations = items;
    clearNode(elements.myReservationsStatus);

    if (items.length === 0) {
      renderEmptyState(
        elements.myReservationsStatus,
        "No reservations yet",
        "Browse available food offers and reserve whole portions before their pickup deadline.",
        "Browse food",
        () => switchView("browse")
      );
      return;
    }

    items.forEach((item) => {
      elements.myReservationsList.appendChild(buildReservationRow(item, "customer"));
    });
  } catch (err) {
    renderErrorState(elements.myReservationsStatus, err.message, loadMyReservations);
  }
}

async function loadOfferReservationsList(offerId) {
  renderLoadingState(elements.offerResStatus, "Loading reservations for this offer...");
  clearNode(elements.offerResList);
  try {
    const items = await apiRequest(`/api/offers/${offerId}/reservations`);
    clearNode(elements.offerResStatus);
    if (items.length === 0) {
      renderEmptyState(
        elements.offerResStatus,
        "No reservations yet",
        "When users reserve portions of this offer, they will appear here for collection confirmation."
      );
      return;
    }
    items.forEach((item) => {
      elements.offerResList.appendChild(buildReservationRow(item, "owner"));
    });
  } catch (err) {
    renderErrorState(elements.offerResStatus, err.message, () => loadOfferReservationsList(offerId));
  }
}

function openOfferReservationsModal(offer) {
  state.activeOfferReservationsId = offer.id;
  elements.offerResTitle.textContent = `Reservations: ${offer.title}`;
  elements.offerResSubtitle.textContent =
    `${offer.available_portions} of ${offer.total_portions} portions left | Pickup: ${offer.pickup_location}`;
  openModal(elements.offerResModal);
  loadOfferReservationsList(offer.id);
}

function buildUploadOption(photoUrl) {
  const option = createEl("label", "image-option upload-option");
  const fileInput = createEl("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";

  // Becomes selectable once there is a photo to use.
  const radio = createEl("input");
  radio.type = "radio";
  radio.name = "image_key";
  radio.value = "own";
  radio.tabIndex = -1;
  radio.setAttribute("aria-label", "Use my photo");

  const preview = createEl("span", "upload-preview");
  const text = createEl("span", "upload-text");
  const show = (url) => {
    clearNode(preview);
    clearNode(text);
    preview.appendChild(url ? buildPicture(null, url, "", "image-preview") : createEl("span", "upload-plus", "+"));
    text.append(
      createEl("strong", "", url ? "Your photo" : "Upload your photo"),
      createEl("small", "", url ? "Tap to choose another one" : "From your phone or computer")
    );
    radio.disabled = !url;
    radio.checked = Boolean(url);
  };
  show(photoUrl);

  fileInput.addEventListener("change", async () => {
    const [file] = fileInput.files;
    if (!file) {
      return;
    }
    elements.offerFormError.classList.add("hidden");
    try {
      const photo = await preparePhoto(file);
      state.uploadedPhoto = photo;
      show(photo);
    } catch (err) {
      elements.offerFormError.textContent = err.message;
      elements.offerFormError.classList.remove("hidden");
      elements.offerFormError.scrollIntoView({ block: "center" });
    } finally {
      fileInput.value = "";
    }
  });

  option.append(fileInput, radio, preview, text);
  return option;
}

function renderImagePicker(selected, photoUrl) {
  state.uploadedPhoto = null;
  clearNode(elements.offerImageOptions);
  [...Object.entries(PICTURES), ["", "None"]].forEach(([key, label]) => {
    const option = createEl("label", "image-option");
    const radio = createEl("input");
    radio.type = "radio";
    radio.name = "image_key";
    radio.value = key;
    radio.checked = !photoUrl && key === selected;
    option.append(
      radio,
      buildPicture(key, null, "No photo", "image-preview"),
      createEl("span", "image-label", label)
    );
    elements.offerImageOptions.appendChild(option);
  });
  elements.offerImageOptions.prepend(buildUploadOption(photoUrl));
}

// Tells the server only about a photo choice that changed.
function readPictureChoice() {
  const choice = elements.offerForm.querySelector("input[name='image_key']:checked").value;
  if (choice !== "own") {
    return { image_key: choice || null };
  }
  return state.uploadedPhoto ? { photo: state.uploadedPhoto.split(",")[1] } : {};
}

function openOfferModal(offer) {
  if (!state.user) {
    openAuthModal("login");
    return;
  }
  elements.offerFormError.classList.add("hidden");
  elements.offerFormError.textContent = "";

  if (offer) {
    elements.offerModalTitle.textContent = "Edit offer";
    elements.offerSubmitBtn.textContent = "Save changes";
    elements.offerIdInput.value = String(offer.id);
    elements.offerTitleInput.value = offer.title;
    elements.offerDescriptionInput.value = offer.description;
    elements.offerCategoryInput.value = offer.category;
    elements.offerPortionsInput.value = String(offer.total_portions);
    elements.offerLocationInput.value = offer.pickup_location;
    elements.offerDeadlineInput.value = toDatetimeLocalValue(new Date(offer.pickup_deadline));
    renderImagePicker(offer.image_key || "", offer.photo_url);
    elements.offerOriginalPriceInput.value = String(offer.original_price);
    elements.offerPriceInput.value = String(offer.price);
    elements.offerPreparedInput.value = toDatetimeLocalValue(new Date(offer.prepared_at));
  } else {
    elements.offerModalTitle.textContent = "Post food";
    elements.offerSubmitBtn.textContent = "Post food";
    elements.offerIdInput.value = "";
    elements.offerForm.reset();
    elements.offerCategoryInput.value = "Meal";
    elements.offerPortionsInput.value = "5";
    const defaultDeadline = new Date(Date.now() + 4 * 60 * 60 * 1000);
    elements.offerDeadlineInput.value = toDatetimeLocalValue(defaultDeadline);
    renderImagePicker("", null);
    elements.offerPreparedInput.value = toDatetimeLocalValue(new Date());
  }

  updateDiscountPreview();
  openModal(elements.offerModal);
}

function openDeleteModal(offer) {
  state.pendingDeleteOffer = offer;
  elements.deleteModalError.classList.add("hidden");
  elements.deleteModalError.textContent = "";
  elements.deleteModalText.textContent =
    `Delete "${offer.title}" (${offer.total_portions} portions)? Any linked reservations will also be removed.`;
  openModal(elements.deleteModal);
}

function switchView(viewName) {
  showView(viewName);
  refreshActiveView();
}

function showView(viewName) {
  state.currentView = viewName;
  Object.entries(elements.views).forEach(([key, section]) => {
    section.classList.toggle("hidden", key !== viewName);
  });
  elements.navButtons.forEach((btn) => {
    const isActive = btn.dataset.view === viewName;
    btn.classList.toggle("active", isActive);
    if (isActive) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });
}

async function refreshActiveView() {
  if (state.currentView === "browse") {
    await loadBrowseOffers();
  } else if (state.currentView === "organizations") {
    await loadOrganizations();
  } else if (state.currentView === "my-offers") {
    await loadMyOffers();
  } else if (state.currentView === "my-reservations") {
    await loadMyReservations();
  }
}

async function restoreSession() {
  if (!state.token) {
    renderAuthControls();
    return;
  }
  try {
    const user = await apiRequest("/api/auth/me");
    state.user = user;
  } catch (_err) {
    state.token = "";
    state.user = null;
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  renderAuthControls();
}

function bindEvents() {
  elements.brandLink.addEventListener("click", (event) => {
    event.preventDefault();
    switchView("browse");
  });

  elements.navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.organizationId = null;
      switchView(btn.dataset.view);
    });
  });

  elements.browseCreateBtn.addEventListener("click", () => openOfferModal(null));
  elements.myOffersCreateBtn.addEventListener("click", () => openOfferModal(null));
  elements.refreshReservationsBtn.addEventListener("click", loadMyReservations);

  elements.filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadBrowseOffers();
  });

  let searchTimer;
  elements.filterSearch.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(loadBrowseOffers, 300);
  });

  elements.filterResetBtn.addEventListener("click", resetFilters);

  elements.categoryChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      setCategory(chip.dataset.category);
      loadBrowseOffers();
    });
  });
  elements.filterActiveOnly.addEventListener("change", loadBrowseOffers);
  elements.filterAvailableOnly.addEventListener("change", loadBrowseOffers);

  elements.authTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => setAuthTab(btn.dataset.authTab));
  });

  document.querySelectorAll("[data-demo-email]").forEach((btn) => {
    btn.addEventListener("click", () => {
      elements.loginEmail.value = btn.dataset.demoEmail;
      elements.loginPassword.value = "DemoPass123!";
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) {
        closeModal(target);
      }
    });
  });

  [elements.authModal, elements.offerModal, elements.offerResModal, elements.deleteModal].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      [elements.authModal, elements.offerModal, elements.offerResModal, elements.deleteModal].forEach((modal) => {
        if (!modal.classList.contains("hidden")) {
          closeModal(modal);
        }
      });
    }
  });

  elements.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    elements.authError.classList.add("hidden");
    elements.loginSubmitBtn.disabled = true;
    elements.loginSubmitBtn.textContent = "Signing in...";
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: {
          email: elements.loginEmail.value.trim(),
          password: elements.loginPassword.value,
        },
      });
      saveSession(data.access_token, data.user);
      closeModal(elements.authModal);
      elements.loginForm.reset();
      showToast(`Signed in as ${data.user.full_name}.`);
      await refreshActiveView();
    } catch (err) {
      elements.authError.textContent = err.message;
      elements.authError.classList.remove("hidden");
    } finally {
      elements.loginSubmitBtn.disabled = false;
      elements.loginSubmitBtn.textContent = "Sign in";
    }
  });

  elements.registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    elements.authError.classList.add("hidden");
    elements.registerSubmitBtn.disabled = true;
    elements.registerSubmitBtn.textContent = "Creating account...";
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: {
          full_name: elements.registerName.value.trim(),
          email: elements.registerEmail.value.trim(),
          password: elements.registerPassword.value,
          role: elements.registerForm.querySelector("input[name='role']:checked").value,
          opens_at: elements.registerOpen.value || null,
          closes_at: elements.registerClose.value || null,
        },
      });
      saveSession(data.access_token, data.user);
      closeModal(elements.authModal);
      elements.registerForm.reset();
      elements.registerHours.classList.add("hidden");
      showToast(`Welcome, ${data.user.full_name}!`);
      await refreshActiveView();
    } catch (err) {
      elements.authError.textContent = err.message;
      elements.authError.classList.remove("hidden");
    } finally {
      elements.registerSubmitBtn.disabled = false;
      elements.registerSubmitBtn.textContent = "Create account";
    }
  });

  elements.registerForm.addEventListener("change", () => {
    const role = elements.registerForm.querySelector("input[name='role']:checked").value;
    elements.registerHours.classList.toggle("hidden", role !== "organization");
  });

  elements.organizationsBack.addEventListener("click", () => {
    state.organizationId = null;
    loadOrganizations();
  });

  elements.offerOriginalPriceInput.addEventListener("input", updateDiscountPreview);
  elements.offerPriceInput.addEventListener("input", updateDiscountPreview);

  elements.hoursForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const saved = await apiRequest("/api/organizations/me/hours", {
        method: "PUT",
        body: { opens_at: elements.hoursOpen.value, closes_at: elements.hoursClose.value },
      });
      state.user.opens_at = saved.opens_at;
      state.user.closes_at = saved.closes_at;
      showToast("Opening hours saved.");
      await loadMyOffers();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  elements.offerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    elements.offerFormError.classList.add("hidden");

    const rawPortions = elements.offerPortionsInput.value.trim();
    if (!/^\d+$/.test(rawPortions) || Number(rawPortions) <= 0) {
      elements.offerFormError.textContent = "Total portions must be a positive whole integer.";
      elements.offerFormError.classList.remove("hidden");
      return;
    }

    const rawDeadline = elements.offerDeadlineInput.value;
    const deadlineDate = new Date(rawDeadline);
    if (!rawDeadline || Number.isNaN(deadlineDate.getTime())) {
      elements.offerFormError.textContent = "Please provide a valid pickup deadline.";
      elements.offerFormError.classList.remove("hidden");
      return;
    }

    const rawOriginalPrice = elements.offerOriginalPriceInput.value.trim();
    const rawPrice = elements.offerPriceInput.value.trim();
    const preparedDate = new Date(elements.offerPreparedInput.value);
    let problem = "";
    if (!/^\d+$/.test(rawOriginalPrice) || !/^\d+$/.test(rawPrice)) {
      problem = "Enter both prices in whole tenge. Use 0 for free food.";
    } else if (Number(rawPrice) > Number(rawOriginalPrice)) {
      problem = "Price now cannot be higher than the original price.";
    } else if (Number.isNaN(preparedDate.getTime())) {
      problem = "Enter when the food was cooked.";
    }
    if (problem) {
      elements.offerFormError.textContent = problem;
      elements.offerFormError.classList.remove("hidden");
      elements.offerFormError.scrollIntoView({ block: "center" });
      return;
    }

    const payload = {
      original_price: Number(rawOriginalPrice),
      price: Number(rawPrice),
      prepared_at: preparedDate.toISOString(),
      title: elements.offerTitleInput.value.trim(),
      description: elements.offerDescriptionInput.value.trim(),
      category: elements.offerCategoryInput.value,
      pickup_location: elements.offerLocationInput.value.trim(),
      total_portions: Number.parseInt(rawPortions, 10),
      pickup_deadline: deadlineDate.toISOString(),
      ...readPictureChoice(),
    };

    const editingId = elements.offerIdInput.value;
    elements.offerSubmitBtn.disabled = true;
    elements.offerSubmitBtn.textContent = editingId ? "Saving..." : "Posting...";

    try {
      if (editingId) {
        await apiRequest(`/api/offers/${editingId}`, {
          method: "PATCH",
          body: payload,
        });
        showToast("Food offer updated.");
      } else {
        await apiRequest("/api/offers", {
          method: "POST",
          body: payload,
        });
        showToast("Food posted.");
      }
      closeModal(elements.offerModal);
      await refreshActiveView();
    } catch (err) {
      elements.offerFormError.textContent = err.message;
      elements.offerFormError.classList.remove("hidden");
      elements.offerFormError.scrollIntoView({ block: "center" });
    } finally {
      elements.offerSubmitBtn.disabled = false;
      elements.offerSubmitBtn.textContent = editingId ? "Save changes" : "Post food";
    }
  });

  elements.confirmDeleteBtn.addEventListener("click", async () => {
    if (!state.pendingDeleteOffer) {
      return;
    }
    const target = state.pendingDeleteOffer;
    elements.deleteModalError.classList.add("hidden");
    elements.confirmDeleteBtn.disabled = true;
    elements.confirmDeleteBtn.textContent = "Deleting...";
    try {
      await apiRequest(`/api/offers/${target.id}`, { method: "DELETE" });
      closeModal(elements.deleteModal);
      state.pendingDeleteOffer = null;
      showToast(`Deleted "${target.title}".`);
      await refreshActiveView();
    } catch (err) {
      elements.deleteModalError.textContent = err.message;
      elements.deleteModalError.classList.remove("hidden");
    } finally {
      elements.confirmDeleteBtn.disabled = false;
      elements.confirmDeleteBtn.textContent = "Delete Permanently";
    }
  });
}

async function init() {
  bindEvents();
  await restoreSession();
  await loadBrowseOffers();
}

init();
