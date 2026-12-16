const TOKEN_STORAGE_KEY = "food_rescue_token";

const PICTURES = {
  plov: "Plov",
  pasta: "Pasta",
  soup: "Soup",
  salad: "Salad",
  sandwich: "Sandwich",
  pizza: "Pizza",
  croissant: "Croissant",
  bread: "Bread",
  fruit: "Fruit",
  yogurt: "Yogurt",
  drinks: "Drinks",
  box: "Food box",
};

const CATEGORY_PICTURES = {
  Meal: "pasta",
  Bakery: "bread",
  Produce: "fruit",
  Snacks: "sandwich",
  Dairy: "yogurt",
  Beverages: "drinks",
  Other: "box",
};

const state = {
  category: "",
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
    "my-offers": document.getElementById("view-my-offers"),
    "my-reservations": document.getElementById("view-my-reservations"),
  },
  statActive: document.getElementById("stat-active"),
  statAvailable: document.getElementById("stat-available"),
  statTotal: document.getElementById("stat-total"),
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

function pictureUrl(imageKey, category) {
  const key = PICTURES[imageKey] ? imageKey : CATEGORY_PICTURES[category] || "box";
  return `/static/images/${key}.svg`;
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
    const btn = createEl("button", "btn btn-secondary", "Try Again");
    btn.type = "button";
    btn.addEventListener("click", onRetry);
    box.appendChild(btn);
  }
  container.appendChild(box);
}

function formatDeadline(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const formatted = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);

  const diffMs = date.getTime() - Date.now();
  const absMinutes = Math.round(Math.abs(diffMs) / 60000);
  if (absMinutes < 60) {
    return diffMs >= 0
      ? `${formatted} (in ${absMinutes}m)`
      : `${formatted} (${absMinutes}m ago)`;
  }
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  return diffMs >= 0
    ? `${formatted} (in ${hours}h ${minutes}m)`
    : `${formatted} (${hours}h ago)`;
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

function openModal(modal) {
  modal.classList.remove("hidden");
  const firstInput = modal.querySelector("input:not([type='hidden']), button, select, textarea");
  if (firstInput) {
    firstInput.focus();
  }
}

function closeModal(modal) {
  modal.classList.add("hidden");
}

function setAuthTab(mode) {
  elements.authError.classList.add("hidden");
  elements.authError.textContent = "";
  const isLogin = mode === "login";
  elements.authModalTitle.textContent = isLogin ? "Sign In" : "Create Account";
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
    : "Reserve surplus portions on campus and pick them up before the deadline.";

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
    const logoutBtn = createEl("button", "btn btn-secondary btn-sm", "Log Out");
    logoutBtn.type = "button";
    logoutBtn.addEventListener("click", () => clearSession(true));
    elements.authControls.append(pill, logoutBtn);
    return;
  }

  const loginBtn = createEl("button", "btn btn-secondary btn-sm", "Sign In");
  loginBtn.type = "button";
  loginBtn.addEventListener("click", () => openAuthModal("login"));

  const registerBtn = createEl("button", "btn btn-primary btn-sm", "Register");
  registerBtn.type = "button";
  registerBtn.addEventListener("click", () => openAuthModal("register"));

  elements.authControls.append(loginBtn, registerBtn);
}

function updateStats(offers) {
  const activeOffers = offers.filter((item) => !item.is_expired);
  const availablePortions = activeOffers.reduce((sum, item) => sum + item.available_portions, 0);
  const totalPortions = offers.reduce((sum, item) => sum + item.total_portions, 0);
  elements.statActive.textContent = String(activeOffers.length);
  elements.statAvailable.textContent = String(availablePortions);
  elements.statTotal.textContent = String(totalPortions);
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

  const step = (delta) => {
    const next = (Number.parseInt(input.value, 10) || 0) + delta;
    input.value = String(Math.min(Math.max(next, 1), offer.available_portions));
  };
  const minus = buildButton("step-btn", "\u2212", () => step(-1));
  minus.setAttribute("aria-label", "One portion less");
  const plus = buildButton("step-btn", "+", () => step(1));
  plus.setAttribute("aria-label", "One portion more");
  const stepper = createEl("div", "stepper");
  stepper.append(minus, input, plus);

  const reserveBtn = createEl("button", "btn btn-primary", "Reserve");
  reserveBtn.type = "submit";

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
      showToast(`Reserved ${portions} portion(s) of ${offer.title}.`);
      await loadBrowseOffers();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      reserveBtn.disabled = false;
      reserveBtn.textContent = "Reserve";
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
  const image = createEl("img");
  image.src = pictureUrl(offer.image_key, offer.category);
  image.alt = "";
  image.loading = "lazy";
  media.append(image, createEl("span", "badge badge-category", offer.category), getOfferStatusBadge(offer));

  const body = createEl("div", "card-body");
  const host = createEl("p", "offer-host", isOwner ? `${offer.owner_name} (you)` : offer.owner_name);
  const title = createEl("h3", "offer-title", offer.title);
  const desc = createEl("p", "offer-desc", offer.description);

  const meta = createEl("dl", "offer-meta");
  [
    ["Where", offer.pickup_location],
    ["Until", formatDeadline(offer.pickup_deadline).replace(/ \(.*\)$/, "")],
  ].forEach(([term, value]) => {
    const line = createEl("div", "meta-line");
    line.append(createEl("dt", "", term), createEl("dd", "", value));
    meta.appendChild(line);
  });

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

  body.append(host, title, desc, meta, portionBlock, footer);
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

async function loadBrowseOffers() {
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
    state.offers = offers;
    updateStats(offers);
    clearNode(elements.browseStatus);

    if (offers.length === 0) {
      renderEmptyState(
        elements.browseStatus,
        "No food offers match your filters",
        "Try another category or clear the filters.",
        "Reset Filters",
        resetFilters
      );
      return;
    }

    offers.forEach((offer) => {
      elements.offersGrid.appendChild(buildOfferCard(offer));
    });
  } catch (err) {
    renderErrorState(elements.browseStatus, err.message, loadBrowseOffers);
  }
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
  clearNode(elements.orgStats);
  clearNode(elements.myOffersGrid);
  if (!isOrganization()) {
    renderEmptyState(
      elements.myOffersStatus,
      "Sign in to manage your offers",
      "Create an account or sign in to publish surplus food offers and confirm collections.",
      "Sign In",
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
        "+ Post Food Offer",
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

  const details = createEl("div", "reservation-meta");
  if (mode === "owner") {
    const collectedNote = item.collected_at ? ` | Collected: ${formatDeadline(item.collected_at)}` : "";
    details.textContent = `Reserved: ${formatDeadline(item.created_at)}${collectedNote}`;
  } else {
    const collectedNote = item.collected_at ? ` | Collected: ${formatDeadline(item.collected_at)}` : "";
    details.textContent =
      `${item.portions} portion(s) | Pickup: ${item.pickup_location} | ` +
      `Deadline: ${formatDeadline(item.pickup_deadline)} | Host: ${item.offer_owner_name}${collectedNote}`;
  }

  info.append(titleRow, details);

  if (item.status === "reserved") {
    const code = createEl("p", "pickup-code", mode === "owner" ? "Code " : "Show this code at pickup ");
    code.appendChild(createEl("strong", "", item.pickup_code));
    info.appendChild(code);
  }

  if (mode === "customer") {
    const thumb = createEl("img", "reservation-thumb");
    thumb.src = pictureUrl(item.offer_image_key, item.offer_category);
    thumb.alt = "";
    card.appendChild(thumb);
  }

  const actions = createEl("div", "reservation-actions");
  if (mode === "customer" && item.status === "reserved") {
    const cancelBtn = createEl("button", "btn btn-danger-outline btn-sm", "Cancel Reservation");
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
        cancelBtn.textContent = "Cancel Reservation";
      }
    });
    actions.appendChild(cancelBtn);
  }

  if (mode === "owner" && item.status === "reserved") {
    const collectBtn = createEl("button", "btn btn-primary btn-sm", "Confirm Collection");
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
        collectBtn.textContent = "Confirm Collection";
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
      "Sign In",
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
        "Browse Offers",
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

function renderImagePicker(selected) {
  clearNode(elements.offerImageOptions);
  [["", "Auto"], ...Object.entries(PICTURES)].forEach(([key, label]) => {
    const option = createEl("label", "image-option");
    const radio = createEl("input");
    radio.type = "radio";
    radio.name = "image_key";
    radio.value = key;
    radio.checked = key === selected;

    let preview;
    if (key) {
      preview = createEl("img");
      preview.src = `/static/images/${key}.svg`;
      preview.alt = "";
    } else {
      preview = createEl("span", "image-auto", "By category");
    }
    option.append(radio, preview, createEl("span", "image-label", label));
    elements.offerImageOptions.appendChild(option);
  });
}

function openOfferModal(offer) {
  if (!state.user) {
    openAuthModal("login");
    return;
  }
  elements.offerFormError.classList.add("hidden");
  elements.offerFormError.textContent = "";

  if (offer) {
    elements.offerModalTitle.textContent = "Edit Food Offer";
    elements.offerSubmitBtn.textContent = "Save Changes";
    elements.offerIdInput.value = String(offer.id);
    elements.offerTitleInput.value = offer.title;
    elements.offerDescriptionInput.value = offer.description;
    elements.offerCategoryInput.value = offer.category;
    elements.offerPortionsInput.value = String(offer.total_portions);
    elements.offerLocationInput.value = offer.pickup_location;
    elements.offerDeadlineInput.value = toDatetimeLocalValue(new Date(offer.pickup_deadline));
    renderImagePicker(offer.image_key || "");
  } else {
    elements.offerModalTitle.textContent = "Post Food Offer";
    elements.offerSubmitBtn.textContent = "Publish Offer";
    elements.offerIdInput.value = "";
    elements.offerForm.reset();
    elements.offerCategoryInput.value = "Meal";
    elements.offerPortionsInput.value = "5";
    const defaultDeadline = new Date(Date.now() + 4 * 60 * 60 * 1000);
    elements.offerDeadlineInput.value = toDatetimeLocalValue(defaultDeadline);
    renderImagePicker("");
  }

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
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  elements.browseCreateBtn.addEventListener("click", () => openOfferModal(null));
  elements.myOffersCreateBtn.addEventListener("click", () => openOfferModal(null));
  elements.refreshReservationsBtn.addEventListener("click", loadMyReservations);

  elements.filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadBrowseOffers();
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
      elements.loginSubmitBtn.textContent = "Sign In";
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
        },
      });
      saveSession(data.access_token, data.user);
      closeModal(elements.authModal);
      elements.registerForm.reset();
      showToast(`Welcome, ${data.user.full_name}!`);
      await refreshActiveView();
    } catch (err) {
      elements.authError.textContent = err.message;
      elements.authError.classList.remove("hidden");
    } finally {
      elements.registerSubmitBtn.disabled = false;
      elements.registerSubmitBtn.textContent = "Create Account";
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

    const payload = {
      title: elements.offerTitleInput.value.trim(),
      description: elements.offerDescriptionInput.value.trim(),
      category: elements.offerCategoryInput.value,
      pickup_location: elements.offerLocationInput.value.trim(),
      total_portions: Number.parseInt(rawPortions, 10),
      pickup_deadline: deadlineDate.toISOString(),
      image_key: elements.offerForm.querySelector("input[name='image_key']:checked").value || null,
    };

    const editingId = elements.offerIdInput.value;
    elements.offerSubmitBtn.disabled = true;
    elements.offerSubmitBtn.textContent = editingId ? "Saving..." : "Publishing...";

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
        showToast("Food offer published.");
      }
      closeModal(elements.offerModal);
      await loadBrowseOffers();
      if (state.currentView === "my-offers") {
        await loadMyOffers();
      }
    } catch (err) {
      elements.offerFormError.textContent = err.message;
      elements.offerFormError.classList.remove("hidden");
    } finally {
      elements.offerSubmitBtn.disabled = false;
      elements.offerSubmitBtn.textContent = editingId ? "Save Changes" : "Publish Offer";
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
      await loadBrowseOffers();
      if (state.currentView === "my-offers") {
        await loadMyOffers();
      }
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
