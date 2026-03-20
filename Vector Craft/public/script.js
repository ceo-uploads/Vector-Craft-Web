// Global state
let uploadedFiles = [];
let convertedFiles = [];
let isConverting = false;

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileList = document.getElementById('fileList');
const convertBtn = document.getElementById('convertBtn');
const outputFormat = document.getElementById('outputFormat');
const qualitySlider = document.getElementById('qualitySlider');
const colorsSlider = document.getElementById('colorsSlider');
const smoothingSlider = document.getElementById('smoothingSlider');
const qualityValue = document.getElementById('qualityValue');
const colorsValue = document.getElementById('colorsValue');
const smoothingValue = document.getElementById('smoothingValue');
const progressCard = document.getElementById('progressCard');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultsCard = document.getElementById('resultsCard');
const convertedList = document.getElementById('convertedList');

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    updateFileCount();
});

// Event Listeners
function initializeEventListeners() {
    uploadArea.addEventListener('click', () => fileInput.click());
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    fileInput.addEventListener('change', handleFileSelect);
    convertBtn.addEventListener('click', convertFiles);

    document.querySelectorAll('.tab-button').forEach(button => {
        button.addEventListener('click', (e) => switchTab(e.target.dataset.tab));
    });

    qualitySlider.addEventListener('input', (e) => { qualityValue.textContent = e.target.value; });
    colorsSlider.addEventListener('input', (e) => { colorsValue.textContent = e.target.value; });
    smoothingSlider.addEventListener('input', (e) => { smoothingValue.textContent = e.target.value; });
}

// File Upload Handlers
function handleDragOver(e) { e.preventDefault(); uploadArea.classList.add('dragover'); }
function handleDragLeave(e) { e.preventDefault(); uploadArea.classList.remove('dragover'); }
function handleDrop(e) { e.preventDefault(); uploadArea.classList.remove('dragover'); processFiles(Array.from(e.dataTransfer.files)); }
function handleFileSelect(e) { processFiles(Array.from(e.target.files)); }

function processFiles(files) {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
    const validFiles = files.filter(file => validTypes.includes(file.type));

    if (validFiles.length !== files.length) {
        showToast('error', 'Invalid files detected', 'Only PNG, JPG, JPEG, GIF, WebP are supported.');
    }
    if (!validFiles.length) return;

    validFiles.forEach((file, index) => {
        uploadedFiles.push({
            id: Date.now() + index,
            file: file,
            name: file.name,
            size: file.size,
            preview: URL.createObjectURL(file),
            status: 'uploaded'
        });
    });

    updateFileList();
    updateFileCount();
    updateConvertButton();
    showToast('success', 'Files uploaded successfully', `${validFiles.length} file(s) ready for conversion`);
}

// Tab Management
function switchTab(tabId) {
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
}

// File List Management
function updateFileList() {
    if (!uploadedFiles.length) {
        fileList.innerHTML = `<div class="empty-state"><i class="fas fa-images"></i><p>No files uploaded yet</p></div>`;
        return;
    }

    fileList.innerHTML = uploadedFiles.map(file => `
        <div class="file-item" data-id="${file.id}">
            <img src="${file.preview}" alt="${file.name}" class="file-preview">
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-size">${formatBytes(file.size)}</div>
            </div>
            <div class="file-actions">
                ${file.status === 'converted' ? '<i class="fas fa-check file-status"></i>' : ''}
                <button class="remove-btn" onclick="removeFile(${file.id})"><i class="fas fa-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function updateFileCount() {
    document.querySelector('.file-count').textContent = uploadedFiles.length;
    document.querySelector('.success-count').textContent = convertedFiles.length;
}

function removeFile(fileId) {
    uploadedFiles = uploadedFiles.filter(f => f.id !== fileId);
    convertedFiles = convertedFiles.filter(f => f.id !== fileId);
    updateFileList(); updateFileCount(); updateConvertedList();
    if (!convertedFiles.length) resultsCard.style.display = 'none';
    showToast('info', 'File removed', 'File has been removed from the queue');
}

// Conversion Process
async function convertFiles() {
    if (!uploadedFiles.length) { showToast('error','No files to convert','Please upload some images first'); return; }
    if (isConverting) return;

    isConverting = true;
    updateConvertButton();
    progressCard.style.display = 'block';
    convertedFiles = [];

    for (let i = 0; i < uploadedFiles.length; i++) {
        const file = uploadedFiles[i];
        const progress = (i / uploadedFiles.length) * 100;
        progressFill.style.width = `${progress}%`;
        progressText.textContent = `${i} of ${uploadedFiles.length} files converted`;

        const svgString = await rasterToVector(file.file);
        const selectedFormat = outputFormat.value.toLowerCase();

        let blob;
        if (selectedFormat === 'svg') {
            blob = new Blob([svgString], { type: 'image/svg+xml' });
        } else if (selectedFormat === 'pdf') {
            blob = await svgToPDF(svgString);
        } else {
            // EPS or AI just rename SVG for now
            blob = new Blob([svgString], { type: 'image/svg+xml' });
        }

        const url = URL.createObjectURL(blob);

        convertedFiles.push({
            ...file,
            vectorUrl: url,
            format: selectedFormat,
            originalSize: file.size,
            newSize: blob.size,
            status: 'converted'
        });

        uploadedFiles[i].status = 'converted';
        updateFileList();
    }

    progressFill.style.width = '100%';
    progressText.textContent = `${uploadedFiles.length} of ${uploadedFiles.length} files converted`;

    setTimeout(() => {
        progressCard.style.display = 'none';
        resultsCard.style.display = 'block';
        updateConvertedList();
        updateFileCount();
        isConverting = false;
        updateConvertButton();
        showToast('success', 'Conversion complete!', `Converted ${uploadedFiles.length} file(s) to ${outputFormat.value.toUpperCase()}`);
    }, 1000);
}

// Raster to SVG conversion
async function rasterToVector(file) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement('canvas');
            canvas.width = img.width; canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const imgData = ctx.getImageData(0, 0, img.width, img.height);
            const svgString = ImageTracer.imagedataToSVG(imgData);
            resolve(svgString);
        };
        img.src = URL.createObjectURL(file);
    });
}

// SVG to PDF conversion
async function svgToPDF(svgString) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: [500,500] });
    const svgElement = new DOMParser().parseFromString(svgString, "image/svg+xml").documentElement;
    await window.svg2pdf(svgElement, doc, { xOffset: 0, yOffset: 0, scale: 1 });
    return doc.output('blob');
}

// Convert button update
function updateConvertButton() {
    convertBtn.innerHTML = isConverting ? '<i class="fas fa-spinner fa-spin"></i> Converting...' : '<i class="fas fa-bolt"></i> Convert to Vector';
    convertBtn.disabled = isConverting || !uploadedFiles.length;
}

// Converted file list
function updateConvertedList() {
    if (!convertedFiles.length) { convertedList.innerHTML = ''; return; }
    convertedList.innerHTML = convertedFiles.map(file => `
        <div class="converted-item">
            <div class="converted-header">
                <span class="converted-name">${file.name}.${file.format}</span>
                <span class="format-badge">${file.format.toUpperCase()}</span>
            </div>
            <div class="size-info">
                <span>Original: ${formatBytes(file.originalSize)}</span>
                <span>Vector: ${formatBytes(file.newSize)}</span>
            </div>
            <button class="download-btn" onclick="downloadFile(${file.id})"><i class="fas fa-download"></i> Download</button>
        </div>
    `).join('');
}

// Download functionality
function downloadFile(fileId) {
    const file = convertedFiles.find(f => f.id === fileId);
    if (!file) return;
    showToast('success','Download started', `Downloading ${file.name}.${file.format}`);
    const link = document.createElement('a');
    link.href = file.vectorUrl;
    link.download = `${file.name}.${file.format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Toast Notifications
function showToast(type, title, description) {
    const toast = document.getElementById('toast');
    const toastIcon = toast.querySelector('.toast-icon');
    const toastTitle = toast.querySelector('.toast-title');
    const toastDescription = toast.querySelector('.toast-description');
    const icons = { success:'fas fa-check-circle', error:'fas fa-exclamation-circle', info:'fas fa-info-circle' };
    toastIcon.className = `toast-icon ${icons[type]}`;
    toastTitle.textContent = title;
    toastDescription.textContent = description;
    toast.className = `toast ${type}`;
    setTimeout(()=>{toast.classList.add('show');},100);
    setTimeout(()=>{toast.classList.remove('show');},3000);
}

// Utility
function formatBytes(bytes) { if (bytes===0) return '0 Bytes'; const k=1024,s=['Bytes','KB','MB','GB'],i=Math.floor(Math.log(bytes)/Math.log(k)); return parseFloat((bytes/Math.pow(k,i)).toFixed(2))+' '+s[i]; }
updateConvertButton();
