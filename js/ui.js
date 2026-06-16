const UI = (function() {

  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast ' + type;
    
    setTimeout(() => {
      toast.classList.add('show');
    }, 10);
    
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  function renderStats() {
    const stats = DataStore.getStats();
    
    animateNumber('stat-received', stats.todayReceived);
    animateNumber('stat-picked', stats.todayPicked);
    animateNumber('stat-washing', stats.washingCount);
    animateNumber('stat-overdue', stats.overdueCount);
  }

  function animateNumber(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startValue = parseInt(element.textContent) || 0;
    const duration = 500;
    const startTime = performance.now();
    
    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentValue = Math.round(startValue + (targetValue - startValue) * easeProgress);
      element.textContent = currentValue;
      
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }
    
    requestAnimationFrame(update);
  }

  function renderOverdueList() {
    const container = document.getElementById('overdue-list');
    const overdueClothes = DataStore.getOverdueClothes();
    
    if (overdueClothes.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">✅</span>
          <p class="empty-text">暂无逾期衣物</p>
        </div>
      `;
      return;
    }

    const types = DataStore.getClothesTypes();
    let html = '';
    
    overdueClothes.forEach(item => {
      const typeInfo = types[item.type] || { name: item.type };
      const overdueDays = DataStore.getOverdueDays(item.pickupDate);
      
      html += `
        <div class="overdue-item" onclick="App.showDetail('${item.id}')">
          <div class="overdue-info">
            <div class="overdue-code">${item.pickupCode}</div>
            <div class="overdue-type">${typeInfo.name} · ${item.color} · ${item.quantity}件</div>
          </div>
          <span class="overdue-badge">逾期${overdueDays}天</span>
        </div>
      `;
    });
    
    container.innerHTML = html;
  }

  function renderKanban() {
    const statuses = ['received', 'washing', 'ironing', 'inspection', 'ready'];
    const allClothes = DataStore.getAllClothes();
    
    statuses.forEach(status => {
      const column = document.getElementById('column-' + status);
      const countEl = document.getElementById('count-' + status);
      
      const clothesInStatus = allClothes.filter(item => item.status === status);
      
      if (countEl) {
        countEl.textContent = clothesInStatus.length;
      }
      
      if (column) {
        column.innerHTML = clothesInStatus.map(item => renderClothesCard(item)).join('');
      }
    });
  }

  function renderClothesCard(item) {
    const types = DataStore.getClothesTypes();
    const typeInfo = types[item.type] || { name: item.type };
    const isOverdue = item.status === 'ready' && DataStore.getOverdueDays(item.pickupDate) > 0;
    const overdueDays = DataStore.getOverdueDays(item.pickupDate);
    
    return `
      <div class="clothes-card ${isOverdue ? 'overdue' : ''}" 
           draggable="true" 
           data-id="${item.id}"
           ondragstart="App.handleDragStart(event, '${item.id}')"
           ondragend="App.handleDragEnd(event)"
           onclick="App.handleCardClick(event, '${item.id}')">
        <div class="card-checkbox" style="${window.__batchMode ? '' : 'display:none;'}">
          <input type="checkbox" class="batch-checkbox" data-id="${item.id}" 
                 ${window.__selectedIds && window.__selectedIds.includes(item.id) ? 'checked' : ''}
                 onclick="event.stopPropagation(); App.toggleSelect('${item.id}')">
        </div>
        <div class="card-code">${item.pickupCode}</div>
        <div class="card-type">${typeInfo.name}</div>
        <div class="card-phone">${item.phone}</div>
        <div class="card-meta">
          <span>${item.color} · ${item.quantity}件</span>
          <span>¥${item.totalPrice}</span>
        </div>
        ${isOverdue ? `<div class="card-overdue-badge">逾期${overdueDays}天</div>` : ''}
      </div>
    `;
  }

  function renderSearchResults(clothesList) {
    const container = document.getElementById('query-results');
    
    if (!clothesList || clothesList.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">🔍</span>
          <p class="empty-text">未找到相关衣物</p>
        </div>
      `;
      return;
    }

    const types = DataStore.getClothesTypes();
    let html = '';
    
    clothesList.forEach(item => {
      const typeInfo = types[item.type] || { name: item.type };
      const statusName = DataStore.getStatusName(item.status);
      const statusClass = 'status-badge-' + item.status;
      
      html += `
        <div class="result-card" onclick="App.toggleResultDetail(this, '${item.id}')">
          <div class="result-header">
            <span class="result-code">${item.pickupCode}</span>
            <span class="result-status ${statusClass}">${statusName}</span>
          </div>
          <div class="result-info">
            <div class="result-info-item">
              <span class="result-info-label">衣物类型</span>
              <span class="result-info-value">${typeInfo.name}</span>
            </div>
            <div class="result-info-item">
              <span class="result-info-label">颜色</span>
              <span class="result-info-value">${item.color}</span>
            </div>
            <div class="result-info-item">
              <span class="result-info-label">数量</span>
              <span class="result-info-value">${item.quantity}件</span>
            </div>
            <div class="result-info-item">
              <span class="result-info-label">金额</span>
              <span class="result-info-value">¥${item.totalPrice}</span>
            </div>
          </div>
          <div class="result-detail" id="detail-${item.id}">
            <div class="timeline">
              ${renderTimeline(item.statusHistory)}
            </div>
          </div>
        </div>
      `;
    });
    
    container.innerHTML = html;
  }

  function renderTimeline(statusHistory) {
    if (!statusHistory || statusHistory.length === 0) return '';
    
    const sortedHistory = [...statusHistory].sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );
    
    let html = '';
    sortedHistory.forEach((item, index) => {
      const statusName = DataStore.getStatusName(item.status);
      const time = DataStore.formatDateTime(item.timestamp);
      const isLast = index === sortedHistory.length - 1;
      
      html += `
        <div class="timeline-item ${isLast ? 'active' : ''}">
          <div class="timeline-dot"></div>
          <div class="timeline-content">
            <div class="timeline-status">${statusName}</div>
            <div class="timeline-time">${time} · ${item.operator || '店员'}</div>
          </div>
        </div>
      `;
    });
    
    return html;
  }

  function renderReceiptPreview(clothes) {
    const preview = document.getElementById('receipt-preview');
    const printBtn = document.getElementById('btn-print-receipt');
    
    if (!clothes) {
      preview.innerHTML = `
        <div class="receipt-placeholder">
          <span class="receipt-icon">🧾</span>
          <p>填写信息后预览小票</p>
        </div>
      `;
      printBtn.disabled = true;
      return;
    }

    const types = DataStore.getClothesTypes();
    const typeInfo = types[clothes.type] || { name: clothes.type };
    
    preview.innerHTML = `
      <div class="receipt-content">
        <div class="receipt-header">
          <h3>洁净干洗</h3>
          <p>专业洗衣 用心服务</p>
        </div>
        <div class="receipt-code">
          <span class="receipt-code-label">取 衣 码</span>
          <span class="receipt-code-value">${clothes.pickupCode}</span>
        </div>
        <div class="receipt-info">
          <div class="receipt-row">
            <span class="receipt-label">衣物类型：</span>
            <span class="receipt-value">${typeInfo.name}</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">颜色：</span>
            <span class="receipt-value">${clothes.color}</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">数量：</span>
            <span class="receipt-value">${clothes.quantity}件</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">客户电话：</span>
            <span class="receipt-value">${clothes.phone}</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">收衣日期：</span>
            <span class="receipt-value">${clothes.receivedAt ? clothes.receivedAt.substring(0, 10) : ''}</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">取衣日期：</span>
            <span class="receipt-value">${clothes.pickupDate}</span>
          </div>
        </div>
        <div class="receipt-amount">
          <span class="receipt-amount-label">金 额：</span>
          <span class="receipt-amount-value">¥${clothes.totalPrice}</span>
        </div>
        <div class="receipt-footer">
          <p>请妥善保管此小票，取衣时出示</p>
          <p>逾期不取，每日收取保管费1元</p>
        </div>
      </div>
    `;
    
    printBtn.disabled = false;
  }

  function updatePrintReceipt(clothes) {
    if (!clothes) return;
    
    const types = DataStore.getClothesTypes();
    const typeInfo = types[clothes.type] || { name: clothes.type };
    
    document.getElementById('print-code-value').textContent = clothes.pickupCode;
    document.getElementById('print-type').textContent = typeInfo.name;
    document.getElementById('print-color').textContent = clothes.color;
    document.getElementById('print-quantity').textContent = clothes.quantity + '件';
    document.getElementById('print-phone').textContent = clothes.phone;
    document.getElementById('print-received-date').textContent = clothes.receivedAt ? clothes.receivedAt.substring(0, 10) : '';
    document.getElementById('print-pickup-date').textContent = clothes.pickupDate;
    document.getElementById('print-amount').textContent = '¥' + clothes.totalPrice;
  }

  function renderDailyReport(dateStr) {
    const stats = DataStore.getDailyStats(dateStr);
    
    document.getElementById('report-received').textContent = stats.receivedCount;
    document.getElementById('report-picked').textContent = stats.pickedCount;
    document.getElementById('report-receivable').textContent = '¥' + stats.totalReceivable;
    document.getElementById('report-received-amount').textContent = '¥' + stats.totalReceived;

    const tbody = document.getElementById('report-table-body');
    const allDayClothes = [...stats.receivedList, ...stats.pickedList];
    const uniqueClothes = [];
    const seenIds = new Set();
    
    allDayClothes.forEach(item => {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        uniqueClothes.push(item);
      }
    });

    if (uniqueClothes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 40px; color: var(--text-muted);">暂无数据</td></tr>';
      return;
    }

    const types = DataStore.getClothesTypes();
    let html = '';
    
    uniqueClothes.forEach(item => {
      const typeInfo = types[item.type] || { name: item.type };
      const statusName = DataStore.getStatusName(item.status);
      const statusClass = 'status-badge-' + item.status;
      
      html += `
        <tr>
          <td><strong>${item.pickupCode}</strong></td>
          <td>${typeInfo.name}</td>
          <td>${item.color}</td>
          <td>${item.quantity}件</td>
          <td>${item.phone}</td>
          <td>¥${item.totalPrice}</td>
          <td><span class="result-status ${statusClass}">${statusName}</span></td>
          <td>
            <button class="btn btn-sm btn-outline" onclick="App.showDetail('${item.id}')">查看详情</button>
          </td>
        </tr>
      `;
    });
    
    tbody.innerHTML = html;
  }

  function renderDataStats() {
    const stats = DataStore.getStats();
    
    document.getElementById('total-clothes-count').textContent = stats.totalCount;
    document.getElementById('active-clothes-count').textContent = stats.activeCount;
    document.getElementById('picked-clothes-count').textContent = stats.pickedCount;
  }

  function showDetailModal(clothes) {
    const modal = document.getElementById('detail-modal');
    const body = document.getElementById('modal-body');
    
    const types = DataStore.getClothesTypes();
    const typeInfo = types[clothes.type] || { name: clothes.type };
    const statusName = DataStore.getStatusName(clothes.status);
    const statusClass = 'status-badge-' + clothes.status;
    const isOverdue = clothes.status === 'ready' && DataStore.getOverdueDays(clothes.pickupDate) > 0;
    const overdueDays = DataStore.getOverdueDays(clothes.pickupDate);

    body.innerHTML = `
      <div class="detail-section">
        <h4>基本信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-label">取衣码</span>
            <span class="detail-value">${clothes.pickupCode}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">当前状态</span>
            <span class="result-status ${statusClass}" style="display:inline-block;">${statusName}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">衣物类型</span>
            <span class="detail-value">${typeInfo.name}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">颜色</span>
            <span class="detail-value">${clothes.color}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">数量</span>
            <span class="detail-value">${clothes.quantity}件</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">金额</span>
            <span class="detail-value">¥${clothes.totalPrice}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">客户电话</span>
            <span class="detail-value">${clothes.phone}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">已付款</span>
            <span class="detail-value">${clothes.isPaid ? '是' : '否'}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">收衣时间</span>
            <span class="detail-value">${DataStore.formatDateTime(clothes.receivedAt)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">取衣日期</span>
            <span class="detail-value">${clothes.pickupDate}${isOverdue ? ' <span style="color:var(--status-overdue);">(逾期' + overdueDays + '天)</span>' : ''}</span>
          </div>
        </div>
      </div>
      
      ${clothes.remark ? `
      <div class="detail-section">
        <h4>备注</h4>
        <p style="color:var(--text-secondary); font-size:13px;">${clothes.remark}</p>
      </div>
      ` : ''}
      
      <div class="detail-section">
        <h4>流转记录</h4>
        <div class="timeline">
          ${renderTimeline(clothes.statusHistory)}
        </div>
      </div>
    `;

    modal.classList.add('active');
  }

  function closeModal() {
    const modal = document.getElementById('detail-modal');
    modal.classList.remove('active');
  }

  return {
    showToast,
    renderStats,
    renderOverdueList,
    renderKanban,
    renderSearchResults,
    renderReceiptPreview,
    updatePrintReceipt,
    renderDailyReport,
    renderDataStats,
    showDetailModal,
    closeModal,
    renderTimeline
  };
})();
