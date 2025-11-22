let posts = [];
let currentUser = null;
let currentSort = 'latest';
let currentTheme = 'light';

document.addEventListener('DOMContentLoaded', function() {
    checkAuth();
    loadPosts();
    loadTheme();
    displayWelcome();
    renderPosts();
    setupEventListeners();
});

function checkAuth() {
    const loggedInUser = localStorage.getItem('loggedInUser');
    if (!loggedInUser) {
        window.location.href = 'login.html';
        return;
    }
    currentUser = JSON.parse(loggedInUser);
}

function displayWelcome() {
    const welcomeElement = document.getElementById('welcomeUser');
    if (currentUser) {
        welcomeElement.textContent = `Welcome, ${currentUser.name}`;
    }
}

function logout() {
    localStorage.removeItem('loggedInUser');
    window.location.href = 'login.html';
}

function setupEventListeners() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('createPostForm').addEventListener('submit', handleCreatePost);
    
    let imagePreviewTimeout;
    document.getElementById('postImage').addEventListener('input', function() {
        clearTimeout(imagePreviewTimeout);
        imagePreviewTimeout = setTimeout(handleImagePreview, 500);
    });
    
    document.getElementById('searchInput').addEventListener('input', handleSearch);
    
    document.querySelectorAll('.btn-sort').forEach(btn => {
        btn.addEventListener('click', handleSort);
    });
    
    document.getElementById('filterImages').addEventListener('change', renderPosts);
    document.getElementById('filterLiked').addEventListener('change', renderPosts);
}

function loadPosts() {
    const savedPosts = localStorage.getItem('posts');
    posts = savedPosts ? JSON.parse(savedPosts) : [];
}

function savePosts() {
    localStorage.setItem('posts', JSON.stringify(posts));
}

function handleCreatePost(e) {
    e.preventDefault();
    
    const text = document.getElementById('postText').value.trim();
    const image = document.getElementById('postImage').value.trim();
    
    if (!text) {
        showToast('Please enter some text!', 'error');
        return;
    }
    
    const newPost = {
        id: Date.now(),
        user: currentUser.name,
        userEmail: currentUser.email,
        text: text,
        image: image || null,
        likes: 0,
        liked: false,
        likedBy: [],
        createdAt: Date.now()
    };
    
    posts.unshift(newPost);
    savePosts();
    
    document.getElementById('createPostForm').reset();
    document.getElementById('imagePreview').innerHTML = '';
    
    renderPosts();
    showToast('Post created successfully!', 'success');
}

function handleImagePreview() {
    const imageUrl = document.getElementById('postImage').value.trim();
    const previewDiv = document.getElementById('imagePreview');
    
    if (imageUrl) {
        previewDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-secondary);">Loading image...</div>';
        
        const img = new Image();
        img.onload = function() {
            previewDiv.innerHTML = `<img src="${imageUrl}" alt="Preview">`;
        };
        img.onerror = function() {
            previewDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--danger-color);">❌ Invalid image URL</div>';
        };
        img.src = imageUrl;
    } else {
        previewDiv.innerHTML = '';
    }
}

function renderPosts() {
    const feedContainer = document.getElementById('postsFeed');
    let filteredPosts = getFilteredPosts();
    
    if (filteredPosts.length === 0) {
        feedContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">No posts to display</div>
            </div>
        `;
        return;
    }
    
    feedContainer.innerHTML = filteredPosts.map(post => createPostHTML(post)).join('');
    attachPostEventListeners();
}

function createPostHTML(post) {
    const timeAgo = getTimeAgo(post.createdAt);
    const isOwnPost = post.userEmail === currentUser.email;
    const likedClass = post.liked ? 'liked' : '';
    
    return `
        <div class="post-card" data-post-id="${post.id}">
            <div class="post-header">
                <img src="assets/default-avatar.png" alt="Avatar" class="post-avatar" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22%3E%3Ccircle cx=%2220%22 cy=%2220%22 r=%2220%22 fill=%22%23ddd%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dy=%22.3em%22 font-size=%2220%22 fill=%22%23666%22%3E${post.user.charAt(0).toUpperCase()}%3C/text%3E%3C/svg%3E'">
                <div class="post-user-info">
                    <span class="post-username">${post.user}</span>
                    <span class="post-time">${timeAgo}</span>
                </div>
                ${isOwnPost ? `
                    <div class="post-actions-header">
                        <button class="post-edit" data-post-id="${post.id}" title="Edit post">✏️</button>
                        <button class="post-delete" data-post-id="${post.id}" title="Delete post">🗑️</button>
                    </div>
                ` : ''}
            </div>
            <div class="post-content" data-post-id="${post.id}">
                <div class="post-text">${escapeHtml(post.text)}</div>
                ${post.image ? `<img src="${post.image}" alt="Post image" class="post-image" onerror="this.style.display='none'">` : ''}
            </div>
            <div class="post-actions">
                <button class="like-btn ${likedClass}" data-post-id="${post.id}">
                    <span>${post.liked ? '❤️' : '🤍'}</span>
                </button>
                <span class="likes-count">${post.likes} ${post.likes === 1 ? 'like' : 'likes'}</span>
            </div>
        </div>
    `;
}

function attachPostEventListeners() {
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', handleLike);
    });
    
    document.querySelectorAll('.post-edit').forEach(btn => {
        btn.addEventListener('click', handleEdit);
    });
    
    document.querySelectorAll('.post-delete').forEach(btn => {
        btn.addEventListener('click', handleDelete);
    });
}

function handleLike(e) {
    const postId = parseInt(e.currentTarget.dataset.postId);
    const post = posts.find(p => p.id === postId);
    
    if (!post) return;
    
    if (post.liked) {
        post.likes--;
        post.liked = false;
        post.likedBy = post.likedBy.filter(email => email !== currentUser.email);
    } else {
        post.likes++;
        post.liked = true;
        if (!post.likedBy) post.likedBy = [];
        post.likedBy.push(currentUser.email);
    }
    
    savePosts();
    renderPosts();
}

function handleEdit(e) {
    const postId = parseInt(e.currentTarget.dataset.postId);
    const post = posts.find(p => p.id === postId);
    
    if (!post) return;
    
    const postCard = document.querySelector(`.post-card[data-post-id="${postId}"]`);
    const postContent = postCard.querySelector('.post-content');
    
    const editForm = `
        <div class="edit-form">
            <textarea class="edit-textarea" rows="3">${post.text}</textarea>
            <input type="url" class="edit-image-input" placeholder="Image URL (optional)" value="${post.image || ''}">
            <div class="edit-image-preview"></div>
            <div class="edit-actions">
                <button class="btn-save" data-post-id="${postId}">💾 Save</button>
                <button class="btn-cancel" data-post-id="${postId}">❌ Cancel</button>
            </div>
        </div>
    `;
    
    postContent.innerHTML = editForm;
    
    const imageInput = postContent.querySelector('.edit-image-input');
    const previewDiv = postContent.querySelector('.edit-image-preview');
    
    imageInput.addEventListener('input', function() {
        const imageUrl = imageInput.value.trim();
        if (imageUrl) {
            previewDiv.innerHTML = '<div style="text-align: center; padding: 10px; color: var(--text-secondary);">Loading...</div>';
            const img = new Image();
            img.onload = function() {
                previewDiv.innerHTML = `<img src="${imageUrl}" alt="Preview" class="post-image">`;
            };
            img.onerror = function() {
                previewDiv.innerHTML = '<div style="text-align: center; padding: 10px; color: var(--danger-color);">❌ Invalid image URL</div>';
            };
            img.src = imageUrl;
        } else {
            previewDiv.innerHTML = '';
        }
    });
    
    if (post.image) {
        previewDiv.innerHTML = `<img src="${post.image}" alt="Preview" class="post-image">`;
    }
    
    postContent.querySelector('.btn-save').addEventListener('click', function() {
        const newText = postContent.querySelector('.edit-textarea').value.trim();
        const newImage = postContent.querySelector('.edit-image-input').value.trim();
        
        if (!newText) {
            showToast('Post text cannot be empty!', 'error');
            return;
        }
        
        post.text = newText;
        post.image = newImage || null;
        
        savePosts();
        renderPosts();
        showToast('Post updated successfully!', 'success');
    });
    
    postContent.querySelector('.btn-cancel').addEventListener('click', function() {
        renderPosts();
    });
}

function handleDelete(e) {
    const postId = parseInt(e.currentTarget.dataset.postId);
    
    if (!confirm('Are you sure you want to delete this post?')) {
        return;
    }
    
    posts = posts.filter(p => p.id !== postId);
    savePosts();
    renderPosts();
    showToast('Post deleted successfully!', 'success');
}

function handleSearch() {
    renderPosts();
}

function handleSort(e) {
    const sortType = e.target.dataset.sort;
    currentSort = sortType;
    
    document.querySelectorAll('.btn-sort').forEach(btn => {
        btn.classList.remove('active');
    });
    e.target.classList.add('active');
    
    renderPosts();
}

function sortPosts(postsArray) {
    const sorted = [...postsArray];
    
    switch(currentSort) {
        case 'latest':
            return sorted.sort((a, b) => b.createdAt - a.createdAt);
        case 'oldest':
            return sorted.sort((a, b) => a.createdAt - b.createdAt);
        case 'liked':
            return sorted.sort((a, b) => b.likes - a.likes);
        default:
            return sorted;
    }
}

function getFilteredPosts() {
    let filtered = [...posts];
    
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    if (searchTerm) {
        filtered = filtered.filter(post => 
            post.text.toLowerCase().includes(searchTerm) ||
            post.user.toLowerCase().includes(searchTerm)
        );
    }
    
    const filterImages = document.getElementById('filterImages').checked;
    if (filterImages) {
        filtered = filtered.filter(post => post.image);
    }
    
    const filterLiked = document.getElementById('filterLiked').checked;
    if (filterLiked) {
        filtered = filtered.filter(post => post.liked);
    }
    
    return sortPosts(filtered);
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    currentTheme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon();
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('theme', currentTheme);
    updateThemeIcon();
}

function updateThemeIcon() {
    const themeBtn = document.getElementById('themeToggle');
    themeBtn.textContent = currentTheme === 'light' ? '🌙' : '☀️';
}

function getTimeAgo(timestamp) {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    
    return new Date(timestamp).toLocaleDateString();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    setTimeout(() => toast.className = 'toast', 3000);
}
