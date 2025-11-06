// Validate GST number format
function validateGSTIN(gstin) {
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin.trim());
}

// Show loading state
function showLoading() {
    document.getElementById('loading').classList.remove('hidden');
    document.getElementById('results').innerHTML = '';
    document.getElementById('loading-status').textContent = 'Initializing GST verification...';
}

// Hide loading state
function hideLoading() {
    document.getElementById('loading').classList.add('hidden');
}

// Update loading status
function updateLoadingStatus(current, total) {
    const status = document.getElementById('loading-status');
    const progress = document.getElementById('progress-fill');
    
    status.textContent = `Processing ${current} of ${total} GST numbers...`;
    progress.style.width = `${(current / total) * 100}%`;
}

let gstData = [];
let totalSearches = 0;
let activeGstCount = 0;

// Auto-detect and fetch GST details
async function fetchGSTDetails() {
    const inputText = document.getElementById('gstin-input').value.trim();
    
    if (!inputText) {
        alert('Please enter GST number(s)');
        return;
    }
    
    const gstinList = inputText.split('\n')
        .map(gstin => gstin.trim().toUpperCase())
        .filter(gstin => gstin.length > 0);
    
    if (gstinList.length === 0) {
        alert('Please enter valid GST numbers');
        return;
    }
    
    // Remove duplicates
    const uniqueGSTINs = [...new Set(gstinList)];
    
    // Validate all GST numbers
    const invalidGSTINs = uniqueGSTINs.filter(gstin => !validateGSTIN(gstin));
    if (invalidGSTINs.length > 0) {
        alert(`Invalid GST number format: ${invalidGSTINs.join(', ')}`);
        return;
    }
    
    showLoading();
    document.getElementById('results').innerHTML = '';
    gstData = [];
    tableRowCount = 0;
    
    // Check if bulk (multiple GST numbers)
    const isBulk = uniqueGSTINs.length > 1;
    
    if (isBulk) {
        // Create table for bulk
        createTable();
    }
    
    // Process GST numbers one by one
    for (let i = 0; i < uniqueGSTINs.length; i++) {
        const gstin = uniqueGSTINs[i];
        
        // Update loading progress for bulk
        if (isBulk) {
            updateLoadingStatus(i + 1, uniqueGSTINs.length);
        }
        
        try {
            const response = await fetch(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(`https://gst.jamku.app/api/gstin/${gstin}`)}`);
            const data = await response.json();
            
            if (data.success && data.data) {
                gstData.push(data.data);
                if (isBulk) {
                    addToTable(data.data);
                } else {
                    displayGSTDetails([data.data]);
                }
            } else {
                if (isBulk) {
                    addErrorToTable(gstin, 'No data found');
                } else {
                    displayErrors([{ gstin, error: 'No data found' }]);
                }
            }
        } catch (error) {
            const errorMsg = error.message.includes('CORS') || error.message.includes('blocked') ? 
                'CORS Error: Use browser extension or run from server' : error.message;
            if (isBulk) {
                addErrorToTable(gstin, errorMsg);
            } else {
                displayErrors([{ gstin, error: errorMsg }]);
            }
        }
        
        if (i < uniqueGSTINs.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 200));
        }
    }
    
    hideLoading();
    
    // Update stats
    totalSearches += uniqueGSTINs.length;
    activeGstCount = gstData.filter(data => data.sts.toLowerCase() === 'active').length;
    updateStats();
    
    if (isBulk && gstData.length > 0) {
        showDownloadOptions();
    }
}

// Create table for bulk results
function createTable() {
    const resultsDiv = document.getElementById('results');
    resultsDiv.innerHTML = `
        <div class="table-container">
            <div class="table-header">
                <h3><i class="fas fa-table"></i> GST Analysis Results</h3>
                <span class="table-info">Showing first 10 results</span>
            </div>
            <div class="table-wrapper">
                <table class="gst-table" id="gst-table">
                    <thead>
                        <tr>
                            <th onclick="sortTable(0)"><i class="fas fa-hashtag"></i> GST Number <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(1)"><i class="fas fa-building"></i> Legal Name <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(2)"><i class="fas fa-store"></i> Trade Name <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(3)"><i class="fas fa-id-card"></i> PAN <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(4)"><i class="fas fa-check-circle"></i> Status <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(5)"><i class="fas fa-calendar"></i> Reg Date <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(6)"><i class="fas fa-university"></i> Constitution <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(7)"><i class="fas fa-map-marker-alt"></i> Address <i class="fas fa-sort"></i></th>
                            <th onclick="sortTable(8)"><i class="fas fa-map-pin"></i> Pincode <i class="fas fa-sort"></i></th>
                        </tr>
                    </thead>
                    <tbody id="gst-table-body">
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

let tableRowCount = 0;

// Add row to table
function addToTable(data) {
    const tbody = document.getElementById('gst-table-body');
    const row = document.createElement('tr');
    
    if (tableRowCount >= 10) {
        row.style.display = 'none';
        row.classList.add('hidden-row');
    }
    
    row.innerHTML = `
        <td>${data.gstin}</td>
        <td>${data.lgnm || 'N/A'}</td>
        <td>${data.tradeName || 'N/A'}</td>
        <td>${data.pan || 'N/A'}</td>
        <td class="${data.sts.toLowerCase() === 'active' ? 'status-active' : 'status-inactive'}">${data.sts}</td>
        <td>${data.rgdt || 'N/A'}</td>
        <td>${data.ctb || 'N/A'}</td>
        <td>${data.adr || 'N/A'}</td>
        <td>${data.pincode || 'N/A'}</td>
    `;
    tbody.appendChild(row);
    tableRowCount++;
    
    if (tableRowCount === 10) {
        addShowMoreButton();
    }
}

// Add error row to table
function addErrorToTable(gstin, error) {
    const tbody = document.getElementById('gst-table-body');
    const row = document.createElement('tr');
    row.innerHTML = `
        <td>${gstin}</td>
        <td colspan="8" style="color: #dc3545; text-align: center;">${error}</td>
    `;
    tbody.appendChild(row);
}

// Display GST details for single GST
function displayGSTDetails(gstDataArray) {
    const resultsDiv = document.getElementById('results');
    
    gstDataArray.forEach(gstData => {
        const card = document.createElement('div');
        card.className = 'gst-card';
        
        card.innerHTML = `
            <div class="gst-header">
                <div class="gst-number">${gstData.gstin}</div>
                <div class="status ${gstData.sts.toLowerCase().replace(/\s+/g, '-')}">${gstData.sts}</div>
            </div>
            
            <div class="gst-details">
                <div class="detail-group">
                    <h3>Basic Information</h3>
                    <div class="detail-item">
                        <span class="detail-label">Legal Name:</span>
                        <span class="detail-value">${gstData.lgnm || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Trade Name:</span>
                        <span class="detail-value">${gstData.tradeName || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">PAN:</span>
                        <span class="detail-value">${gstData.pan || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Registration Date:</span>
                        <span class="detail-value">${gstData.rgdt || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Constitution:</span>
                        <span class="detail-value">${gstData.ctb || 'N/A'}</span>
                    </div>
                </div>
                
                <div class="detail-group">
                    <h3>Business Details</h3>
                    <div class="detail-item">
                        <span class="detail-label">Category:</span>
                        <span class="detail-value">${gstData.compCategory || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Taxpayer Type:</span>
                        <span class="detail-value">${gstData.dty || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">E-Invoice:</span>
                        <span class="detail-value">${gstData.einvoiceStatus || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Turnover Slab:</span>
                        <span class="detail-value">${gstData.aggreTurnOver || 'N/A'}</span>
                    </div>
                </div>
                
                <div class="detail-group">
                    <h3>Address</h3>
                    <div class="detail-item">
                        <span class="detail-label">Address:</span>
                        <span class="detail-value">${gstData.adr || 'N/A'}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Pincode:</span>
                        <span class="detail-value">${gstData.pincode || 'N/A'}</span>
                    </div>
                </div>
                
                ${gstData.hsn && gstData.hsn.length > 0 ? `
                <div class="detail-group">
                    <h3>HSN Codes</h3>
                    <div class="list-items">
                        ${gstData.hsn.map(hsn => `<span class="list-item">${hsn}</span>`).join('')}
                    </div>
                </div>
                ` : ''}
                
                ${gstData.nba && gstData.nba.length > 0 ? `
                <div class="detail-group">
                    <h3>Nature of Business</h3>
                    <div class="list-items">
                        ${gstData.nba.slice(0, 10).map(business => `<span class="list-item">${business}</span>`).join('')}
                        ${gstData.nba.length > 10 ? `<span class="list-item">+${gstData.nba.length - 10} more</span>` : ''}
                    </div>
                </div>
                ` : ''}
                
                ${gstData.returns && gstData.returns.length > 0 ? `
                <div class="detail-group">
                    <h3>Recent Returns (Last 5)</h3>
                    ${gstData.returns.slice(0, 5).map(ret => `
                        <div class="detail-item">
                            <span class="detail-label">${ret.rtntype} - ${ret.taxp} ${ret.fy}:</span>
                            <span class="detail-value">${ret.dof}</span>
                        </div>
                    `).join('')}
                </div>
                ` : ''}
            </div>
        `;
        
        resultsDiv.appendChild(card);
    });
}

// Clear input function
function clearInput() {
    document.getElementById('gstin-input').value = '';
    document.getElementById('results').innerHTML = '';
}

// Update stats
function updateStats() {
    document.getElementById('total-searches').textContent = totalSearches;
    document.getElementById('active-gst').textContent = activeGstCount;
}

// Show download options
function showDownloadOptions() {
    const resultsDiv = document.getElementById('results');
    const downloadSection = document.createElement('div');
    downloadSection.className = 'download-section';
    downloadSection.innerHTML = `
        <h3><i class="fas fa-download"></i> Export Your Data</h3>
        <p>Choose your preferred format to download the GST analysis results</p>
        <div class="download-buttons">
            <button class="download-btn" onclick="downloadCSV()">
                <i class="fas fa-file-csv"></i> CSV
            </button>
            <button class="download-btn" onclick="downloadExcel()">
                <i class="fas fa-file-excel"></i> Excel
            </button>
            <button class="download-btn" onclick="downloadPDF()">
                <i class="fas fa-file-pdf"></i> PDF
            </button>
            <button class="download-btn" onclick="downloadWord()">
                <i class="fas fa-file-word"></i> Word
            </button>
        </div>
    `;
    resultsDiv.appendChild(downloadSection);
}

// Download CSV
function downloadCSV() {
    const headers = ['GST Number', 'Legal Name', 'Trade Name', 'PAN', 'Status', 'Registration Date', 'Constitution', 'Address', 'Pincode'];
    const csvContent = [headers.join(',')];
    
    gstData.forEach(data => {
        const row = [
            data.gstin,
            `"${data.lgnm || 'N/A'}"`,
            `"${data.tradeName || 'N/A'}"`,
            data.pan || 'N/A',
            data.sts,
            data.rgdt || 'N/A',
            `"${data.ctb || 'N/A'}"`,
            `"${data.adr || 'N/A'}"`,
            data.pincode || 'N/A'
        ];
        csvContent.push(row.join(','));
    });
    
    const blob = new Blob([csvContent.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GST_List.csv';
    a.click();
}

// Download Excel
function downloadExcel() {
    const ws = XLSX.utils.json_to_sheet(gstData.map(data => ({
        'GST Number': data.gstin,
        'Legal Name': data.lgnm || 'N/A',
        'Trade Name': data.tradeName || 'N/A',
        'PAN': data.pan || 'N/A',
        'Status': data.sts,
        'Registration Date': data.rgdt || 'N/A',
        'Constitution': data.ctb || 'N/A',
        'Address': data.adr || 'N/A',
        'Pincode': data.pincode || 'N/A'
    })));
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'GST Data');
    XLSX.writeFile(wb, 'GST_List.xlsx');
}

// Download PDF
function downloadPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', [297, 210]);
    
    doc.setFontSize(18);
    doc.text('GST Information Report', 148, 15, { align: 'center' });
    
    const tableData = gstData.map(data => [
        data.gstin,
        (data.lgnm || 'N/A').substring(0, 25),
        (data.tradeName || 'N/A').substring(0, 25),
        data.pan || 'N/A',
        data.sts,
        data.rgdt || 'N/A',
        (data.ctb || 'N/A').substring(0, 20),
        data.pincode || 'N/A'
    ]);
    
    doc.autoTable({
        head: [['GST Number', 'Legal Name', 'Trade Name', 'PAN', 'Status', 'Reg Date', 'Constitution', 'Pincode']],
        body: tableData,
        startY: 25,
        styles: { fontSize: 8, cellPadding: 3, halign: 'left' },
        headStyles: { fillColor: [52, 152, 219], fontSize: 9, fontStyle: 'bold' },
        columnStyles: {
            0: { cellWidth: 32 },
            1: { cellWidth: 45 },
            2: { cellWidth: 45 },
            3: { cellWidth: 25 },
            4: { cellWidth: 18 },
            5: { cellWidth: 25 },
            6: { cellWidth: 35 },
            7: { cellWidth: 18 }
        },
        margin: { top: 25, left: 14, right: 14 },
        tableWidth: 'auto'
    });
    
    doc.save('GST_List.pdf');
}

// Download Word
function downloadWord() {
    let content = `<html>
<head>
    <title>GST Information Report</title>
    <style>
        @page { size: A4 landscape; margin: 0.5in; }
        body { font-family: Arial, sans-serif; margin: 0; font-size: 10px; }
        h1 { color: #333; text-align: center; font-size: 16px; margin-bottom: 15px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #333; padding: 6px; text-align: left; font-size: 9px; vertical-align: top; }
        th { background-color: #3498db; color: white; font-weight: bold; font-size: 10px; }
        tr:nth-child(even) { background-color: #f8f9fa; }
    </style>
</head>
<body>
    <h1>GST Information Report</h1>
    <table>
        <tr>
            <th style="width: 13%;">GST Number</th>
            <th style="width: 18%;">Legal Name</th>
            <th style="width: 18%;">Trade Name</th>
            <th style="width: 10%;">PAN</th>
            <th style="width: 8%;">Status</th>
            <th style="width: 10%;">Reg Date</th>
            <th style="width: 15%;">Constitution</th>
            <th style="width: 6%;">Pincode</th>
        </tr>`;
    
    gstData.forEach(data => {
        content += `
        <tr>
            <td>${data.gstin}</td>
            <td>${(data.lgnm || 'N/A').substring(0, 35)}</td>
            <td>${(data.tradeName || 'N/A').substring(0, 35)}</td>
            <td>${data.pan || 'N/A'}</td>
            <td>${data.sts}</td>
            <td>${data.rgdt || 'N/A'}</td>
            <td>${(data.ctb || 'N/A').substring(0, 25)}</td>
            <td>${data.pincode || 'N/A'}</td>
        </tr>`;
    });
    
    content += `
    </table>
</body>
</html>`;
    
    const blob = new Blob([content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GST_List.doc';
    a.click();
}

// Display errors
function displayErrors(errors) {
    const resultsDiv = document.getElementById('results');
    
    errors.forEach(error => {
        const card = document.createElement('div');
        card.className = 'gst-card error';
        
        card.innerHTML = `
            <div class="gst-header">
                <div class="gst-number">${error.gstin}</div>
                <div class="status inactive">Error</div>
            </div>
            <div class="error-message">
                ${error.error}
            </div>
        `;
        
        resultsDiv.appendChild(card);
    });
}

// Add show more button
function addShowMoreButton() {
    const tableContainer = document.querySelector('.table-container');
    const showMoreBtn = document.createElement('div');
    showMoreBtn.className = 'show-more-section';
    showMoreBtn.innerHTML = `
        <button class="show-more-btn" onclick="toggleTableRows()">
            <i class="fas fa-chevron-down"></i> Show All Results (${gstData.length})
        </button>
    `;
    tableContainer.appendChild(showMoreBtn);
}

// Toggle table rows visibility
function toggleTableRows() {
    const hiddenRows = document.querySelectorAll('.hidden-row');
    const btn = document.querySelector('.show-more-btn');
    const isExpanded = btn.textContent.includes('Show Less');
    
    hiddenRows.forEach(row => {
        row.style.display = isExpanded ? 'none' : 'table-row';
    });
    
    btn.innerHTML = isExpanded ? 
        `<i class="fas fa-chevron-down"></i> Show All Results (${gstData.length})` :
        `<i class="fas fa-chevron-up"></i> Show Less`;
}

// Sort table function
function sortTable(columnIndex) {
    const table = document.getElementById('gst-table');
    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    const isAscending = table.getAttribute('data-sort-dir') !== 'asc';
    table.setAttribute('data-sort-dir', isAscending ? 'asc' : 'desc');
    
    rows.sort((a, b) => {
        const aText = a.cells[columnIndex].textContent.trim();
        const bText = b.cells[columnIndex].textContent.trim();
        
        if (isAscending) {
            return aText.localeCompare(bText, undefined, { numeric: true });
        } else {
            return bText.localeCompare(aText, undefined, { numeric: true });
        }
    });
    
    rows.forEach(row => tbody.appendChild(row));
}

// Display single error
function displayError(message) {
    const resultsDiv = document.getElementById('results');
    resultsDiv.innerHTML = `
        <div class="gst-card error">
            <div class="error-message">${message}</div>
        </div>
    `;
}

// Initialize stats on page load
document.addEventListener('DOMContentLoaded', function() {
    updateStats();
});

// Allow Ctrl+Enter to trigger search
document.getElementById('gstin-input').addEventListener('keypress', function(e) {
    if (e.key === 'Enter' && e.ctrlKey) {
        fetchGSTDetails();
    }
});

// Auto-resize textarea
