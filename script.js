// ==============================
// OtakuTrack App Script
// ==============================

const CONFIG = {
    jikanBase: "https://api.jikan.moe/v4",
    searchDelay: 300,
};

// ==============================
// LocalStorage Management
// ==============================
const STORAGE_KEY = "otakutrack_progress";

function getProgressData() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
}

function saveProgressData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ==============================
// Utility Functions
// ==============================
function createElement(tag, className = "", innerHTML = "") {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (innerHTML) el.innerHTML = innerHTML;
    return el;
}

function debounce(func, delay) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}

// ==============================
// Notifications
// ==============================
function showNotification(message, type = "success") {
    const container = document.getElementById("notificationContainer");
    const notif = createElement("div", `notification ${type}`, message);
    container.appendChild(notif);
    setTimeout(() => notif.remove(), 3000);
}

// ==============================
// Anime Search
// ==============================
async function searchAnime(query) {
    if (!query) return [];
    const res = await fetch(`${CONFIG.jikanBase}/anime?q=${encodeURIComponent(query)}&limit=5`);
    const data = await res.json();
    return data.data || [];
}

const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");

searchInput.addEventListener(
    "input",
    debounce(async () => {
        const query = searchInput.value.trim();
        searchResults.innerHTML = "";
        if (!query) return;

        const results = await searchAnime(query);
        results.forEach(anime => {
            const item = createElement("div", "search-result-item", anime.title);
            item.addEventListener("click", () => {
                addNewAnime(anime);
                searchInput.value = "";
                searchResults.innerHTML = "";
            });
            searchResults.appendChild(item);
        });
    }, CONFIG.searchDelay)
);

// ==============================
// Add New Anime
// ==============================
function addNewAnime(anime) {
    const data = getProgressData();
    if (data[anime.mal_id]) {
        showNotification("Anime already added!", "error");
        return;
    }

    data[anime.mal_id] = {
        title: anime.title,
        image: anime.images.jpg.image_url,
        currentEpisode: 0,
        totalEpisodes: anime.episodes || 0,
        status: "plan_to_watch",
        rating: 0,
        addedAt: Date.now(),
        updatedAt: Date.now(),
    };
    saveProgressData(data);
    renderProgress();
    showNotification(`${anime.title} added!`);
}

// ==============================
// Render Progress
// ==============================
const progressContainer = document.getElementById("currentProgressItems");

function renderProgress(filter = "all", view = "grid") {
    const data = getProgressData();
    progressContainer.innerHTML = "";

    const items = Object.values(data).filter(item => {
        return filter === "all" ? true : item.status === filter;
    });

    if (!items.length) {
        const empty = createElement("p", "text-center mt-3", "No anime tracked yet.");
        progressContainer.appendChild(empty);
        updateStats();
        return;
    }

    const grid = createElement("div", view === "grid" ? "progress-grid" : "progress-list");
    items.forEach(item => {
        const card = createElement("div", "progress-card");
        card.innerHTML = `
            <img src="${item.image}" alt="${item.title}" class="img-fluid rounded">
            <h5>${item.title}</h5>
            <p>${item.currentEpisode}/${item.totalEpisodes || "?"} episodes</p>
            <p>Status: ${item.status}</p>
            <p>Rating: ${item.rating || "Not Rated"}</p>
            <button class="btn btn-sm btn-primary update-btn">Update</button>
        `;
        const updateBtn = card.querySelector(".update-btn");
        updateBtn.addEventListener("click", () => openProgressModal(item.title));
        grid.appendChild(card);
    });
    progressContainer.appendChild(grid);
    updateStats();
}

// ==============================
// Stats Update
// ==============================
function updateStats() {
    const data = Object.values(getProgressData());
    const totalAnime = data.length;
    const totalEpisodes = data.reduce((sum, a) => sum + (a.currentEpisode || 0), 0);
    const totalHours = Math.round(totalEpisodes * 0.25); // Assume 15 min per episode
    const avgScore = data.length
        ? (data.reduce((sum, a) => sum + (a.rating || 0), 0) / data.length).toFixed(1)
        : 0;

    document.getElementById("totalAnimeCount").textContent = totalAnime;
    document.getElementById("totalEpisodesCount").textContent = totalEpisodes;
    document.getElementById("totalHoursCount").textContent = totalHours;

    // Sidebar stats
    document.getElementById("anime-count").textContent = totalAnime;
    document.getElementById("episodes-watched").textContent = totalEpisodes;
    document.getElementById("hours-watched").textContent = totalHours;
    document.getElementById("average-score").textContent = avgScore;
}

// ==============================
// Update Modal
// ==============================
let currentModalTitle = null;
const modal = new bootstrap.Modal(document.getElementById("progressModal"));
function openProgressModal(title) {
    const data = getProgressData();
    const item = Object.values(data).find(a => a.title === title);
    if (!item) return;

    currentModalTitle = title;
    document.getElementById("mediaTitle").value = item.title;
    document.getElementById("modalAnimeImage").src = item.image;
    document.getElementById("currentChapter").value = item.currentEpisode;
    document.getElementById("totalChapters").value = item.totalEpisodes;
    document.getElementById("userRating").value = item.rating;
    document.getElementById("statusSelectModal").value = item.status;
    updateProgressBar();
    modal.show();
}

// Progress Bar Update
function updateProgressBar() {
    const current = parseInt(document.getElementById("currentChapter").value) || 0;
    const total = parseInt(document.getElementById("totalChapters").value) || 0;
    const percent = total ? Math.min((current / total) * 100, 100) : 0;
    document.getElementById("progressPercentage").textContent = `${Math.round(percent)}%`;
    document.getElementById("progressBar").style.width = `${percent}%`;
}

document.getElementById("currentChapter").addEventListener("input", updateProgressBar);
document.getElementById("totalChapters").addEventListener("input", updateProgressBar);

// Save Changes
document.getElementById("saveProgressBtn").addEventListener("click", () => {
    if (!currentModalTitle) return;
    const data = getProgressData();
    const item = Object.values(data).find(a => a.title === currentModalTitle);
    if (!item) return;

    item.currentEpisode = parseInt(document.getElementById("currentChapter").value) || 0;
    item.totalEpisodes = parseInt(document.getElementById("totalChapters").value) || 0;
    item.rating = parseInt(document.getElementById("userRating").value) || 0;
    item.status = document.getElementById("statusSelectModal").value;
    item.updatedAt = Date.now();

    saveProgressData(data);
    renderProgress();
    modal.hide();
    showNotification(`${item.title} updated!`);
});

// Remove Anime
document.getElementById("removeAnimeBtn").addEventListener("click", () => {
    if (!currentModalTitle) return;
    const data = getProgressData();
    const key = Object.keys(data).find(k => data[k].title === currentModalTitle);
    if (key) delete data[key];
    saveProgressData(data);
    renderProgress();
    modal.hide();
    showNotification(`${currentModalTitle} removed!`, "error");
});

// ==============================
// Filters & View Toggle
// ==============================
document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderProgress(btn.dataset.filter, getActiveView());
    });
});

document.querySelectorAll(".view-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".view-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderProgress(getActiveFilter(), btn.dataset.view);
    });
});

function getActiveFilter() {
    return document.querySelector(".filter-btn.active")?.dataset.filter || "all";
}
function getActiveView() {
    return document.querySelector(".view-btn.active")?.dataset.view || "grid";
}

// ==============================
// Trending & Recommendations
// ==============================
async function fetchTrending() {
    const res = await fetch(`${CONFIG.jikanBase}/top/anime?limit=6`);
    const data = await res.json();
    const container = document.getElementById("trendingContent");
    container.innerHTML = "";
    data.data.forEach(anime => {
        const card = createElement("div", "trending-card");
        card.innerHTML = `
            <img src="${anime.images.jpg.image_url}" alt="${anime.title}" class="img-fluid rounded">
            <h6>${anime.title}</h6>
            <p>Score: ${anime.score || "N/A"}</p>
        `;
        container.appendChild(card);
    });
}

async function fetchRecommendations() {
    const res = await fetch(`${CONFIG.jikanBase}/top/anime?limit=6`);
    const data = await res.json();
    const container = document.getElementById("recommendations");
    container.innerHTML = "";
    data.data.forEach(anime => {
        const card = createElement("div", "recommendation-card");
        card.innerHTML = `
            <img src="${anime.images.jpg.image_url}" alt="${anime.title}" class="img-fluid rounded">
            <h6>${anime.title}</h6>
            <p>Score: ${anime.score || "N/A"}</p>
        `;
        container.appendChild(card);
    });
}

// ==============================
// Quick Add Button
// ==============================
document.getElementById("quickAddBtn").addEventListener("click", () => {
    document.getElementById("addProgressModal").style.display = "block";
});

// Close Modal
document.getElementById("closeAddModal").addEventListener("click", () => {
    document.getElementById("addProgressModal").style.display = "none";
});

// ==============================
// Initial Render
// ==============================
renderProgress();
fetchTrending();
fetchRecommendations();
